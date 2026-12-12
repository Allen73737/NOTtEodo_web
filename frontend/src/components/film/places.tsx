"use client";

import { Check, MapPin, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { haptic, play } from "@/lib/sound";
import { isReduced, useInView } from "@/motion/primitives";

/**
 * Place reminders, as the app does them (Settings → Places & automations). Each saved place has
 * a rule with a real trigger: arrive, leave, or stay ten minutes (so driving past never counts).
 * Tap a place and you travel there; the rule fires the way the phone would, with a notification,
 * the line it reads aloud and, where the rule says so, the habit or task ticked off for you.
 */

type Trigger = "arrive" | "leave" | "stay";
type Place = {
  id: string;
  name: string;
  /** Position on the map, in % of its width and height. */
  x: number;
  y: number;
  trigger: Trigger;
  title: string;
  body: string;
  speech: string;
  /** Ticked off by being there. */
  auto?: string;
  /** Offers "Mark done". */
  task?: boolean;
};

const PLACES: Place[] = [
  { id: "home", name: "Home", x: 16, y: 70, trigger: "leave", title: "Leaving home", body: "Take the gym bag", speech: "You are leaving home. Remember the gym bag.", task: true },
  { id: "gym", name: "Gym", x: 74, y: 24, trigger: "stay", title: "Done at the gym", body: "Workout ticked off for today", speech: "You're at the gym. Your workout is ticked off for today. Nice work!", auto: "Workout" },
  { id: "market", name: "Market", x: 80, y: 72, trigger: "arrive", title: "Near the market", body: "Pick up: tomatoes, sourdough, curd", speech: "You are near the market. Remember to pick up tomatoes, sourdough and curd." },
  { id: "church", name: "Church", x: 30, y: 22, trigger: "stay", title: "Done at church", body: "Evening prayer ticked off", speech: "Evening prayer is ticked off for today.", auto: "Evening prayer" },
  { id: "office", name: "Office", x: 50, y: 50, trigger: "arrive", title: "At the office", body: "Submit the lab report", speech: "You're at the office. Submit the lab report.", task: true },
];

const WHEN: Record<Trigger, string> = { arrive: "When I arrive", leave: "When I leave", stay: "When I stay 10 min" };
const TRAVEL_MS = 1300;
const DWELL_MS = 1100;

type Fired = { key: number; place: Place; done: boolean };

export function PlacesDemo() {
  const [ref, seen] = useInView<HTMLDivElement>({ threshold: 0.3 });
  const [at, setAt] = useState("home");
  const [dwell, setDwell] = useState<string | null>(null);
  const [fired, setFired] = useState<Fired | null>(null);
  const [moving, setMoving] = useState(false);
  const auto = useRef(true);
  const timers = useRef<number[]>([]);
  const key = useRef(0);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const fire = useCallback((p: Place) => {
    setFired({ key: ++key.current, place: p, done: Boolean(p.auto) });
    play(p.auto ? "stamp" : "tick");
    haptic(12);
  }, []);

  const go = useCallback(
    (id: string, byHand: boolean) => {
      if (byHand) auto.current = false;
      if (id === at || moving) return;
      clear();
      const from = PLACES.find((p) => p.id === at)!;
      const to = PLACES.find((p) => p.id === id)!;
      const reduced = isReduced();
      setDwell(null);
      setMoving(true);
      // Leaving: the rule on the place you leave fires as you go.
      if (from.trigger === "leave") fire(from);
      else setFired(null);
      setAt(id);
      const travel = reduced ? 0 : TRAVEL_MS;
      timers.current.push(
        window.setTimeout(() => {
          setMoving(false);
          if (to.trigger === "arrive") fire(to);
          if (to.trigger === "stay") {
            setDwell(to.id);
            timers.current.push(window.setTimeout(() => (setDwell(null), fire(to)), reduced ? 0 : DWELL_MS));
          }
        }, travel),
      );
    },
    [at, moving, fire],
  );

  // On its own, it runs a little day: home, the office, the gym, the market, church, home.
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });
  useEffect(() => {
    if (!seen || isReduced()) return;
    const order = ["office", "gym", "market", "church", "home"];
    let i = 0;
    const id = window.setInterval(() => {
      if (!auto.current) return window.clearInterval(id);
      goRef.current(order[i++ % order.length]!, false);
    }, 4200);
    return () => window.clearInterval(id);
  }, [seen]);

  const here = PLACES.find((p) => p.id === at)!;

  return (
    <div ref={ref} className="placedemo">
      <div className="placedemo__map" role="group" aria-label="A map with five saved places. Choose one to go there.">
        <svg className="placedemo__paper" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
          <path className="placedemo__park" d="M250 40c30-14 70-6 84 16s-8 40-40 42-60-6-62-26 6-26 18-32z" />
          <path className="placedemo__river" d="M-10 200c70-40 130 30 210 6s130-60 210-20" />
          <g className="placedemo__streets">
            {[40, 90, 140, 190, 240, 290, 340].map((x) => (
              <line key={`v${x}`} x1={x} y1="-10" x2={x + 30} y2="270" />
            ))}
            {[30, 80, 130, 180, 230].map((y) => (
              <line key={`h${y}`} x1="-10" y1={y} x2="410" y2={y - 24} />
            ))}
          </g>
          <path className="placedemo__avenue" d="M-10 150 C 120 120, 260 170, 410 110" />
        </svg>

        {PLACES.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`placedemo__place${p.id === at ? " is-here" : ""}${dwell === p.id ? " is-dwell" : ""}${fired?.place.id === p.id ? " is-fired" : ""}`}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            aria-pressed={p.id === at}
            onClick={() => go(p.id, true)}
          >
            <span className="placedemo__fence" aria-hidden="true">
              <i />
              <i />
            </span>
            <span className="placedemo__pin" aria-hidden="true">
              <MapPin size={18} strokeWidth={2.2} />
            </span>
            <span className="placedemo__name">
              {p.name}
              <small>{WHEN[p.trigger]}</small>
            </span>
          </button>
        ))}

        <span className={`placedemo__you${moving ? " is-moving" : ""}`} style={{ left: `${here.x}%`, top: `${here.y}%` }} aria-hidden="true">
          <i />
        </span>
      </div>

      <div className="placedemo__shade" aria-live="polite">
        {fired ? (
          <div key={fired.key} className="placedemo__notif">
            <p className="placedemo__app">
              <span className="placedemo__mark" aria-hidden="true">N</span>
              NOTtEodo · now · {fired.place.name}
            </p>
            <p className="placedemo__title">
              {fired.done && (
                <span className="placedemo__tick" aria-hidden="true">
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
              {fired.place.title}
            </p>
            <p className="placedemo__body">{fired.place.body}</p>
            {fired.place.task && !fired.done && (
              <button
                type="button"
                className="placedemo__action"
                onClick={() => {
                  auto.current = false;
                  setFired((f) => (f ? { ...f, done: true } : f));
                  play("tick");
                  haptic(10);
                }}
              >
                Mark done
              </button>
            )}
            <p className="placedemo__voice">
              <Volume2 size={14} aria-hidden="true" />
              <span className="placedemo__wave" aria-hidden="true">
                {Array.from({ length: 9 }, (_, i) => (
                  <i key={i} style={{ ["--b" as string]: i }} />
                ))}
              </span>
              <q>{fired.place.speech}</q>
            </p>
          </div>
        ) : (
          <p className="placedemo__idle">{moving ? "On the way…" : `At ${here.name}. ${WHEN[here.trigger]}: ${here.body.toLowerCase()}.`}</p>
        )}
      </div>
      <p className="t-label placedemo__note">Works with the app closed · your location never leaves the phone</p>
    </div>
  );
}

const RULES = [
  ["Carry over unfinished tasks", "Yesterday's leftovers move to today, at the same time."],
  ["Tasks from notes", "“- [ ] call the bank Friday” in a note becomes a task, with the date."],
  ["Plan my free time", "Undated tasks go into free half-hours between your events each morning."],
  ["Restock reminders", "What you buy often comes back to the list when you usually run out."],
] as const;

/** Automations, switching themselves on one by one, then a rule of your own. */
export function AutomationRules() {
  const [ref, seen] = useInView<HTMLDivElement>({ threshold: 0.4 });
  return (
    <div ref={ref} className={`autorules${seen ? " is-in" : ""}`}>
      <p className="t-label autorules__head">Automations · and some of it does itself</p>
      <ul>
        {RULES.map(([h, b], i) => (
          <li key={h} style={{ ["--i" as string]: i }}>
            <span className="autorules__switch" aria-hidden="true" />
            <span>
              <b>{h}</b>
              <small>{b}</small>
            </span>
          </li>
        ))}
      </ul>
      <p className="autorules__own" style={{ ["--i" as string]: RULES.length }}>
        <span className="t-label">Your own rule</span>
        <span>
          <em>When</em> I add a task with &ldquo;urgent&rdquo; <em>then</em> set it to High priority.
        </span>
      </p>
    </div>
  );
}
