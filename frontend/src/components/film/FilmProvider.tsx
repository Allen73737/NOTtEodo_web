"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { storyHour, sunAt } from "@/three/journey/timeline";

/**
 * Picks one of three designed rendering paths:
 *   full    one fixed 3D stage that travels with the story (any device with WebGL2 that isn't
 *           blocklisted, low on memory, on Save-Data or nearly out of battery)
 *   lite    no 3D: real screenshots and CSS motion, still scroll-scrubbed and smooth-scrolled
 *   reduced no smooth scroll, pinning or parallax; gentle fades and static images
 * Also runs the one scroll loop that the story, the 3D stage and every chapter read.
 */
export type FilmMode = "full" | "lite" | "reduced";
const Ctx = createContext<FilmMode>("reduced");
export const useFilmMode = () => useContext(Ctx);

/** Scroll progress of each [data-chapter] element: 0 when its top reaches the bottom of the viewport, 1 when its bottom leaves the top. */
export const progress = new Map<string, number>();
/** Smoothed scroll velocity in px/frame. */
export const scrollState = { velocity: 0 };

/**
 * Where the reader is in the story. `t` is the act index plus the share of that act scrolled
 * (2.4 = 40% through act 2). `hold` is each act's pinned share of its height; `lp` is each act's
 * progress through its pinned part (0..1). The 3D stage and the act objects read these.
 */
export const journey = {
  t: 0,
  acts: [] as string[],
  hold: [] as number[],
  lp: new Map<string, number>(),
  /** Pointer position, -1..1 on both axes. */
  pointer: { x: 0, y: 0 },
  /** Extra phone spin from dragging (radians), and whether a drag is under way. */
  spin: 0,
  dragging: false,
  /** 0..1 how far the journey has scrolled out of view. */
  out: 0,
  /**
   * The hand-off after the finale: the 3D phone flies into the customization studio's phone on
   * the home page. t is 0..1; x, y, w, h are that phone's box on screen, in CSS pixels.
   */
  dock: { t: 0, x: 0, y: 0, w: 0, h: 0 },
};

/** Portrait 3D pages: the share of a page's scroll spent fading it in, and out again. */
const FADE = 0.18;

const Journey = dynamic(() => import("@/three/journey/Journey"), { ssr: false });

/** 0..1 with eased ends. */
function smooth(v: number) {
  const k = Math.max(0, Math.min(1, v));
  return k * k * (3 - 2 * k);
}

/** Writes a CSS variable only when it changed, so idle frames cost no style work. */
const varCache = new WeakMap<HTMLElement, Record<string, string>>();
function setVar(el: HTMLElement, name: string, value: string) {
  const c = varCache.get(el) ?? {};
  if (c[name] === value) return;
  c[name] = value;
  varCache.set(el, c);
  el.style.setProperty(name, value);
}

/** The graphics chip's name ("" if the browser hides it), or null without WebGL2 on a real one. */
function gpuName(canvas: HTMLCanvasElement | OffscreenCanvas): string | null {
  const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) as WebGL2RenderingContext | null;
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const name = gl && String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

/**
 * gpuName asked off the page's thread, where a slow graphics driver can't freeze the opening title.
 * null when a worker can't tell (older browsers), so the page asks for itself.
 */
function gpuInWorker(): Promise<string | null> {
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    let url = "";
    const done = (name: string | null) => {
      clearTimeout(timer);
      worker?.terminate();
      URL.revokeObjectURL(url);
      resolve(name);
    };
    const timer = setTimeout(() => done(null), 5000);
    try {
      url = URL.createObjectURL(new Blob([`postMessage((${gpuName})(new OffscreenCanvas(1, 1)))`], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (e: MessageEvent<string | null>) => done(e.data);
      worker.onerror = () => done(null);
    } catch {
      done(null);
    }
  });
}

export function FilmProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<FilmMode>("reduced");

  useEffect(() => {
    const d = document.documentElement;
    // QA / visual tests can force a path: ?film=full|lite|reduced
    const forced = new URLSearchParams(location.search).get("film");
    if (forced === "full" || forced === "lite" || forced === "reduced") return setMode(forced);
    if (d.classList.contains("reduced")) return setMode("reduced");
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number; getBattery?: () => Promise<{ level: number; charging: boolean }> };
    let cancelled = false;
    (async () => {
      // Any device with WebGL2 gets the 3D story, unless it asks to save data, has almost no memory or
      // is nearly out of battery. (deviceMemory is capped at 8 and often reports 4 on capable laptops.)
      let lite = Boolean(nav.connection?.saveData) || (nav.deviceMemory !== undefined && nav.deviceMemory < 2);
      // No graphics chip: the browser would draw every 3D frame on the processor and freeze the page.
      const gpu = lite ? null : ((await gpuInWorker()) ?? gpuName(document.createElement("canvas")));
      if (gpu === null || /swiftshader|llvmpipe|basic render/i.test(gpu)) lite = true;
      try {
        const b = await nav.getBattery?.();
        if (b && !b.charging && b.level < 0.15) lite = true;
      } catch {
        /* not available */
      }
      if (!cancelled) setMode(lite ? "lite" : "full");
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // One loop: per-chapter progress, the story position and scroll velocity.
  useEffect(() => {
    if (mode === "reduced") return;
    const chapters = [...document.querySelectorAll<HTMLElement>("[data-chapter]")];
    const acts = [...document.querySelectorAll<HTMLElement>("[data-act]")];
    journey.acts = acts.map((a) => a.dataset.act!);
    // Portrait 3D: the phone keeps the top of the screen to itself and each act's copy lives in a
    // band below it, never over it. A copy is shown a page at a time (as many lines as fit the
    // band; a line taller than the band is scaled to fit), and the pages cross-fade as the act
    // plays. The tour lays out its own captions.
    const copies = mode === "full" ? [...document.querySelectorAll<HTMLElement>("[data-act]:not([data-act='tour']) .act__copy")] : [];
    const copyActs = copies.map((el) => el.closest<HTMLElement>("[data-act]")!.dataset.act!);
    const copyLines = copies.map((el) => [...el.children] as HTMLElement[]);
    const sky = document.querySelector<HTMLElement>(".daysky");
    // The studio's phone on the home page, where the 3D phone lands after the story.
    const dockEl = mode === "full" ? document.querySelector<HTMLElement>("#customize .cstudio__phone") : null;
    let raf = 0;
    let last = scrollY;
    // Measure only when something moved: scroll, a resize or a layout change. A still page costs
    // nothing per frame, and every frame reads all its rects before it writes any style, so the
    // browser never has to lay the page out twice in one frame.
    let dirty = true;
    let seenY = NaN;
    let seenW = 0;
    let seenH = 0;
    const ro = new ResizeObserver(() => (dirty = true));
    ro.observe(document.body);
    // Lines in the pinned band don't change the page's size when a demo inside grows or shrinks,
    // so they are watched themselves and the band re-centres without waiting for a scroll.
    copyLines.flat().forEach((l) => ro.observe(l));
    const loop = () => {
      scrollState.velocity += (scrollY - last - scrollState.velocity) * 0.15;
      last = scrollY;
      raf = requestAnimationFrame(loop);
      if (!dirty && scrollY === seenY && innerWidth === seenW && innerHeight === seenH) return;
      dirty = false;
      seenY = scrollY;
      seenW = innerWidth;
      seenH = innerHeight;
      measure();
    };
    const measure = () => {
      const vh = innerHeight;
      const chapterRects = chapters.map((el) => el.getBoundingClientRect());
      const actRects = acts.map((el) => el.getBoundingClientRect());
      const paged = innerWidth < vh && copies.length > 0;
      const bands = paged ? copies.map((el, i) => ({ area: el.clientHeight, lines: copyLines[i]!.map((l) => [l.offsetTop, l.offsetHeight] as const) })) : [];
      const end = actRects[actRects.length - 1];
      chapters.forEach((el, i) => {
        const r = chapterRects[i]!;
        const v = Math.max(0, Math.min(1, (vh - r.top) / (r.height + vh)));
        progress.set(el.dataset.chapter!, v);
        setVar(el, "--p", v.toFixed(3));
      });
      // Story position. Acts are contiguous, so exactly one has its top above the viewport top.
      // Each act also gets CSS variables for scroll-scrubbed motion:
      //   --a  screens scrolled since the act's top reached the viewport top (negative while it arrives)
      //   --lp progress through its pinned part, 0..1
      //   --x  progress of its exit, 0..1, once it un-pins
      let t = 0;
      for (let i = 0; i < acts.length; i++) {
        const el = acts[i]!;
        const r = actRects[i]!;
        const pin = Math.max(1, r.height - vh);
        const hold = pin / r.height;
        const lp = Math.max(0, Math.min(1, -r.top / pin));
        const x = Math.max(0, Math.min(1, (-r.top - pin) / vh));
        journey.hold[i] = hold;
        journey.lp.set(el.dataset.act!, lp);
        setVar(el, "--a", Math.max(-2, Math.min(4, -r.top / vh)).toFixed(3));
        setVar(el, "--lp", lp.toFixed(3));
        setVar(el, "--x", x.toFixed(3));
        if (r.top <= 0 && (r.bottom > 0 || i === acts.length - 1)) t = i + Math.max(0, Math.min(1, -r.top / r.height));
      }
      journey.t = t;
      // The sky keeps the story's time with the 3D sun: where the glow sits on its arc, how high,
      // how warm (low sun is warm), and whether it is up at all.
      // Written on the sky alone: a variable changed on the root restyles the whole page.
      if (sky) {
        const { day, up, isDay } = sunAt(storyHour(journey.acts, t));
        setVar(sky, "--sx", (8 + day * 84).toFixed(1));
        setVar(sky, "--sy", (70 - up * 62).toFixed(1));
        setVar(sky, "--sun", isDay ? Math.min(1, up * 3).toFixed(3) : "0");
        setVar(sky, "--warm", isDay ? (1 - up).toFixed(3) : "0");
      }
      // Pages: pack the lines into pages that fit the band, then show the page for this point in
      // the act. One page fades out before the next fades in, so two never overlap. Each page sits
      // in the middle of the band, so a short one is not pressed up under the phone with the
      // space left empty below it.
      if (paged) {
        copies.forEach((_, i) => {
          const { area, lines } = bands[i]!;
          const page: number[] = [];
          const tops: number[] = [];
          const ends: number[] = [];
          lines.forEach(([top, h], j) => {
            if (h > 0 && (tops.length === 0 || top + h - tops[tops.length - 1]! > area)) tops.push(top);
            const k = Math.max(0, tops.length - 1);
            page[j] = k;
            if (h > 0) ends[k] = Math.max(ends[k] ?? 0, top + Math.min(h, area));
          });
          const pad = tops.map((top, k) => Math.max(0, (area - ((ends[k] ?? top) - top)) / 2));
          const n = Math.max(1, tops.length);
          const v = (journey.lp.get(copyActs[i]!) ?? 0) * n;
          copyLines[i]!.forEach((line, j) => {
            const p = page[j]!;
            const fin = p === 0 ? 1 : smooth((v - p) / FADE);
            const fout = p === n - 1 ? 1 : smooth((p + 1 - v) / FADE);
            const o = fin * fout;
            const h = lines[j]![1];
            setVar(line, "--o", o.toFixed(3));
            setVar(line, "--dy", `${(-(tops[p] ?? 0) + (pad[p] ?? 0) + (1 - fin) * 16).toFixed(1)}px`);
            setVar(line, "--s", h > area ? (area / h).toFixed(3) : "1");
            setVar(line, "visibility", o < 0.01 ? "hidden" : "visible");
          });
        });
      }
      // After the finale the 3D phone flies into the studio's phone: from the moment the finale
      // lets go (its bottom leaves the bottom edge) until that phone reaches its resting place (its
      // sticky top, or a quarter of the way down). Both scroll together, so where the studio phone
      // stood when the finale let go is its top now plus what has scrolled since. In the last stretch the stage fades as the real phone fades in, so one
      // phone becomes the other. Without the studio, the stage fades as the last act leaves.
      let outVal = end ? Math.max(0, Math.min(1, (vh * 0.6 - end.bottom) / (vh * 0.45))) : 0;
      if (dockEl && end) {
        const r = dockEl.getBoundingClientRect();
        const rest = Math.min(vh * 0.25, parseFloat(getComputedStyle(dockEl.closest(".cstudio__stage") ?? dockEl).top) || vh * 0.25);
        const gone = vh - end.bottom;
        const t = r.height > 0 ? Math.max(0, Math.min(1, gone / Math.max(1, r.top + gone - rest))) : 0;
        Object.assign(journey.dock, { t, x: r.left, y: r.top, w: r.width, h: r.height });
        // On its way the phone crosses the section's heading (on phones the studio phone sits below
        // it): it goes to a faint ghost under the type, then comes back just before it lands.
        const ghost = smooth(t / 0.22) * (1 - smooth((t - 0.56) / 0.2)) * (innerWidth < vh ? 0.82 : 0.5);
        outVal = Math.max(smooth((t - 0.82) / 0.18), ghost);
        setVar(dockEl, "--dock-in", smooth((t - 0.8) / 0.2).toFixed(3));
      }
      journey.out = outVal;
      document.documentElement.classList.toggle("journey-past", outVal >= 0.95);
      if (end) setVar(document.documentElement, "--journey-out", outVal.toFixed(3));
    };
    raf = requestAnimationFrame(loop);
    const onPointer = (e: PointerEvent) => {
      journey.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      journey.pointer.y = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener("pointermove", onPointer, { passive: true });

    // Mobile: subtle gyroscope parallax so holding the phone tilts the 3D canvas and catches light reflections
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (document.documentElement.classList.contains("reduced")) return;
      if (e.gamma === null || e.beta === null) return;
      const gx = Math.max(-1, Math.min(1, e.gamma / 26));
      const by = Math.max(-1, Math.min(1, (e.beta - 42) / 28));
      journey.pointer.x = gx;
      journey.pointer.y = by;
    };
    if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
      window.addEventListener("deviceorientation", onOrientation, { passive: true });
    }

    // Mobile: direct horizontal touch drag across the 3D stage spins the phone with fluid momentum
    let touchStartX = 0;
    let touchStartY = 0;
    let isHorizontalPhoneDrag = false;
    let canDragPhone = false;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0]!;
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      isHorizontalPhoneDrag = false;
      canDragPhone = innerWidth < 860 && t.clientY < innerHeight * 0.55 && journey.out < 0.9;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!canDragPhone || e.touches.length !== 1) return;
      const t = e.touches[0]!;
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (!isHorizontalPhoneDrag) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          isHorizontalPhoneDrag = true;
          journey.dragging = true;
        } else if (Math.abs(dy) > 10) {
          canDragPhone = false;
        }
      }
      if (isHorizontalPhoneDrag) {
        journey.spin += (dx / innerWidth) * Math.PI * 1.5;
        touchStartX = t.clientX;
        touchStartY = t.clientY;
      }
    };

    const onTouchEnd = () => {
      if (canDragPhone && isHorizontalPhoneDrag) {
        journey.dragging = false;
      }
      canDragPhone = false;
      isHorizontalPhoneDrag = false;
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener("pointermove", onPointer);
      if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
        window.removeEventListener("deviceorientation", onOrientation);
      }
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      document.documentElement.classList.remove("journey-past");
    };
  }, [mode]);

  useEffect(() => {
    document.documentElement.dataset.film = mode;
    return () => {
      delete document.documentElement.dataset.film;
    };
  }, [mode]);

  return (
    <Ctx.Provider value={mode}>
      {children}
      {mode === "full" && <Journey />}
    </Ctx.Provider>
  );
}
