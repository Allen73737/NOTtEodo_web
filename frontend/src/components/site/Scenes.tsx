"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Scenes: every block of every page enters and leaves with the scroll, down to the end of the footer.
 *
 * Each top-level block of a page (and the footer) is a scene. Its contents come in one after another
 * as they reach the screen: they rise, settle from a slight shrink and clear into place, and grid items
 * follow each other. As a scene leaves the top it drifts up, settles back and dims. The motion
 * follows the scroll both ways, and runs in every browser (no scroll-timeline needed).
 *
 * Blocks already on screen when a page opens never hide, and the homepage's story acts (which have
 * their own motion) and sections that hold an overlay fixed to the screen are left alone. With reduced
 * motion nothing moves. Only opacity, translate and scale are written, so nothing is laid out again.
 */
const SCENES =
  "main .page-swap > :is(section, header, article, .section):not(.act, .intro, .daysky, :has(.viewer, .peek, .resume, .toc-pill, .toc-sheet))";
const FOOTER_PARTS = ".endband__inner > :not(.endband__line), .footer__top > *, .footer__grid > *, .footer__bottom";

type Part = { el: HTMLElement; top: number; start: number; delay: number; v: number };
type Scene = { el: HTMLElement; bottom: number; exits: boolean; v: number };

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** A scene's parts: descend through lone wrappers, and let a grid's items come in one by one. */
function partsOf(scene: HTMLElement): { el: HTMLElement; i: number }[] {
  if (scene.matches("footer")) return [...scene.querySelectorAll<HTMLElement>(FOOTER_PARTS)].map((el, i) => ({ el, i: i % 6 }));
  let box: Element = scene;
  while (box.children.length === 1 && box.firstElementChild!.children.length > 1) box = box.firstElementChild!;
  const out: { el: HTMLElement; i: number }[] = [];
  for (const c of box.children) {
    if (!(c instanceof HTMLElement) || c.matches("script, style, [hidden]") || c.closest("[data-no-reveal]")) continue;
    const cs = getComputedStyle(c);
    if (cs.display === "none" || cs.position === "fixed" || cs.position === "sticky") continue;
    if (cs.display.includes("grid") && c.children.length >= 3 && c.children.length <= 24) {
      [...c.children].forEach((g, i) => g instanceof HTMLElement && out.push({ el: g, i: i % 6 }));
    } else out.push({ el: c, i: 0 });
  }
  return out;
}

function clear(el: HTMLElement) {
  el.style.removeProperty("opacity");
  el.style.removeProperty("translate");
  el.style.removeProperty("scale");
  delete el.dataset.scene;
}

export function Scenes() {
  const path = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let scenes: Scene[] = [];
    let parts: Part[] = [];
    let frame = 0;
    let vh = innerHeight;

    const measure = () => {
      [...scenes, ...parts].forEach((s) => clear(s.el));
      vh = innerHeight;
      const y = scrollY;
      const max = Math.max(0, root.scrollHeight - vh);
      const lift = Math.min(70, vh * 0.08);
      const found = [...document.querySelectorAll<HTMLElement>(SCENES)];
      const footer = document.querySelector<HTMLElement>("footer.footer");
      if (footer) found.push(footer);
      scenes = [];
      parts = [];
      for (const el of found) {
        const r = el.getBoundingClientRect();
        const bottom = r.bottom + y;
        scenes.push({ el, bottom, exits: !el.matches("footer") && bottom - max < vh * 0.42, v: 0 });
        for (const { el: p, i } of partsOf(el)) {
          const top = p.getBoundingClientRect().top + y;
          // Already on screen when the page opened: it stays put.
          if (top < vh) continue;
          const start = vh + lift;
          const done = Math.max(vh * 0.64, top - max);
          if (start - done < 40) continue;
          parts.push({ el: p, top, start, delay: i * 0.07, v: 1 });
        }
      }
      paint();
    };

    const paint = () => {
      frame = 0;
      const y = scrollY;
      // The page can grow after measuring (images, late content): whatever the bottom of the page
      // can reach is always fully in.
      const max = root.scrollHeight - vh;
      const lift = Math.min(70, vh * 0.08);
      for (const p of parts) {
        const top = p.top - y;
        const done = Math.max(vh * 0.64, p.top - max);
        const raw = p.start - done < 1 ? 1 : clamp01((p.start - top) / (p.start - done));
        const e = easeOut(clamp01((raw - p.delay) / (1 - p.delay)));
        if (Math.abs(e - p.v) < 0.002) continue;
        p.v = e;
        if (e >= 1) clear(p.el);
        else {
          p.el.dataset.scene = "";
          p.el.style.opacity = e.toFixed(3);
          p.el.style.translate = `0 ${((1 - e) * lift).toFixed(1)}px`;
          p.el.style.scale = (0.965 + 0.035 * e).toFixed(4);
        }
      }
      for (const s of scenes) {
        if (!s.exits) continue;
        const bottom = s.bottom - y;
        const q = easeOut(clamp01((vh * 0.42 - bottom) / (vh * 0.42)));
        if (Math.abs(q - s.v) < 0.002) continue;
        s.v = q;
        if (q <= 0) clear(s.el);
        else {
          s.el.dataset.scene = "";
          s.el.style.opacity = (1 - 0.8 * q).toFixed(3);
          s.el.style.translate = `0 ${(-0.06 * vh * q).toFixed(1)}px`;
          s.el.style.scale = (1 - 0.035 * q).toFixed(4);
        }
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    let settle = 0;
    const remeasure = () => {
      cancelAnimationFrame(settle);
      settle = requestAnimationFrame(measure);
    };

    // Measure once the new page has laid out (and again when fonts and images settle its height).
    const first = requestAnimationFrame(() => requestAnimationFrame(measure));
    const ro = new ResizeObserver(remeasure);
    ro.observe(document.body);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", remeasure);
    void document.fonts?.ready.then(remeasure);

    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(settle);
      ro.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", remeasure);
      [...scenes, ...parts].forEach((s) => clear(s.el));
    };
  }, [path]);

  return null;
}
