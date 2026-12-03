"use client";

import { useEffect, useRef, useState } from "react";
import { ViewStyleGlyph } from "@/components/brand/ViewStyleGlyph";
import { haptic, play } from "@/lib/sound";
import { InkStrike } from "@/motion/primitives";
import { switchView, toggleTheme } from "@/motion/theme-wash";
import { useView } from "@/lib/prefs";
import { curves, useTimeline } from "./ceremony";
import { journey, useFilmMode } from "./FilmProvider";

/* ------------------------------------------------------------ drag to turn */

/** A watch crown for the 3D phone: drag (or use the arrow keys) to turn it; it settles back when you let go. */
export function SpinPad() {
  const mode = useFilmMode();
  const [deg, setDeg] = useState(0);
  if (mode !== "full") return null;
  const release = () => {
    journey.dragging = false;
    setDeg(0);
    play("tick");
  };
  return (
    <label className="spinpad">
      <span className="t-label">Turn the phone</span>
      <input
        type="range"
        min={-180}
        max={180}
        step={1}
        value={deg}
        className="spinpad__range"
        onPointerDown={() => (journey.dragging = true)}
        onPointerUp={release}
        onKeyUp={release}
        onBlur={release}
        onChange={(e) => {
          const v = Number(e.target.value);
          journey.dragging = true;
          journey.spin = (v * Math.PI) / 180;
          if (Math.abs(v - deg) >= 15) haptic(6);
          setDeg(v);
        }}
      />
    </label>
  );
}

/** The Aa pill, big: switches this whole site between Cards and Editorial, and relights it. */
export function ViewSwitch() {
  const view = useView();
  return (
    <div className="viewswitch">
      <div className="seg" role="group" aria-label="View">
        {(["cards", "editorial"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            onClick={() => {
              if (view === v) return;
              play("paper");
              haptic(12);
              switchView(v);
            }}
          >
            <ViewStyleGlyph editorial={v === "editorial"} size={16} />
            <span>{v === "cards" ? "Cards" : "Editorial"}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-ghost" onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}>
        Day / night
      </button>
      <PinchPad />
    </div>
  );
}

/**
 * The app's pinch gesture: pinch in on Cards and they melt flat into Editorial; spread on Editorial
 * and the cards come back. Two fingers on a touch screen, a trackpad pinch on a laptop, or a tap.
 * The little page follows your fingers live (--flat), and commits with a detent past a third.
 */
function PinchPad() {
  const view = useView();
  const pad = useRef<HTMLButtonElement>(null);
  const [live, setLive] = useState<number | null>(null);
  const base = view === "editorial" ? 1 : 0;
  const flat = live ?? base;

  useEffect(() => {
    const el = pad.current;
    if (!el) return;
    let d0 = 0;
    let acc = 0;
    let idle = 0;
    const commit = (to: number) => {
      const next = to > 0.5 ? "editorial" : "cards";
      setLive(null);
      if (next !== view) {
        play("paper");
        haptic(14);
        switchView(next);
      }
    };
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0]!.clientX - e.touches[1]!.clientX, e.touches[0]!.clientY - e.touches[1]!.clientY);
    const tStart = (e: TouchEvent) => {
      if (e.touches.length === 2) d0 = dist(e);
    };
    let now = base;
    const tMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !d0) return;
      e.preventDefault();
      const r = dist(e) / d0;
      // Pinching in (r < 1) flattens; spreading (r > 1) lifts.
      now = Math.max(0, Math.min(1, base + (1 - r) * 1.6));
      setLive(now);
    };
    const tEnd = () => {
      if (!d0) return;
      d0 = 0;
      commit(Math.abs(now - base) > 0.33 ? 1 - base : base);
      now = base;
    };
    // Trackpad pinches arrive as ctrl+wheel; only here do we take them from the browser's zoom.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      acc = Math.max(-1, Math.min(1, acc + e.deltaY * 0.012));
      setLive(Math.max(0, Math.min(1, base + acc)));
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        commit(Math.abs(acc) > 0.33 ? 1 - base : base);
        acc = 0;
      }, 160);
    };
    el.addEventListener("touchstart", tStart, { passive: true });
    el.addEventListener("touchmove", tMove, { passive: false });
    el.addEventListener("touchend", tEnd);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      clearTimeout(idle);
      el.removeEventListener("touchstart", tStart);
      el.removeEventListener("touchmove", tMove);
      el.removeEventListener("touchend", tEnd);
      el.removeEventListener("wheel", wheel);
    };
  }, [view, base]);

  return (
    <button
      ref={pad}
      type="button"
      className="pinchpad"
      style={{ ["--flat" as string]: flat }}
      aria-label={view === "cards" ? "Pinch in, or press, to flatten into Editorial" : "Spread, or press, to lift back into Cards"}
      onClick={() => {
        play("paper");
        haptic(12);
        switchView(view === "cards" ? "editorial" : "cards");
      }}
    >
      <span className="pinchpad__page" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="pinchpad__card" style={{ ["--i" as string]: i }}>
            <i />
            <b />
          </span>
        ))}
      </span>
      <span className="t-label">{view === "cards" ? "Pinch to flatten" : "Spread to lift"}</span>
    </button>
  );
}

/* ------------------------------------------------------------ tick tasks */

/**
 * Tap a task to finish it: the ink line draws through, as in the app. Tap again to bring it back.
 * Double-tap to edit it in place (the app's double-tap-to-edit, on every card and page).
 */
export function TaskTicker({ items }: { items: string[] }) {
  const [list, setList] = useState(items);
  const [done, setDone] = useState<boolean[]>(items.map(() => false));
  const [editing, setEditing] = useState<number | null>(null);
  const pending = useRef<number>(0);
  const left = done.filter((d) => !d).length;
  useEffect(() => () => clearTimeout(pending.current), []);
  const toggle = (i: number) => {
    setDone((d) => d.map((x, j) => (j === i ? !x : x)));
    if (!done[i]) {
      play("tick");
      haptic(10);
    }
  };
  const save = (i: number, v: string) => {
    const text = v.trim();
    if (text) setList((l) => l.map((x, j) => (j === i ? text : x)));
    setEditing(null);
    play("paper");
  };
  return (
    <div className="ticker">
      <ul className="ticker__list">
        {list.map((t, i) => (
          <li key={i}>
            {editing === i ? (
              <form
                className="ticker__item ticker__item--edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  save(i, new FormData(e.currentTarget).get("task") as string);
                }}
              >
                <span className="ticker__box" aria-hidden="true" />
                <input
                  name="task"
                  defaultValue={t}
                  aria-label="Edit task"
                  autoFocus
                  onBlur={(e) => save(i, e.currentTarget.value)}
                  onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                />
              </form>
            ) : (
              <button
                type="button"
                className="ticker__item"
                aria-pressed={done[i]}
                aria-description="Double-tap to edit"
                onClick={(e) => {
                  // A second tap inside the window edits instead of ticking (detail counts taps).
                  clearTimeout(pending.current);
                  if (e.detail >= 2) {
                    setEditing(i);
                    haptic(6);
                    return;
                  }
                  if (e.detail === 0) return toggle(i); // keyboard: no double-tap wait
                  pending.current = window.setTimeout(() => toggle(i), 230);
                }}
                onKeyDown={(e) => e.key === "F2" && (e.preventDefault(), setEditing(i))}
              >
                <span className="ticker__box" aria-hidden="true" />
                <InkStrike struck={done[i]}>{t}</InkStrike>
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="t-label" aria-live="polite">
        {left === 0 ? "All done. The day is yours." : `${left} left today · tap to finish one, double-tap to edit`}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ focus dial */

const PRESETS = [15, 25, 45, 60, 90];

/** A working miniature of the Focus Dial. A session here runs in seconds instead of minutes. */
export function FocusDial() {
  const [mins, setMins] = useState(25);
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) {
      play("drop");
      haptic(30);
      const t = setTimeout(() => setLeft(null), 1600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setLeft((l) => (l === null ? null : l - 1)), 100);
    return () => clearTimeout(t);
  }, [left]);
  // Oxblood luminescence (the app's deep-focus mode): while a session runs, the rest of the act
  // dims to a quarter and the dial breathes on a slow four-second halo.
  const running = left !== null && left > 0;
  useEffect(() => {
    document.documentElement.classList.toggle("focus-lum", running);
    return () => document.documentElement.classList.remove("focus-lum");
  }, [running]);
  const total = mins * 10;
  const p = left === null ? 0 : 1 - left / total;
  const shown = left === null ? mins : Math.ceil(left / 10);
  return (
    <div className={`dial${running ? " is-running" : ""}`}>
      <div className="dial__face" style={{ ["--p" as string]: p }}>
        <span className="dial__halo" aria-hidden="true" />
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" className="dial__track" pathLength={60} />
          <circle cx="60" cy="60" r="52" className="dial__bar" pathLength={1} />
        </svg>
        <p className="dial__time t-num" aria-live="polite">
          {left !== null && left <= 0 ? "Done" : shown}
          {(left === null || left > 0) && <small> min</small>}
        </p>
      </div>
      <div className="dial__controls">
        <div className="seg seg--small" role="group" aria-label="Session length">
          {PRESETS.map((m) => (
            <button key={m} type="button" aria-pressed={mins === m} disabled={left !== null} onClick={() => (setMins(m), play("tick"))}>
              {m}
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => (left === null ? (setLeft(total), play("drop")) : setLeft(null))}>
          {left === null ? "Start focus" : "Stop"}
        </button>
        <p className="t-label">A demo: one minute here passes in a second.</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ spend slider */

/** "Safe to spend today": what's left of the month's budget, shared across the days left. */
export function SpendSlider() {
  const [budget, setBudget] = useState(25000);
  const spent = 11860;
  const day = 14;
  const days = 30;
  const safe = Math.max(0, Math.round((budget - spent) / (days - day + 1)));
  const fmt = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  return (
    <div className="spend card pad">
      <p className="t-eyebrow">Safe to spend today</p>
      <p className="spend__n t-num">{fmt(safe)}</p>
      <label className="spend__label t-label" htmlFor="budget">
        Monthly budget: <strong>{fmt(budget)}</strong>
      </label>
      <input id="budget" type="range" min={12000} max={60000} step={500} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="spend__range" />
      <p className="t-label">
        Example: {fmt(spent)} spent by day {day} of {days}.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ hold to seal */

/**
 * Press and hold to close the day. While you hold, molten oxblood wax pools under your thumb; at the
 * end the monogram signet strikes (the app's MonogrammedWaxSeal: 1.14 → 0.90 ease-in, then an
 * elastic settle to 1.0 over 680 ms, the N inked in from 40%, the thud at 44%). Cards shows a 3D
 * wax seal; Editorial a debossed ring on paper.
 */
export function HoldSeal() {
  const ed = useView() === "editorial";
  const [hold, setHold] = useState(0);
  const [sealed, setSealed] = useState(false);
  const [t, run, setT] = useTimeline(0);
  const raf = useRef(0);
  const start = () => {
    if (sealed) return;
    const t0 = performance.now();
    play("tap");
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 1100);
      setHold(p);
      if (p >= 1) {
        setSealed(true);
        let thud = false;
        void run(680, (v) => {
          if (!thud && v >= 0.44) {
            thud = true;
            play("wax");
            play("seal");
            haptic(40);
          }
        });
      } else raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  const stop = () => {
    cancelAnimationFrame(raf.current);
    if (!sealed) setHold(0);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const { inCubic: easeIn, elasticOut, outCubic, seg } = curves;
  const scale = !sealed ? 1 - hold * 0.06 : t < 0.45 ? 1.14 - easeIn(t / 0.45) * 0.24 : 0.9 + elasticOut(seg(t, 0.45, 1)) * 0.1;
  const stamp = sealed ? outCubic(seg(t, 0.4, 1)) : 0;
  return (
    <div className={`holdseal${ed ? " holdseal--ed" : ""}`}>
      <button
        type="button"
        className={`holdseal__btn${sealed ? " is-sealed" : ""}`}
        style={{ ["--h" as string]: sealed ? 1 : hold, ["--stamp" as string]: stamp, transform: `scale(${scale})` }}
        onPointerDown={start}
        onPointerUp={stop}
        onPointerLeave={stop}
        onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && start()}
        onKeyUp={stop}
        aria-label={sealed ? "Day sealed" : "Press and hold to seal the day"}
      >
        <span className="holdseal__wax" aria-hidden="true" />
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" pathLength={1} />
        </svg>
        <span className="holdseal__rim" aria-hidden="true" />
        <span className="holdseal__n" aria-hidden="true">N</span>
        <span className="holdseal__label">{sealed ? "" : "Hold"}</span>
      </button>
      <div>
        <p className="t-h3" style={{ margin: 0 }}>{sealed ? "Day 13. See you tomorrow." : "Press and hold to seal the day."}</p>
        <p className="t-label">{sealed ? "Your run grows by one." : "A run of 12 days so far"}</p>
        {sealed && (
          <button type="button" className="chip" onClick={() => (setSealed(false), setHold(0), setT(0))}>
            Again
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ memories */

const MEMORIES = ["Prefers mornings for deep work", "Budget for food is ₹6,000", "Reading 10 pages a day", "Trip to Goa in December", "Vegetarian", "Calls mom on Sundays"];

/** Memories Nodo keeps, each one erasable. In the app they live in Settings → Nodo assistant. */
export function Memories() {
  const [kept, setKept] = useState(MEMORIES);
  return (
    <div className="memories">
      <p className="t-eyebrow">What Nodo remembers</p>
      <ul>
        {kept.map((m) => (
          <li key={m} className="memories__item">
            <span>{m}</span>
            <button
              type="button"
              aria-label={`Forget: ${m}`}
              onClick={(e) => {
                const li = (e.currentTarget as HTMLElement).closest("li");
                li?.classList.add("is-forgetting");
                play("paper");
                setTimeout(() => setKept((k) => k.filter((x) => x !== m)), 420);
              }}
            >
              Forget
            </button>
          </li>
        ))}
      </ul>
      {kept.length < MEMORIES.length && (
        <button type="button" className="chip" onClick={() => setKept(MEMORIES)}>
          Restore the examples
        </button>
      )}
    </div>
  );
}
