/**
 * Renders the animated SVG scenes the GitHub README shows, in light and dark:
 *   .github/readme/{hero,day,rituals,views,rule}-{light,dark}.svg
 * Everything comes from the site's own sources: the traced monogram and wordmark, the colour
 * tokens and the bundled fonts. Animations are CSS keyframes and SMIL, which GitHub plays inside
 * <img>. With prefers-reduced-motion every scene shows its finished frame.
 *
 * All text is drawn as outlines (scripts/text_paths.py), not set in a font: GitHub serves SVGs
 * with `Content-Security-Policy: default-src 'none'`, which blocks embedded fonts, so live text
 * would fall back to whatever serif each viewer's device has and break the layout.
 *
 *   pnpm readme:art        (needs Python 3 with fonttools and brotli)
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LOGO_MONOGRAM, LOGO_WORDMARK } from "../src/components/brand/logo-paths";
import { WORDMARK_LETTERS } from "../src/components/brand/pen-paths";
import { colors } from "../src/content/generated/tokens";

const ROOT = join(import.meta.dirname, "..", "..");
const OUT = join(ROOT, ".github", "readme");
const FONTS = join(import.meta.dirname, "..", "src", "fonts");

type Theme = "light" | "dark";
type Pal = ReturnType<typeof palette>;

function palette(t: Theme) {
  const c = t === "light" ? colors.light : colors.dark;
  return {
    t,
    bg: c.canvas,
    ink: c.text,
    soft: c["text-soft"],
    muted: c["text-muted"],
    accent: c.accent,
    fill: c["accent-fill"],
    rose: c.rosewood,
    ox: c.oxblood,
    noir: c.noir,
    blush: c.blush,
    hair: c.hairline,
    div: c.divider,
    sheet: c.sheet,
    linen: c.linen,
    housing: colors.light.ink,
    paper: "#FFFFFF",
    paperInk: colors.light.ink,
    paperSoft: colors.light["text-soft"],
    brass: colors.light.bronze,
  };
}

/* ------------------------------------------------------------------- type */

const FACE = {
  serif: "BodoniModa-Regular.woff2",
  serifSemi: "BodoniModa-SemiBold.woff2",
  italic: "BodoniModa-Italic.woff2",
  sans: "DMSans-Medium.woff2",
  sansBold: "DMSans-Bold.woff2",
  mono: "SpaceGrotesk-Medium.woff2",
  monoBold: "SpaceGrotesk-Bold.woff2",
} as const;
type Face = keyof typeof FACE;
type Run = { face: Face; size: number; text: string; ls?: number; cls?: string };
type Anchor = "start" | "middle" | "end";

/** Every text run in every scene, outlined in one batch once the scenes are written. */
const runs: { font: string; size: number; text: string; ls: number; anchor: Anchor; x: number; after: number[] }[] = [];

/**
 * A line of text as outlines: one path per run, each placed after the runs before it, inside a
 * group that carries `cls` (so CSS colour and animation apply to the group, not the paths' own
 * placement). Positions and shapes are placeholders until `outlineAll` fills them in.
 */
function T(cls: string, x: number, y: number, line: Run | Run[], anchor: Anchor = "start", attrs = "") {
  const list = Array.isArray(line) ? line : [line];
  if (list.length > 1 && anchor !== "start") throw new Error("multi-run text must start-anchor");
  const ids: number[] = [];
  const paths = list.map((r) => {
    const id = runs.length;
    runs.push({ font: join(FONTS, FACE[r.face]), size: r.size, text: r.text, ls: r.ls ?? 0, anchor, x, after: [...ids] });
    ids.push(id);
    return `<path${r.cls ? ` class="${r.cls}"` : ""} transform="translate(@@X${id}@@ ${y})" d="@@D${id}@@"/>`;
  });
  return `<g class="${cls}"${attrs ? ` ${attrs}` : ""}>${paths.join("")}</g>`;
}

/** Outlines every queued run (one Python call) and fills the placeholders in each scene. */
function outlineAll(svgs: string[]) {
  const res = spawnSync("python", [join(import.meta.dirname, "text_paths.py")], {
    input: JSON.stringify(runs.map(({ font, size, text, ls, anchor }) => ({ font, size, text, ls, anchor }))),
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (res.status !== 0) throw new Error(`text_paths.py failed: ${res.stderr || res.error}`);
  if (res.stderr) process.stderr.write(res.stderr);
  const out = JSON.parse(res.stdout) as { d: string; w: number }[];
  const xAt = (id: number) => runs[id]!.x + runs[id]!.after.reduce((s, a) => s + out[a]!.w, 0);
  return svgs.map((s) =>
    s.replace(/@@([XD])(\d+)@@/g, (_, k: string, n: string) => (k === "D" ? out[Number(n)]!.d : xAt(Number(n)).toFixed(2))),
  );
}

// The CSS keeps its type rules readable, but the text is outlined, so no font is ever requested.
const SERIF = "";
const SANS = "";
const MONO = "";
const TYPE = "";

const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/* ------------------------------------------------------------- keyframes */

const SILK = "cubic-bezier(.16,1,.3,1)";
const SETTLE = "cubic-bezier(.34,1.36,.64,1)";

/** A looping reveal: hidden until `a`%, in by `b`%, held, out between `o1`% and `o2`%. */
function loop(name: string, a: number, b: number, hidden: string, shown: string, o1 = 92, o2 = 97) {
  const p = (n: number) => `${Math.max(0, Math.min(100, n)).toFixed(2)}%`;
  return `@keyframes ${name}{0%,${p(a)}{${hidden}}${p(b)},${p(o1)}{${shown}}${p(o2)},100%{${hidden}}}`;
}

function svg(w: number, h: number, title: string, css: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
${body}
</svg>
`;
}

/* ================================================================== hero */

function hero(P: Pal) {
  const W = 1200;
  const H = 560;
  const D = 11; // seconds per loop
  const cx = 290;
  const cy = 290;
  const R = 196;
  const mono = LOGO_MONOGRAM;
  const ms = 210 / mono.w;
  const wm = LOGO_WORDMARK;
  const ws = 520 / wm.w;
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const long = i % 12 === 0;
    const mid = i % 4 === 0;
    const r1 = R - (long ? 18 : mid ? 11 : 6);
    return `<line x1="${(cx + Math.cos(a) * r1).toFixed(1)}" y1="${(cy + Math.sin(a) * r1).toFixed(1)}" x2="${(cx + Math.cos(a) * R).toFixed(1)}" y2="${(cy + Math.sin(a) * R).toFixed(1)}" class="tick${long ? " major" : ""}" style="animation-delay:${(i * 0.018).toFixed(3)}s"/>`;
  }).join("");
  // A 24-hour dial: midnight at the top, 06 on the right, noon at the foot, 18 on the left.
  const r = R - 36;
  const hours = (
    [
      ["24", 0, -1],
      ["06", 1, 0],
      ["12", 0, 1],
      ["18", -1, 0],
    ] as const
  )
    .map(([h, dx, dy]) => T("hr", cx + dx * r, cy + dy * r + 5, { face: "mono", size: 13, ls: 1, text: h }, "middle"))
    .join("");
  const letters = WORDMARK_LETTERS.map((d, i) => `<path d="${d}" fill-rule="evenodd" class="ltr" style="animation-name:ltr${i}"/>`).join("");
  const letterKf = WORDMARK_LETTERS.map((_, i) => loop(`ltr${i}`, 9 + i * 1.6, 17 + i * 1.6, "opacity:0;transform:translateY(46px)", "opacity:1;transform:none")).join("");
  const css = `
.bg{fill:${P.bg}}
.glow{animation:drift ${D * 2}s ease-in-out infinite alternate}
@keyframes drift{to{transform:translate(70px,-30px) scale(1.08)}}
.ring{fill:none;stroke:${P.hair};stroke-width:1}
.tick{stroke:${P.soft};stroke-width:1;opacity:.55;animation:tk ${D}s ${SILK} infinite both}
.tick.major{stroke:${P.ink};stroke-width:1.6;opacity:.9}
@keyframes tk{0%,2%{opacity:0}8%,93%{opacity:.7}98%,100%{opacity:0}}
.hr{${MONO};font-size:13px;fill:${P.soft};text-anchor:middle;letter-spacing:1px}
.ink{fill:${P.ink};stroke:${P.ink};stroke-width:5;stroke-dasharray:1;animation:pen ${D}s ${SILK} infinite both;fill-opacity:1;stroke-dashoffset:0}
@keyframes pen{0%,3%{stroke-dashoffset:1;fill-opacity:0}22%{stroke-dashoffset:0;fill-opacity:0}30%,92%{stroke-dashoffset:0;fill-opacity:1;stroke-opacity:0}97%,100%{stroke-dashoffset:0;fill-opacity:0;stroke-opacity:0}}
.hand{animation:show ${D}s linear infinite both}
@keyframes show{0%,4%{opacity:0}10%,93%{opacity:1}98%,100%{opacity:0}}
.dot{fill:${P.accent}}
.wm path{fill:${P.ink}}
.ltr{animation:${D}s ${SILK} infinite both;transform-box:fill-box}
${letterKf}
.kick{${SANS};font-weight:700;font-size:14px;letter-spacing:4.5px;fill:${P.accent};animation:k1 ${D}s ${SILK} infinite both}
${loop("k1", 6, 14, "opacity:0;transform:translateX(-14px)", "opacity:1;transform:none")}
.tag{${SERIF};font-size:56px;fill:${P.ink};animation:k2 ${D}s ${SILK} infinite both}
.tag .it{fill:${P.accent}}
${loop("k2", 24, 34, "opacity:0;clip-path:inset(0 100% 0 0)", "opacity:1;clip-path:inset(0 0 0 0)")}
.sub{${SANS};font-weight:500;font-size:18px;fill:${P.muted};animation:k3 ${D}s ${SILK} infinite both}
${loop("k3", 32, 40, "opacity:0;transform:translateY(10px)", "opacity:1;transform:none")}
.ed{${SANS};font-weight:700;font-size:11px;letter-spacing:2.6px;fill:${P.soft};animation:k4 ${D}s ${SILK} infinite both}
${loop("k4", 38, 46, "opacity:0", "opacity:1")}
.edot{fill:${P.accent};animation:breathe 2.2s ease-in-out infinite}
@keyframes breathe{50%{opacity:.25}}
.rule{stroke:${P.ink};stroke-opacity:.14;stroke-width:1;stroke-dasharray:1;animation:k5 ${D}s ${SILK} infinite both}
${loop("k5", 36, 48, "stroke-dashoffset:1", "stroke-dashoffset:0")}
`;
  const body = `
<defs>
  <radialGradient id="g" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="${P.t === "light" ? P.rose : P.ox}" stop-opacity="${P.t === "light" ? 0.22 : 0.42}"/>
    <stop offset="1" stop-color="${P.t === "light" ? P.rose : P.ox}" stop-opacity="0"/>
  </radialGradient>
</defs>
<rect class="bg" width="${W}" height="${H}" rx="28"/>
<g class="glow"><circle cx="${cx + 40}" cy="${cy}" r="360" fill="url(#g)"/></g>
<circle class="ring" cx="${cx}" cy="${cy}" r="${R}"/>
<circle class="ring" cx="${cx}" cy="${cy}" r="${R + 14}" stroke-dasharray="2 6"/>
${ticks}
${hours}
<g transform="translate(${cx - (mono.w * ms) / 2} ${cy - (mono.h * ms) / 2}) scale(${ms.toFixed(4)})">
  <path class="ink" d="${mono.d}" fill-rule="evenodd" pathLength="1" vector-effect="non-scaling-stroke"/>
</g>
<g class="hand">
  <g>
    <animateTransform attributeName="transform" type="rotate" from="-90 ${cx} ${cy}" to="270 ${cx} ${cy}" dur="${D}s" repeatCount="indefinite"/>
    <line x1="${cx}" y1="${cy}" x2="${cx + R - 24}" y2="${cy}" stroke="${P.accent}" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>
    <line x1="${cx}" y1="${cy}" x2="${cx - 30}" y2="${cy}" stroke="${P.accent}" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>
    <circle class="dot" cx="${cx + R}" cy="${cy}" r="5.5"/>
  </g>
  <circle cx="${cx}" cy="${cy}" r="4" fill="${P.accent}"/>
</g>
${T("kick", 560, 150, { face: "sansBold", size: 14, ls: 4.5, text: "NOTES · TASKS · LIFE" })}
<g class="wm" transform="translate(560 178) scale(${ws.toFixed(4)})">${letters}</g>
${T("tag", 556, 178 + wm.h * ws + 84, [
  { face: "serif", size: 56, text: "Curate your " },
  { face: "italic", size: 56, text: "everyday.", cls: "it" },
])}
${T("sub", 560, 178 + wm.h * ws + 128, { face: "sans", size: 18, text: "Notes, tasks, plans, habits, money, wardrobe, travel and journal." })}
${T("sub", 560, 178 + wm.h * ws + 154, { face: "sans", size: 18, text: "One calm, private app for Android. This is its website." })}
<line class="rule" x1="560" y1="${H - 70}" x2="${W - 64}" y2="${H - 70}" pathLength="1"/>
<circle class="edot" cx="566" cy="${H - 45}" r="3.5"/>
${T("ed", 580, H - 41, { face: "sansBold", size: 11, ls: 2.6, text: "THE WEBSITE · ISSUE NO. 001 · VOL. II · DAWN EDITION" })}
`;
  return svg(W, H, "NOTtEodo: Curate your everyday.", css, body);
}

/* =================================================================== day */

const ACTS: [string, string, number][] = [
  ["Dawn", "06:00", 6],
  ["One app", "06:30", 6.5],
  ["Capture", "07:05", 7.08],
  ["Two views", "08:00", 8],
  ["The tour", "09:00", 9],
  ["Every part", "09:30", 9.5],
  ["Plan", "10:15", 10.25],
  ["Focus", "11:30", 11.5],
  ["Money", "13:20", 13.33],
  ["Ceremonies", "19:45", 19.75],
  ["Ritual", "21:30", 21.5],
  ["Nodo", "22:00", 22],
  ["Privacy", "23:00", 23],
  ["Tomorrow", "06:00", 30],
];

function day(P: Pal) {
  const W = 1200;
  const H = 400;
  const D = 18;
  const X0 = 70;
  const X1 = W - 70;
  const HY = 252;
  const x = (h: number) => X0 + ((h - 6) / 24) * (X1 - X0);
  const f = (h: number) => ((h - 6) / 24) * 100; // % of the loop
  const sunA = x(5.6);
  const sunB = x(19.6);
  const moonB = x(29.6);
  // The ticks sit at their true hour, so the morning is crowded. The labels are an index below:
  // evenly spaced in two staggered rows, each tied to its tick by a hairline leader.
  const step = (X1 - X0) / (ACTS.length - 1);
  const labels = ACTS.map(([name, time, h], i) => {
    const tx = x(h);
    const lx = X0 + i * step;
    const low = i % 2 === 1;
    const ty = HY + (low ? 70 : 40);
    const at = f(h);
    return `<g class="act" style="animation-name:a${i}">
  <line x1="${tx}" y1="${HY - 7}" x2="${tx}" y2="${HY + 7}" class="atick"/>
  <path d="M ${tx} ${HY + 7} C ${tx} ${HY + 20}, ${lx} ${ty - 30}, ${lx} ${ty - 16}" class="lead"/>
  ${T("time", lx, ty, { face: "mono", size: 13, text: time }, "middle")}
  ${T("aname", lx, ty + 16, { face: "sansBold", size: 10.5, ls: 1.6, text: name.toUpperCase() }, "middle")}
</g>
<style>${loop(`a${i}`, at - 0.5, at + 1.5, "opacity:.38", "opacity:1", 97, 99.5)}</style>`;
  }).join("");
  const stars = Array.from({ length: 34 }, (_, i) => {
    const sx = x(19.8) + ((i * 97) % 100) / 100 * (moonB - x(19.8));
    const sy = 40 + ((i * 53) % 100) / 100 * 150;
    return `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(0.8 + (i % 3) * 0.5).toFixed(1)}" class="star" style="animation-delay:${((i * 0.37) % 3).toFixed(2)}s"/>`;
  }).join("");
  const css = `
.bg{fill:${P.bg}}
.title{${SERIF};font-style:italic;font-size:34px;fill:${P.ink}}
.title .it{fill:${P.accent}}
.subt{${SANS};font-weight:500;font-size:15px;fill:${P.soft}}
.horizon{stroke:${P.ink};stroke-opacity:.25;stroke-width:1}
.arc{fill:none;stroke:${P.soft};stroke-opacity:.35;stroke-width:1;stroke-dasharray:2 6}
.atick{stroke:${P.ink};stroke-width:1.4}
.lead{fill:none;stroke:${P.soft};stroke-opacity:.45;stroke-width:1}
.time{${MONO};font-size:13px;fill:${P.ink};text-anchor:middle}
.aname{${SANS};font-weight:700;font-size:10.5px;letter-spacing:1.6px;text-transform:uppercase;fill:${P.soft};text-anchor:middle}
.act{animation:${D}s linear infinite both}
.now{stroke:${P.accent};stroke-width:1.5}
.sky{animation:sky ${D}s linear infinite both}
@keyframes sky{0%{opacity:.9}20%{opacity:.35}50%{opacity:.9}56%{opacity:1}60%,96%{opacity:0}100%{opacity:.9}}
.night{animation:night ${D}s linear infinite both}
@keyframes night{0%,56%{opacity:0}62%,96%{opacity:1}100%{opacity:0}}
.sun{animation:sunfade ${D}s linear infinite both}
@keyframes sunfade{0%{opacity:.6}3%,55%{opacity:1}58.5%,100%{opacity:0}}
.moon{animation:moonfade ${D}s linear infinite both}
@keyframes moonfade{0%,57%{opacity:0}61%,96%{opacity:1}99%,100%{opacity:0}}
.star{fill:${P.t === "light" ? P.ink : P.linen};animation:tw 3s ease-in-out infinite}
@keyframes tw{50%{opacity:.15}}
`;
  const body = `
<defs>
  <radialGradient id="sunglow"><stop offset="0" stop-color="${P.rose}" stop-opacity=".55"/><stop offset="1" stop-color="${P.rose}" stop-opacity="0"/></radialGradient>
  <linearGradient id="dawn" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${P.rose}" stop-opacity="${P.t === "light" ? 0.2 : 0.35}"/><stop offset=".6" stop-color="${P.rose}" stop-opacity="0"/></linearGradient>
  <linearGradient id="nightg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.t === "light" ? P.ink : P.noir}" stop-opacity="${P.t === "light" ? 0.1 : 0.4}"/><stop offset="1" stop-color="${P.t === "light" ? P.ink : P.noir}" stop-opacity="0"/></linearGradient>
  <path id="sunpath" d="M ${sunA} ${HY} Q ${(sunA + sunB) / 2} ${-40} ${sunB} ${HY}"/>
  <path id="moonpath" d="M ${sunB} ${HY} Q ${(sunB + moonB) / 2} ${20} ${moonB} ${HY}"/>
</defs>
<rect class="bg" width="${W}" height="${H}" rx="28"/>
<rect class="sky" x="0" y="0" width="${W}" height="${HY}" fill="url(#dawn)"/>
<rect class="night" x="${x(19.6)}" y="0" width="${moonB - x(19.6)}" height="${HY}" fill="url(#nightg)"/>
<g class="night">${stars}</g>
${T("title", X0, 58, [
  { face: "italic", size: 34, text: "One day, " },
  { face: "italic", size: 34, text: "dawn to dawn.", cls: "it" },
])}
${T("subt", X0, 84, { face: "sans", size: 15, text: "The homepage is a single day in fourteen acts. Scroll, and a sun keeps its time." })}
<use href="#sunpath" class="arc"/>
<use href="#moonpath" class="arc"/>
<line class="horizon" x1="${X0 - 20}" y1="${HY}" x2="${X1 + 20}" y2="${HY}"/>
${labels}
<g class="sun">
  <circle r="46" fill="url(#sunglow)"/>
  <circle r="13" fill="${P.t === "light" ? P.accent : P.blush}"/>
  <animateMotion dur="${D}s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;${((19.6 - 6) / 24).toFixed(4)};1" calcMode="linear"><mpath href="#sunpath"/></animateMotion>
</g>
<g class="moon">
  <circle r="11" fill="${P.t === "light" ? P.ink : P.linen}"/>
  <circle r="11" cx="5" cy="-3" fill="${P.bg}"/>
  <animateMotion dur="${D}s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;${((19.6 - 6) / 24).toFixed(4)};${((29.6 - 6) / 24).toFixed(4)};1" calcMode="linear"><mpath href="#moonpath"/></animateMotion>
</g>
<line class="now" x1="${X0}" y1="${HY - 18}" x2="${X0}" y2="${HY + 18}">
  <animate attributeName="x1" from="${X0}" to="${X1}" dur="${D}s" repeatCount="indefinite"/>
  <animate attributeName="x2" from="${X0}" to="${X1}" dur="${D}s" repeatCount="indefinite"/>
</line>
`;
  return svg(W, H, "One day, dawn to dawn: the homepage's fourteen acts", css, body);
}

/* =============================================================== rituals */

function rituals(P: Pal) {
  const W = 1200;
  const H = 440;
  const D = 7;
  const PW = 360;
  const GAP = 30;
  const X = [30, 30 + PW + GAP, 30 + 2 * (PW + GAP)];
  const PY = 30;
  const PH = 330;
  const card = (x: number) => `<rect x="${x}" y="${PY}" width="${PW}" height="${PH}" rx="26" class="card"/>`;

  // 1. thermal receipt
  const rx = X[0]!;
  const paperW = 220;
  const px = rx + (PW - paperW) / 2;
  const slotY = PY + 76;
  const lines = [
    [0.62, "c"],
    [0.4, "c"],
    [0.86, "l"],
    [0.7, "l"],
    [0.78, "l"],
    [0.9, "l"],
    [0.66, "l"],
    [0.82, "l"],
  ];
  const zig = Array.from({ length: 23 }, (_, i) => `${px + i * 10},${i % 2 ? 236 : 244}`).join(" ");
  const receiptBody = `<g class="paper">
    <rect x="${px}" y="0" width="${paperW}" height="240" fill="${P.paper}" stroke="${P.hair}" stroke-width="1"/>
    <polygon points="${px},236 ${zig} ${px + paperW},236 ${px + paperW},236" fill="${P.paper}"/>
    ${T("rbrand", px + paperW / 2, 30, { face: "serifSemi", size: 19, text: "NOTtEodo" }, "middle")}
    ${T("rsub", px + paperW / 2, 46, { face: "mono", size: 9, ls: 1, text: "SPLIT BILL · NO. 4F2A9C" }, "middle")}
    <line x1="${px + 14}" y1="58" x2="${px + paperW - 14}" y2="58" class="perf"/>
    ${lines.map(([w, a], i) => `<rect x="${a === "c" ? px + (paperW - (w as number) * (paperW - 40)) / 2 : px + 20}" y="${70 + i * 13}" width="${((w as number) * (paperW - 40)).toFixed(1)}" height="4" rx="1" fill="${P.paperSoft}" opacity=".55"/>`).join("")}
    <line x1="${px + 14}" y1="178" x2="${px + paperW - 14}" y2="178" class="perf"/>
    ${T("rtot", px + 20, 198, { face: "monoBold", size: 14, text: "TOTAL" })}
    ${T("rtot rr", px + paperW - 20, 198, { face: "monoBold", size: 14, text: "₹966" }, "end")}
    ${Array.from({ length: 40 }, (_, i) => `<rect x="${px + 26 + i * 4.2}" y="208" width="${1 + (i * 7) % 3}" height="20" fill="${P.paperInk}"/>`).join("")}
  </g>`;
  // 2. wax seal
  const sx = X[1]! + PW / 2;
  const sy = PY + 186;
  // 3. passport stamp
  const tx = X[2]! + PW / 2;
  const ty = PY + 170;
  const splats = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return `<circle cx="${(tx + Math.cos(a) * 92).toFixed(1)}" cy="${(ty + Math.sin(a) * 58).toFixed(1)}" r="${2.2 + (i % 3)}" class="splat" style="--dx:${(-Math.cos(a) * 44).toFixed(1)}px;--dy:${(-Math.sin(a) * 28).toFixed(1)}px"/>`;
  }).join("");

  const caption = (x: number, k: string, t: string) =>
    T("cap", x + PW / 2, PY + PH + 44, { face: "italic", size: 24, text: t }, "middle") +
    T("capk", x + PW / 2, PY + PH + 66, { face: "sansBold", size: 11, ls: 2.4, text: k }, "middle");
  const where = (x: number, text: string) => T("where", x + 24, PY + 32, { face: "sans", size: 12, ls: 1.6, text });

  const css = `
.bg{fill:${P.bg}}
.card{fill:${P.sheet};stroke:${P.hair};stroke-width:1}
.cap{${SERIF};font-style:italic;font-size:24px;fill:${P.ink};text-anchor:middle}
.capk{${SANS};font-weight:700;font-size:11px;letter-spacing:2.4px;fill:${P.accent};text-anchor:middle}
.where{${SANS};font-weight:500;font-size:12px;letter-spacing:1.6px;fill:${P.soft}}
/* receipt */
.housing{fill:${P.housing}}
.status{${SANS};font-weight:700;font-size:10px;letter-spacing:2px;fill:${P.linen};opacity:.8}
.led{fill:${P.blush};animation:led .22s steps(2) infinite}
@keyframes led{50%{opacity:.3}}
.slot{fill:${"#000000"}}
.laser{fill:${P.blush};animation:laser ${D}s linear infinite both}
@keyframes laser{0%,4%{opacity:0}5%,48%{opacity:1}50%,100%{opacity:0}}
.paper{animation:feed ${D}s steps(14,end) infinite both}
@keyframes feed{0%,4%{transform:translateY(-240px);opacity:1}48%{transform:translateY(0);opacity:1}52%{transform:translateY(5px);opacity:1}55%,84%{transform:translateY(0);opacity:1}92%{transform:translate(70px,-200px) rotate(-14deg) scale(.5);opacity:0}100%{transform:translateY(-240px);opacity:0}}
.rbrand{${SERIF};font-weight:600;font-size:19px;fill:${P.paperInk};text-anchor:middle}
.rsub{${TYPE};font-size:9px;letter-spacing:1px;fill:${P.paperSoft};text-anchor:middle}
.perf{stroke:${P.paperInk};stroke-opacity:.5;stroke-dasharray:4 3;stroke-width:1.2}
.rtot{${TYPE};font-weight:700;font-size:14px;fill:${P.paperInk}}
.rtot.rr{text-anchor:end;fill:${P.ox}}
.sent{animation:sent ${D}s ${SETTLE} infinite both;transform-box:fill-box;transform-origin:center}
@keyframes sent{0%,86%{opacity:0;transform:scale(.4)}90%,96%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1)}}
/* wax seal */
.wax{animation:wax ${D}s ${SILK} infinite both;transform-box:fill-box;transform-origin:center}
@keyframes wax{0%,4%{transform:scale(.15);opacity:0}26%{transform:scale(1);opacity:1}40%{transform:scale(1)}44%{transform:scale(1.07,.92)}52%,92%{transform:scale(1);opacity:1}97%,100%{transform:scale(1);opacity:0}}
.signet{animation:signet ${D}s ${SILK} infinite both}
@keyframes signet{0%,22%{transform:translateY(-150px);opacity:0}30%{opacity:1}40%{transform:translateY(-58px)}44%{transform:translateY(-44px)}48%{transform:translateY(-58px)}62%{transform:translateY(-170px);opacity:1}66%,100%{transform:translateY(-170px);opacity:0}}
.imp{animation:imp ${D}s ${SETTLE} infinite both;transform-box:fill-box;transform-origin:center}
@keyframes imp{0%,43%{opacity:0;transform:scale(1.4)}52%,92%{opacity:1;transform:scale(1)}97%,100%{opacity:0;transform:scale(1)}}
.wn{${SERIF};font-style:italic;font-size:44px;fill:${P.linen};text-anchor:middle}
/* stamp */
.mark{animation:slam ${D}s cubic-bezier(.55,.055,.675,.19) infinite both;transform-box:fill-box;transform-origin:center}
@keyframes slam{0%,16%{transform:rotate(-6deg) scale(2.1);opacity:0}30%{transform:rotate(-6deg) scale(1);opacity:1}33%{transform:rotate(-6deg) scale(1.02)}36%,92%{transform:rotate(-6deg) scale(1);opacity:1}97%,100%{opacity:0;transform:rotate(-6deg) scale(1)}}
.stampbox{fill:none;stroke:${P.accent};stroke-width:2.6}
.stamptint{fill:${P.accent};opacity:.07}
.sk{${TYPE};font-weight:700;font-size:11px;letter-spacing:2px;fill:${P.accent};text-anchor:middle}
.sd{${SERIF};font-weight:600;font-size:22px;letter-spacing:2px;fill:${P.accent};text-anchor:middle}
.splat{fill:${P.accent};animation:splat ${D}s ${SILK} infinite both}
@keyframes splat{0%,30%{opacity:0;transform:translate(var(--dx),var(--dy))}33%{opacity:.6}60%,100%{opacity:0;transform:none}}
.paperlift{animation:sink ${D}s ease-out infinite both}
@keyframes sink{0%,29%{transform:none}32%{transform:translateY(3px)}38%,100%{transform:none}}
`;
  const body = `
<defs>
  <clipPath id="card2"><rect x="${X[1]}" y="${PY}" width="${PW}" height="${PH}" rx="26"/></clipPath>
  <clipPath id="feedclip"><rect x="${rx}" y="${slotY}" width="${PW}" height="${PY + PH - slotY - 2}" rx="0"/></clipPath>
  <radialGradient id="waxg" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="${P.blush}"/><stop offset=".45" stop-color="${P.ox}"/><stop offset="1" stop-color="${P.noir}"/></radialGradient>
  <linearGradient id="brass" x1="0" x2="1"><stop offset="0" stop-color="${P.housing}"/><stop offset=".45" stop-color="${P.brass}"/><stop offset=".6" stop-color="${P.linen}"/><stop offset="1" stop-color="${P.housing}"/></linearGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="${P.noir}" flood-opacity=".45"/></filter>
</defs>
<rect class="bg" width="${W}" height="${H}" rx="28"/>
${card(X[0]!)}${card(X[1]!)}${card(X[2]!)}

${where(X[0]!, "EXPENSES · SPLIT A BILL")}
<g clip-path="url(#feedclip)"><g transform="translate(0 ${slotY - 4})">${receiptBody}</g></g>
<rect x="${rx + 50}" y="${PY + 46}" width="${PW - 100}" height="38" rx="10" class="housing" filter="url(#soft)"/>
<circle cx="${rx + 68}" cy="${PY + 60}" r="3.5" class="led"/>
${T("status", rx + 80, PY + 64, { face: "sansBold", size: 10, ls: 2, text: "THERMAL PRINT" })}
<rect x="${rx + 64}" y="${PY + 72}" width="${PW - 128}" height="5" rx="2.5" class="slot"/>
<rect x="${rx + 72}" y="${PY + 73}" width="${PW - 144}" height="3" rx="1.5" class="laser"/>
<g class="sent"><circle cx="${rx + PW / 2}" cy="${PY + 210}" r="30" fill="${P.fill}"/><path d="M ${rx + PW / 2 - 12} ${PY + 211} l 8 8 l 16 -17" fill="none" stroke="${P.t === "light" ? P.paper : P.ink}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>

${where(X[1]!, "JOURNAL · THE PRIVATE VAULT")}
<g class="wax" filter="url(#soft)"><path transform="translate(${sx - 62} ${sy - 62}) scale(1.24)" d="M50 3c9 0 13 6 21 8s16 2 20 10-1 14 2 22 7 14 3 22-12 8-17 14-7 16-17 17-15-6-23-7-17 3-23-4-2-15-6-22S-3 50 3 42s9-9 12-16 4-15 13-18 13-5 22-5z" fill="url(#waxg)"/></g>
<g class="imp"><circle cx="${sx}" cy="${sy}" r="38" fill="none" stroke="${P.linen}" stroke-opacity=".55" stroke-width="1.6"/>${T("wn", sx, sy + 15, { face: "italic", size: 44, text: "N" }, "middle")}</g>
<g clip-path="url(#card2)"><g class="signet">
  <rect x="${sx - 20}" y="${sy - 150}" width="40" height="96" rx="20" fill="${P.housing}"/>
  <rect x="${sx - 28}" y="${sy - 62}" width="56" height="12" rx="6" fill="url(#brass)"/>
  <path d="M ${sx - 34} ${sy - 50} L ${sx + 34} ${sy - 50} L ${sx + 52} ${sy - 30} L ${sx - 52} ${sy - 30} Z" fill="url(#brass)"/>
  <rect x="${sx - 54}" y="${sy - 30}" width="108" height="9" rx="2" fill="url(#brass)"/>
</g></g>

${where(X[2]!, "TRAVEL · A NEW TRIP")}
<g class="paperlift">
  ${splats}
  <g class="mark">
    <rect x="${tx - 112}" y="${ty - 40}" width="224" height="80" rx="12" class="stamptint"/>
    <rect x="${tx - 112}" y="${ty - 40}" width="224" height="80" rx="12" class="stampbox"/>
    <rect x="${tx - 104}" y="${ty - 32}" width="208" height="64" rx="8" class="stampbox" stroke-width="1" opacity=".5"/>
    ${T("sk", tx, ty - 8, { face: "monoBold", size: 11, ls: 2, text: "NOTtEodo · APPROVED" }, "middle")}
    ${T("sd", tx, ty + 20, { face: "serifSemi", size: 22, ls: 2, text: "GOA · DEC 2026" }, "middle")}
  </g>
</g>

${caption(X[0]!, "PRINTED, LINE BY LINE", "The receipt")}
${caption(X[1]!, "PRESSED INTO OXBLOOD WAX", "The seal")}
${caption(X[2]!, "SLAMMED, INK AND ALL", "The stamp")}
`;
  return svg(W, H, "Three of the app's ceremonies: a printed receipt, a wax seal and a passport stamp", css, body);
}

/* ================================================================= views */

function views(P: Pal) {
  const W = 1200;
  const H = 340;
  const D = 8;
  const cx = 600;
  const rows = [0, 1, 2];
  const css = `
.bg{fill:${P.bg}}
.lbl{${SERIF};font-size:30px;fill:${P.ink}}
.lbl.it{font-style:italic;fill:${P.accent}}
.k{${SANS};font-weight:700;font-size:11px;letter-spacing:2.4px;fill:${P.soft}}
.cards{animation:cards ${D}s ${SILK} infinite both;transform-box:fill-box;transform-origin:center}
@keyframes cards{0%,30%{opacity:1;transform:none}46%,80%{opacity:0;transform:scaleY(.55)}92%,100%{opacity:1;transform:none}}
.card{fill:${P.sheet};stroke:${P.hair}}
.ed{animation:ed ${D}s ${SILK} infinite both}
@keyframes ed{0%,36%{opacity:0}50%,78%{opacity:1}88%,100%{opacity:0}}
.hl{stroke:${P.div};stroke-width:1.2;stroke-dasharray:1;animation:hl ${D}s ${SILK} infinite both}
@keyframes hl{0%,40%{stroke-dashoffset:1}56%,80%{stroke-dashoffset:0}88%,100%{stroke-dashoffset:1}}
.dot{fill:${P.accent}}
.bar{fill:${P.soft};opacity:.5}
.big{${SERIF};font-size:20px;fill:${P.ink}}
.num{${SERIF};font-style:italic;font-size:20px;fill:${P.accent}}
.f1{animation:f1 ${D}s ${SILK} infinite both}
.f2{animation:f2 ${D}s ${SILK} infinite both}
@keyframes f1{0%,14%{opacity:0;transform:translate(-150px,-70px)}20%{opacity:.9;transform:translate(-150px,-70px)}38%{opacity:.9;transform:translate(-40px,-20px)}44%,64%{opacity:0;transform:translate(-40px,-20px)}70%{opacity:.9;transform:translate(-40px,-20px)}84%{opacity:.9;transform:translate(-150px,-70px)}90%,100%{opacity:0;transform:translate(-150px,-70px)}}
@keyframes f2{0%,14%{opacity:0;transform:translate(150px,70px)}20%{opacity:.9;transform:translate(150px,70px)}38%{opacity:.9;transform:translate(40px,20px)}44%,64%{opacity:0;transform:translate(40px,20px)}70%{opacity:.9;transform:translate(40px,20px)}84%{opacity:.9;transform:translate(150px,70px)}90%,100%{opacity:0;transform:translate(150px,70px)}}
.finger{fill:${P.accent};fill-opacity:.16;stroke:${P.accent};stroke-width:1.5}
.sw1{animation:sw1 ${D}s ${SILK} infinite both}
.sw2{animation:sw2 ${D}s ${SILK} infinite both}
@keyframes sw1{0%,36%{opacity:1}46%,82%{opacity:.35}92%,100%{opacity:1}}
@keyframes sw2{0%,36%{opacity:.35}46%,82%{opacity:1}92%,100%{opacity:.35}}
`;
  const cardsG = rows
    .map((i) => {
      const y = 92 + i * 70;
      return `<rect x="${cx - 200}" y="${y}" width="400" height="58" rx="16" class="card" filter="url(#sh)"/>
<circle cx="${cx - 172}" cy="${y + 29}" r="6" class="dot"/>
<rect x="${cx - 152}" y="${y + 19}" width="${[180, 140, 200][i]}" height="8" rx="4" fill="${P.ink}" opacity=".8"/>
<rect x="${cx - 152}" y="${y + 34}" width="${[110, 160, 90][i]}" height="6" rx="3" class="bar"/>
<rect x="${cx + 130}" y="${y + 18}" width="50" height="22" rx="11" fill="${P.accent}" opacity=".12"/>`;
    })
    .join("");
  const edG = rows
    .map((i) => {
      const y = 112 + i * 62;
      return `${T("num", cx - 196, y, { face: "italic", size: 20, text: ["I", "II", "III"][i]! })}
${T("big", cx - 150, y, { face: "serif", size: 20, text: ["Call the bank about the card", "Submit the lab report", "Book a train to Pune"][i]! })}
<line x1="${cx - 200}" y1="${y + 22}" x2="${cx + 200}" y2="${y + 22}" class="hl" pathLength="1"/>`;
    })
    .join("");
  const body = `
<defs><filter id="sh" x="-10%" y="-30%" width="120%" height="180%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="${P.t === "light" ? P.ink : P.noir}" flood-opacity="${P.t === "light" ? 0.1 : 0.5}"/></filter></defs>
<rect class="bg" width="${W}" height="${H}" rx="28"/>
<g class="sw1">${T("lbl", 120, 160, { face: "serif", size: 30, text: "Cards" })}${T("k", 120, 186, { face: "sansBold", size: 11, ls: 2.4, text: "TACTILE · ALIVE" })}</g>
<g class="sw2">${T("lbl it", W - 120, 160, { face: "italic", size: 30, text: "Editorial" }, "end")}${T("k", W - 120, 186, { face: "sansBold", size: 11, ls: 2.4, text: "WORDS ON PAPER" }, "end")}</g>
<g class="cards">${cardsG}</g>
<g class="ed">${edG}</g>
<g transform="translate(${cx} 170)"><circle r="16" class="finger f1"/><circle r="16" class="finger f2"/></g>
${T("k", cx, H - 26, { face: "sansBold", size: 11, ls: 2.4, text: "PINCH TO FLATTEN · SPREAD TO LIFT · THE WHOLE SITE FOLLOWS" }, "middle")}
`;
  return svg(W, H, "Two views of every screen: Cards and Editorial", css, body);
}

/* ================================================================== rule */

function rule(P: Pal) {
  const W = 1200;
  const H = 36;
  const css = `
.l{stroke:${P.ink};stroke-opacity:.14;stroke-width:1}
.d{fill:${P.accent}}
.n{${SERIF};font-style:italic;font-size:20px;fill:${P.accent};text-anchor:middle}
`;
  const body = `
<line class="l" x1="0" y1="18" x2="${W / 2 - 22}" y2="18"/><line class="l" x1="${W / 2 + 22}" y1="18" x2="${W}" y2="18"/>
${T("n", W / 2, 25, { face: "italic", size: 20, text: "§" }, "middle")}
<circle class="d" r="3.2" cy="18"><animate attributeName="cx" values="0;${W / 2 - 30};${W / 2 - 30}" keyTimes="0;.9;1" dur="5s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="5s" repeatCount="indefinite"/></circle>
<circle class="d" r="3.2" cy="18"><animate attributeName="cx" values="${W};${W / 2 + 30};${W / 2 + 30}" keyTimes="0;.9;1" dur="5s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="5s" repeatCount="indefinite"/></circle>
`;
  return svg(W, H, "Section rule", css, body);
}

/* ================================================================== main */

mkdirSync(OUT, { recursive: true });
const scenes = { hero, day, rituals, views, rule };
const files: string[] = [];
const drafts: string[] = [];
for (const t of ["light", "dark"] as const) {
  const P = palette(t);
  for (const [name, fn] of Object.entries(scenes)) {
    files.push(`${name}-${t}.svg`);
    drafts.push(fn(P));
  }
}
const finals = outlineAll(drafts);
files.forEach((f, i) => {
  if (/<text[\s>]|@@/.test(finals[i]!)) throw new Error(`${f}: live text or an unfilled placeholder is left`);
  writeFileSync(join(OUT, f), finals[i]!);
  console.log(`✓ .github/readme/${f}  ${(finals[i]!.length / 1024).toFixed(0)} KB`);
});
