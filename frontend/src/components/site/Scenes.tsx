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

type Part = { el: HTMLElement; delay: number; v: number };
type Scene = { el: HTMLElement; exits: boolean; v: number };

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Where an element sits in the page, read live: offsetTop ignores transforms, so the motion written
 * here never feeds back into it, and it is never stale (the homepage keeps settling its height
 * after load: fonts, the 3D stage, the pinned acts). Only opacity and transforms are written, so
 * reading layout here never forces a new layout.
 */
function docTop(el: HTMLElement): number {
  let y = 0;
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
  return y;
}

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
    let first = true;
    let openedAt: number | null = null;
    const onOpen = new WeakSet<HTMLElement>();

    const measure = () => {
      [...scenes, ...parts].forEach((s) => clear(s.el));
      vh = innerHeight;
      const y = scrollY;
      const found = [...document.querySelectorAll<HTMLElement>(SCENES)];
      const footer = document.querySelector<HTMLElement>("footer.footer");
      if (footer) found.push(footer);
      scenes = found.map((el) => ({ el, exits: !el.matches("footer"), v: 0 }));
      parts = [];
      if (openedAt === null) openedAt = y;
      for (const el of found) {
        for (const { el: p, i } of partsOf(el)) {
          // What was on screen when the page opened stays put, so nothing visible ever blinks out.
          // Decided on the first measure only (a later one, mid-scroll, must not freeze a block), and
          // withdrawn if the page then grows and pushes the block below that first screen.
          const at = docTop(p);
          if (first) {
            if (at - openedAt < vh) onOpen.add(p);
          }
          if (onOpen.has(p)) {
            if (at - openedAt < vh) continue;
            onOpen.delete(p);
          }
          parts.push({ el: p, delay: i * 0.07, v: 1 });
        }
      }
      first = false;
      paint();
    };

    const paint = () => {
      frame = 0;
      vh = innerHeight;
      const y = scrollY;
      const max = Math.max(0, root.scrollHeight - vh);
      const lift = Math.min(70, vh * 0.08);
      const start = vh + lift;
      for (const p of parts) {
        const at = docTop(p.el);
        const top = at - y;
        // Fully in by 64% of the screen, or by wherever the bottom of the page lets it reach.
        const done = Math.max(vh * 0.64, at - max);
        const raw = start - done < 1 ? 1 : clamp01((start - top) / (start - done));
        const e = easeOut(clamp01((raw - p.delay) / (1 - p.delay)));
        if (Math.abs(e - p.v) < 0.002 && e > 0 && e < 1) continue;
        if (e === p.v) continue;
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
        const bottomAt = docTop(s.el) + s.el.offsetHeight;
        // A block that can never scroll that far up (the last ones) never dims.
        const q = bottomAt - max >= vh * 0.42 ? 0 : easeOut(clamp01((vh * 0.42 - (bottomAt - y)) / (vh * 0.42)));
        if (Math.abs(q - s.v) < 0.002 && q > 0 && q < 1) continue;
        if (q === s.v) continue;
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

    // Measure once the new page has laid out, and again whenever it settles: <main> and the footer
    // change size (fonts, images, the homepage story taking its full height), the story switches
    // mode (data-film on <html>), or the page finishes loading. <body> is not watched: its box can
    // stay the same size while the page inside it grows.
    const opening = requestAnimationFrame(() => requestAnimationFrame(measure));
    const ro = new ResizeObserver(remeasure);
    for (const el of document.querySelectorAll("main, footer.footer")) ro.observe(el);
    const mo = new MutationObserver(remeasure);
    mo.observe(root, { attributes: true, attributeFilter: ["data-film"] });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", remeasure);
    addEventListener("load", remeasure);
    void document.fonts?.ready.then(remeasure);

    return () => {
      cancelAnimationFrame(opening);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(settle);
      ro.disconnect();
      mo.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", remeasure);
      removeEventListener("load", remeasure);
      [...scenes, ...parts].forEach((s) => clear(s.el));
    };
  }, [path]);

  return null;
}
