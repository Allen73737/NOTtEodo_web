"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Scenes: every block of every page enters and leaves with the scroll, down to the end of the footer.
 *
 * Each top-level block of a page (and the footer) is a scene, and its contents are its parts. Every
 * part has an entrance, as it comes up from the bottom of the screen, and an exit, as it leaves at
 * the top. Both follow the scroll, both ways and every time: scroll back up and the parts that left
 * come back down, the ones below go back out.
 *
 * Each kind of part moves in its own way:
 *  - kicker: section labels and small lines slide in from the side and drift off the same way;
 *  - title: headlines rise and tip up from a hinge at their foot, and tip back as they leave;
 *  - card: grid items are dealt in 3D, one column after another, fanned from the middle out,
 *    and fold away upwards as they leave;
 *  - stage: big blocks (the studio) open out of a rounded window as they grow to full size;
 *  - pop: the studio's tabs grow in place, since their strip would clip any travel;
 *  - rise: everything else rises and clears into place.
 *
 * Inside the studio, the reasons cards and the footer, the pieces are parts too, so each line, tab
 * and link comes and goes by itself within its block.
 *
 * What is on screen when a page opens doesn't make an entrance (nothing visible blinks out). The
 * homepage's story acts have their own motion and are left alone, as are sections holding an overlay
 * fixed to the screen. With reduced motion nothing moves. Only opacity and transforms are written.
 */
const SCENES =
  "main .page-swap > :is(section, header, article, .section):not(.act, .intro, .daysky, :has(.viewer, .peek, .resume, .toc-pill, .toc-sheet))";
const FOOTER_PARTS =
  ".endband__kicker, .endband__line, .endband__cta > *, .footer__brand, .footer__brand > *, .footer__qr > *, .footer__grid p, .footer__grid li, .footer__bottom > *, .footer__giant";

type Kind = "rise" | "kicker" | "kicker-r" | "title" | "card" | "stage" | "pop";
type Part = { el: HTMLElement; kind: Kind; delay: number; side: number; zone?: number; still: boolean; last: string };

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 2);
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Where an element sits in the page, read live: offsetTop ignores transforms, so the motion written
 * here never feeds back into it, and it is never stale (the homepage keeps settling its height
 * after load). A read after a write makes the browser restyle the page, so all reads come first.
 */
function docTop(el: HTMLElement): number {
  let y = 0;
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
  return y;
}

function kindOf(el: HTMLElement, inGrid: boolean, vh: number): Kind {
  if (inGrid) return "card";
  if (el.matches(".footer__qr > *, .shead__action")) return "kicker-r";
  if (el.matches(".cstudio__tabs > button")) return "pop";
  if (el.matches(".shead__top, .t-eyebrow, .t-label, .endband__kicker, .footer__brand > *, .footer__grid li, .act__kicker, .why__n")) return "kicker";
  if (el.matches(".t-display, .t-h1, .t-h2, h2, h1, .endband__line")) return "title";
  if (el.offsetHeight > vh * 0.55) return "stage";
  return "rise";
}

type Found = Omit<Part, "still" | "last">;

/** Blocks whose pieces also move by themselves: the pieces join the block, or stand in for it. */
function pieces(p: Found, vh: number): Found[] {
  const deal = (sel: string, step: number): Found[] =>
    [...p.el.querySelectorAll<HTMLElement>(sel)].map((el, i) => ({ el, kind: kindOf(el, false, vh), delay: Math.min(0.5, p.delay + i * step), side: 0 }));
  if (p.el.matches(".shead__top")) return deal(":scope > *", 0.08);
  if (p.el.matches(".why__card")) return [p, ...deal(":scope > *", 0.1)];
  if (p.el.matches(".cstudio__tabs")) return [p, ...deal(":scope > button", 0.06)];
  // The settings card and the phone fill the screen: they start leaving while still well in view.
  if (p.el.matches(".cstudio__body")) return [...deal(":scope > *", 0.08).map((q) => ({ ...q, zone: 0.7 })), ...deal(".cstudio__panel > *", 0.04)];
  return [p];
}

/** A scene's parts: descend through lone wrappers, and deal a grid's items one by one. */
function partsOf(scene: HTMLElement, vh: number): Found[] {
  if (scene.matches("footer")) {
    return [...scene.querySelectorAll<HTMLElement>(FOOTER_PARTS)].map((el) => {
      const col = el.closest(".footer__grid > *");
      const i = col ? [...col.parentElement!.children].indexOf(col) : [...el.parentElement!.children].indexOf(el);
      return { el, kind: kindOf(el, false, vh), delay: Math.min(i, 4) * 0.07, side: 0 };
    });
  }
  let box: Element = scene;
  while (box.children.length === 1 && box.firstElementChild!.children.length > 1) box = box.firstElementChild!;
  const out: Found[] = [];
  const add = (c: Element) => {
    if (!(c instanceof HTMLElement) || c.matches("script, style, [hidden]") || c.closest("[data-no-reveal]")) return;
    const cs = getComputedStyle(c);
    if (cs.display === "none" || cs.position === "fixed" || cs.position === "sticky" || cs.position === "absolute") return;
    if (cs.display.includes("grid") && c.children.length >= 2 && c.children.length <= 24) {
      const cols = Math.max(1, cs.gridTemplateColumns.split(" ").filter(Boolean).length);
      // A head (kicker, title, lede) is a one-column grid, and a layout grid has big halves: their
      // children come in one by one, each in its own way. Only grids of card-sized items are dealt.
      const big = [...c.children].some((g) => (g as HTMLElement).offsetHeight > vh * 0.6);
      if ((cols === 1 && !c.matches(".why, .grid-auto, .grid")) || big) {
        [...c.children].forEach((g, i) => {
          if (!(g instanceof HTMLElement)) return;
          const gs = getComputedStyle(g);
          if (gs.position === "absolute" || gs.display === "none") return;
          out.push({ el: g, kind: kindOf(g, false, vh), delay: Math.min(i, 4) * 0.06, side: 0 });
        });
        return;
      }
      [...c.children].forEach((g, i) => {
        if (!(g instanceof HTMLElement)) return;
        const col = i % cols;
        const row = Math.floor(i / cols);
        out.push({ el: g, kind: "card", delay: Math.min(0.42, col * 0.1 + row * 0.03), side: col - (cols - 1) / 2 });
      });
      return;
    }
    out.push({ el: c, kind: kindOf(c, false, vh), delay: 0, side: 0 });
  };
  for (const c of box.children) add(c);
  return out.flatMap((p) => pieces(p, vh));
}

const PROPS = ["opacity", "translate", "rotate", "scale", "clip-path", "transform-origin"];
function clear(el: HTMLElement) {
  for (const p of PROPS) el.style.removeProperty(p);
  delete el.dataset.scene;
}

/** The look of a part: `a` is how far it still has to come in (1 → 0), `x` how far it has gone out (0 → 1). */
function styleFor(p: Part, a: number, x: number, lift: number): Record<string, string> | null {
  if (a <= 0.0005 && x <= 0.0005) return null;
  const f = (n: number, d = 1) => n.toFixed(d);
  switch (p.kind) {
    case "kicker":
    case "kicker-r": {
      const dir = p.kind === "kicker" ? -1 : 1;
      return x > 0
        ? { opacity: f(1 - 0.9 * x, 3), translate: `${f(dir * 40 * x)}px ${f(-lift * 0.7 * x)}px`, rotate: "none", scale: "none" }
        : { opacity: f(1 - a, 3), translate: `${f(dir * 64 * a)}px ${f(lift * 0.25 * a)}px`, rotate: "none", scale: "none" };
    }
    case "title":
      return x > 0
        ? { opacity: f(1 - 0.9 * x, 3), translate: `0 ${f(-lift * 1.1 * x)}px`, rotate: `x ${f(-18 * x)}deg`, scale: f(1 - 0.03 * x, 4), "transform-origin": "50% 0%" }
        : { opacity: f(1 - a, 3), translate: `0 ${f(lift * 1.5 * a)}px`, rotate: `x ${f(28 * a)}deg`, scale: "none", "transform-origin": "50% 100%" };
    case "card": {
      const s = p.side;
      return x > 0
        ? {
            opacity: f(1 - x, 3),
            translate: `${f(s * 26 * x)}px ${f(-lift * 1.1 * x)}px`,
            rotate: `1 ${f(s * 0.28, 2)} 0 ${f(-32 * x)}deg`,
            scale: f(1 - 0.1 * x, 4),
            "transform-origin": "50% 0%",
          }
        : {
            opacity: f(Math.pow(1 - a, 0.8), 3),
            translate: `${f(s * 52 * a)}px ${f(lift * 1.7 * a)}px`,
            rotate: `1 ${f(-s * 0.3, 2)} 0 ${f(44 * a)}deg`,
            scale: f(0.86 + 0.14 * (1 - a), 4),
            "transform-origin": "50% 100%",
          };
    }
    case "stage":
      return x > 0
        ? { opacity: f(1 - 0.75 * x, 3), translate: `0 ${f(-lift * x)}px`, rotate: "none", scale: f(1 - 0.06 * x, 4), "clip-path": "none" }
        : {
            opacity: f(Math.min(1, (1 - a) * 1.8), 3),
            translate: `0 ${f(lift * 1.6 * a)}px`,
            rotate: "none",
            scale: f(0.9 + 0.1 * (1 - a), 4),
            "clip-path": `inset(${f(12 * a, 2)}% ${f(5 * a, 2)}% 0% ${f(5 * a, 2)}% round ${f(36 * a)}px)`,
          };
    case "pop":
      return { opacity: f((1 - a) * (1 - x), 3), translate: "none", rotate: "none", scale: f(1 - 0.3 * Math.max(a, x), 4) };
    default:
      return x > 0
        ? { opacity: f(1 - 0.88 * x, 3), translate: `0 ${f(-lift * 0.9 * x)}px`, rotate: "none", scale: f(1 - 0.04 * x, 4) }
        : { opacity: f(1 - a, 3), translate: `0 ${f(lift * a)}px`, rotate: "none", scale: f(0.965 + 0.035 * (1 - a), 4) };
  }
}

export function Scenes() {
  const path = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let parts: Part[] = [];
    let frame = 0;
    let vh = innerHeight;
    let first = true;
    let openedAt: number | null = null;
    const onOpen = new WeakSet<HTMLElement>();

    const measure = () => {
      parts.forEach((p) => clear(p.el));
      vh = innerHeight;
      const y = scrollY;
      const found = [...document.querySelectorAll<HTMLElement>(SCENES)];
      const footer = document.querySelector<HTMLElement>("footer.footer");
      if (footer) found.push(footer);
      parts = [];
      if (openedAt === null) openedAt = y;
      for (const scene of found) {
        for (const part of partsOf(scene, vh)) {
          // What is on screen when the page opens makes no entrance, so nothing visible blinks out.
          // Decided on the first measure only, and withdrawn if the page then grows and pushes it down.
          const at = docTop(part.el);
          if (first && at - openedAt < vh) onOpen.add(part.el);
          let still = false;
          if (onOpen.has(part.el)) {
            if (at - openedAt < vh) still = true;
            else onOpen.delete(part.el);
          }
          parts.push({ ...part, still, last: "" });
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
      const lift = Math.min(72, vh * 0.085);
      const start = vh + lift;
      const box = parts.map((p) => [docTop(p.el), p.el.offsetHeight] as const);
      for (const [i, p] of parts.entries()) {
        const [at, h] = box[i]!;
        const top = at - y;
        const bottom = top + h;
        // In: from just below the screen to a little under its middle (or as far as the end of the page lets it reach).
        const done = Math.max(vh * 0.56, at - max);
        const rawIn = p.still || start - done < 1 ? 1 : clamp01((start - top) / (start - done));
        const e = easeOut(clamp01((rawIn - p.delay) / (1 - p.delay)));
        // Out: as its foot crosses the top of the screen, gone as it reaches the edge. What is still on
        // screen when the page ends can't leave, so it stays whole instead of resting half faded.
        const zone = vh * (p.zone ?? 0.4);
        const rawOut = at + h <= max ? clamp01((zone - bottom) / zone) : 0;
        const x = smooth(clamp01((rawOut - p.delay * 0.5) / (1 - p.delay * 0.5)));
        const st = styleFor(p, 1 - e, x, lift);
        const key = st ? JSON.stringify(st) : "";
        if (key === p.last) continue;
        p.last = key;
        if (!st) {
          clear(p.el);
          continue;
        }
        p.el.dataset.scene = "";
        for (const [k, v] of Object.entries(st)) p.el.style.setProperty(k, v);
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
    // Choosing another studio tab swaps in a new panel, whose lines have to be found again.
    document.querySelectorAll(".cstudio__details").forEach((el) => mo.observe(el, { childList: true }));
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
      parts.forEach((p) => clear(p.el));
    };
  }, [path]);

  return null;
}
