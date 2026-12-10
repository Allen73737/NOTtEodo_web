"use client";

import { BellRing, Bot, Lock, Moon, Shuffle, ShieldCheck, Sliders, Sparkles, Type, Volume2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useView } from "@/lib/prefs";
import { haptic, play, type Cue } from "@/lib/sound";
import { isReduced, useInView } from "@/motion/primitives";

/**
 * The Settings studio: every part of the app's Settings you can tune, with a live phone beside it
 * that answers each change the way the app does. Accent inks wash across it, headlines re-set
 * letter by letter, density and text size spring, the dock reshuffles, Cards fold into Editorial,
 * craft animations play on it, alerts drop in from the top, Nodo answers in its persona, and the
 * privacy locks close over it.
 */

type CategoryId = "look" | "display" | "motion" | "audio" | "alerts" | "nodo" | "privacy";

const CATEGORIES: { id: CategoryId; label: string; where: string; icon: typeof Sliders }[] = [
  { id: "look", label: "Look & feel", where: "Settings → Look & feel", icon: Sliders },
  { id: "display", label: "Fonts & layout", where: "Settings → Display & layout", icon: Type },
  { id: "motion", label: "Craft animations", where: "Settings → Look & feel → Craft", icon: Sparkles },
  { id: "audio", label: "Audio studio", where: "Settings → Sounds", icon: Volume2 },
  { id: "alerts", label: "Notifications", where: "Settings → Notifications", icon: BellRing },
  { id: "nodo", label: "Money & Nodo", where: "Settings → Money · Nodo assistant", icon: Bot },
  { id: "privacy", label: "Privacy & locks", where: "Settings → Security · Backup", icon: ShieldCheck },
];

/** The app's five accent inks (UiPrefs.accents), drawn from the token set. */
const ACCENTS = [
  { id: "oxblood", name: "Oxblood", color: "var(--c-accent)" },
  { id: "ink", name: "Ink", color: "var(--c-ink)" },
  { id: "ruby", name: "Ruby", color: "var(--c-oxblood)" },
  { id: "plum", name: "Plum", color: "color-mix(in oklab, var(--c-rosewood) 55%, var(--c-noir))" },
  { id: "wine", name: "Wine", color: "var(--c-noir)" },
] as const;

const SCALES = [
  { id: "smaller", label: "Smaller", factor: "0.95×", em: 0.92 },
  { id: "regular", label: "Regular", factor: "1.00×", em: 1.0 },
  { id: "larger", label: "Larger", factor: "1.18×", em: 1.1 },
  { id: "largest", label: "Largest", factor: "1.30×", em: 1.18 },
  { id: "sovereign", label: "Huge", factor: "1.42×", em: 1.26 },
] as const;

const DENSITIES = [
  { id: "compact", label: "Compact", pad: 8 },
  { id: "comfortable", label: "Comfortable", pad: 13 },
  { id: "airy", label: "Airy", pad: 19 },
] as const;

/** UiPrefs.headlines: four headline faces. */
const HEADLINES = [
  { id: "classic", label: "Classic", family: "Bodoni Moda", css: "var(--font-display)" },
  { id: "literary", label: "Literary", family: "Playfair Display", css: "'Playfair Display', var(--font-display)" },
  { id: "modern", label: "Modern", family: "DM Sans", css: "var(--font-sans)" },
  { id: "technical", label: "Technical", family: "Space Grotesk", css: "var(--font-mono)" },
] as const;

/** The nine fonts, each with the closest face this site carries for its specimen. */
const FONTS: [string, string][] = [
  ["DM Sans", "var(--font-sans)"],
  ["Inter", "Inter, var(--font-sans)"],
  ["Space Grotesk", "var(--font-mono)"],
  ["Bodoni Moda", "var(--font-display)"],
  ["Playfair Display", "'Playfair Display', var(--font-display)"],
  ["Courier Prime", "'Courier Prime', 'Courier New', monospace"],
  ["Plus Jakarta Sans", "'Plus Jakarta Sans', var(--font-sans)"],
  ["Outfit", "Outfit, var(--font-sans)"],
  ["Lora", "Lora, Georgia, serif"],
];
const FONT_MODULES = ["Notes", "Tasks", "Journal", "Expenses"] as const;
type FontModule = (typeof FONT_MODULES)[number];

/** Each craft animation, as the app names it, with the kind of motion its preview plays. */
type CraftKind = "tick" | "stamp" | "peel" | "fly" | "type" | "bloom";
const CRAFTS: [string, CraftKind, string][] = [
  ["Ink tick", "tick", "Call the bank"],
  ["Done stamp", "stamp", "DONE"],
  ["Sticky peel", "peel", "Buy oat milk"],
  ["Calendar tear", "peel", "15"],
  ["Card flight", "fly", "Tomorrow"],
  ["Typewriter", "type", "Morning pages"],
  ["Folder tuck", "fly", "Ideas"],
  ["Push-pin", "stamp", "PINNED"],
  ["Sprout", "bloom", "Read 20 pages"],
  ["Bloom", "bloom", "Read 20 pages"],
  ["Hole punch", "tick", "Drink water"],
  ["Abacus bead", "tick", "5 of 8"],
  ["Polaroid", "peel", "Kyoto, spring"],
  ["Washi tape", "peel", "Studio corner"],
  ["Pressed flower", "bloom", "Grateful"],
  ["Ink blot", "bloom", "Calm"],
  ["Coin jar", "fly", "New camera"],
  ["Budget gauge", "type", "108% of budget"],
  ["Shredder", "peel", "Old draft"],
  ["Tote bag", "fly", "3 items"],
  ["Hanger", "peel", "Linen suit"],
  ["Worn tag", "stamp", "WORN ×4"],
  ["Map pin", "stamp", "LISBON"],
  ["Boarding pass", "stamp", "LIS · GATE 12"],
  ["Crumple", "peel", "Discarded"],
  ["Restore", "tick", "Restored"],
  ["Postbox", "fly", "Sent"],
  ["Padlock", "stamp", "LOCKED"],
  ["Safe dial", "type", "Vault open"],
  ["Library card", "stamp", "ALLEN"],
  ["Flip-book", "type", "Flip-book"],
];
const CRAFT_CUE: Record<CraftKind, Cue> = { tick: "tick", stamp: "stamp", peel: "paper", fly: "tap", type: "tick", bloom: "bloom" };

const SOUNDTRACKS = ["Rain", "Zen drone", "Forest wind", "Singing bowl", "Campfire"] as const;
const CADENCES = ["1h", "2h", "3h", "4h", "6h", "Twice daily", "Once daily"] as const;

const PERSONAS = [
  { id: "witty", name: "Witty & Sarcastic", line: "Three tasks and a nap pencilled in. Bold strategy. Bank call first?" },
  { id: "poetic", name: "Scholarly & Poetic", line: "Your morning holds three small promises, like stones across a stream." },
  { id: "stoic", name: "Stoic & Concise", line: "Three tasks. Begin with the bank." },
  { id: "sprightly", name: "Sprightly & Energetic", line: "Three tasks and the sun's up! Bank call first, let's go!" },
] as const;

const CURRENCIES: [string, string, string][] = [
  ["₹", "1,240", "18,600"],
  ["$", "14.80", "222"],
  ["€", "13.60", "204"],
  ["£", "11.70", "176"],
  ["¥", "2,210", "33,150"],
  ["CHF", "13.10", "197"],
];

const DOCK = ["Notes", "Tasks", "Money", "Journal", "Habits", "Travel"] as const;

export function CustomizationStudio({ compact = false }: { compact?: boolean }) {
  const siteView = useView();
  const [rootRef, seen] = useInView<HTMLDivElement>({ threshold: 0.15 });
  const [cat, setCat] = useState<CategoryId>("look");
  const [dir, setDir] = useState(1);

  // Look & feel
  const [accent, setAccent] = useState<(typeof ACCENTS)[number]>(ACCENTS[0]);
  const [scale, setScale] = useState<(typeof SCALES)[number]>(SCALES[1]);
  const [density, setDensity] = useState<(typeof DENSITIES)[number]>(DENSITIES[1]);
  const [headline, setHeadline] = useState<(typeof HEADLINES)[number]>(HEADLINES[0]);
  const [view, setView] = useState<"cards" | "editorial">(siteView === "editorial" ? "editorial" : "cards");
  const [dock, setDock] = useState<string[]>(["Notes", "Tasks", "Money", "Journal"]);
  const [wash, setWash] = useState(0);
  const [done, setDone] = useState(false);
  // Fonts & layout
  const [fontFor, setFontFor] = useState<FontModule>("Notes");
  const [fonts, setFonts] = useState<Record<FontModule, number>>({ Notes: 3, Tasks: 0, Journal: 8, Expenses: 2 });
  const [minimal, setMinimal] = useState(false);
  // Craft
  const [craft, setCraft] = useState(0);
  const [craftRun, setCraftRun] = useState(0);
  const autoplay = useRef(true);
  // Audio
  const [mix, setMix] = useState<string[]>(["Rain", "Campfire"]);
  // Alerts
  const [cadence, setCadence] = useState<string>("3h");
  const [quiet, setQuiet] = useState(false);
  const [alerts, setAlerts] = useState<{ id: number; title: string; body: string }[]>([]);
  // Money & Nodo
  const [persona, setPersona] = useState(0);
  const [currency, setCurrency] = useState(0);
  // Privacy
  const [shield, setShield] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState(0);

  useEffect(() => setView(siteView === "editorial" ? "editorial" : "cards"), [siteView]);

  const tick = useCallback((cue: Cue = "tick", ms = 6) => {
    play(cue);
    haptic(ms);
  }, []);

  /* ---------- tabs: an ink indicator slides to the chosen tab ---------- */
  const tabsRef = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<CSSProperties>({ opacity: 0 });
  const placeIndicator = useCallback(() => {
    const wrap = tabsRef.current;
    const btn = wrap?.querySelector<HTMLButtonElement>(`[data-cat="${cat}"]`);
    if (!wrap || !btn) return;
    setInd({
      opacity: 1,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
      transform: `translate3d(${btn.offsetLeft}px, ${btn.offsetTop}px, 0)`,
    });
  }, [cat]);
  useLayoutEffect(placeIndicator, [placeIndicator]);
  useEffect(() => {
    const wrap = tabsRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(placeIndicator);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [placeIndicator]);

  const choose = (id: CategoryId) => {
    if (id === cat) return;
    const from = CATEGORIES.findIndex((c) => c.id === cat);
    const to = CATEGORIES.findIndex((c) => c.id === id);
    setDir(to > from ? 1 : -1);
    setCat(id);
    tick("tick", 8);
    // On phones the tabs are one scrolling row: bring the chosen one to the middle.
    const wrap = tabsRef.current;
    const btn = wrap?.querySelector<HTMLButtonElement>(`[data-cat="${id}"]`);
    if (wrap && btn && wrap.scrollWidth > wrap.clientWidth) {
      wrap.scrollTo({ left: btn.offsetLeft - (wrap.clientWidth - btn.offsetWidth) / 2, behavior: isReduced() ? "auto" : "smooth" });
    }
  };

  /* ---------- dock: FLIP reorder ---------- */
  const dockRef = useRef<HTMLDivElement>(null);
  const dockRects = useRef(new Map<string, DOMRect>());
  const shuffleDock = () => {
    dockRef.current?.querySelectorAll<HTMLElement>("[data-dock]").forEach((el) => dockRects.current.set(el.dataset.dock!, el.getBoundingClientRect()));
    setDock((d) => {
      const pool = DOCK.filter((x) => !d.includes(x));
      const next = [...d.slice(1), d[0]!];
      // Swap one module in from the pool now and then, the way the dock editor offers any four.
      if (pool.length && Math.random() < 0.5) next[Math.floor(Math.random() * 4)] = pool[Math.floor(Math.random() * pool.length)]!;
      return next;
    });
    tick("tap");
  };
  useLayoutEffect(() => {
    const wrap = dockRef.current;
    if (!wrap || dockRects.current.size === 0 || isReduced()) return;
    wrap.querySelectorAll<HTMLElement>("[data-dock]").forEach((el) => {
      const before = dockRects.current.get(el.dataset.dock!);
      const now = el.getBoundingClientRect();
      if (!before) {
        el.animate([{ transform: "scale(0.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, easing: "cubic-bezier(0.34,1.36,0.64,1)" });
        return;
      }
      const dx = before.left - now.left;
      if (Math.abs(dx) < 1) return;
      el.animate([{ transform: `translate3d(${dx}px, -6px, 0)` }, { transform: "translate3d(0,0,0)" }], { duration: 520, easing: "cubic-bezier(0.16,1,0.3,1)" });
    });
    dockRects.current.clear();
  }, [dock]);

  /* ---------- craft: autoplay through the list until someone picks one ---------- */
  useEffect(() => {
    if (cat !== "motion" || !seen || isReduced()) return;
    const id = setInterval(() => {
      if (!autoplay.current) return;
      setCraft((c) => (c + 1) % CRAFTS.length);
      setCraftRun((r) => r + 1);
    }, 2600);
    return () => clearInterval(id);
  }, [cat, seen]);
  const runCraft = (i: number) => {
    autoplay.current = false;
    setCraft(i);
    setCraftRun((r) => r + 1);
    tick(CRAFT_CUE[CRAFTS[i]![1]], 10);
  };

  /* ---------- alerts: test notifications drop in and leave ---------- */
  const alertId = useRef(0);
  const testAlert = () => {
    const id = ++alertId.current;
    const pool = [
      { title: "Due in 15 min", body: "Call the bank about the card" },
      { title: "Morning briefing", body: "3 tasks · 1 event · ₹1,240 left today" },
      { title: "Evening reflection", body: "Close the day with a check-in" },
    ];
    setAlerts((a) => [...a.slice(-1), { id, ...pool[id % pool.length]! }]);
    tick("tap", 12);
    setTimeout(() => setAlerts((a) => a.filter((x) => x.id !== id)), 3200);
  };

  /* ---------- privacy: PIN dots fill, then the lock opens ---------- */
  useEffect(() => {
    if (!locked) return;
    setPin(0);
    if (isReduced()) return;
    const timers = [1, 2, 3, 4].map((n) => setTimeout(() => setPin(n), 380 + n * 260));
    timers.push(setTimeout(() => setLocked(false), 380 + 5 * 260 + 360));
    return () => timers.forEach(clearTimeout);
  }, [locked]);

  /* ---------- the phone leans toward the pointer ---------- */
  const phoneRef = useRef<HTMLDivElement>(null);
  const onTilt = (e: ReactPointerEvent<HTMLElement>) => {
    const el = phoneRef.current;
    if (!el || e.pointerType !== "mouse" || isReduced()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  const offTilt = () => {
    const el = phoneRef.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  const spec = CATEGORIES.find((c) => c.id === cat) ?? CATEGORIES[0]!;
  const cur = CURRENCIES[currency]!;
  const [craftName, craftKind, craftLabel] = CRAFTS[craft]!;
  const fontCss = (m: FontModule) => FONTS[fonts[m]]![1];

  return (
    <div ref={rootRef} className={`cstudio${seen ? " is-in" : ""}${compact ? " cstudio--compact" : ""}`}>
      <div ref={tabsRef} className="cstudio__tabs" role="tablist" aria-label="Settings categories">
        <span className="cstudio__ind" style={ind} aria-hidden="true" />
        {CATEGORIES.map((c, i) => {
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              data-cat={c.id}
              id={`cs-tab-${c.id}`}
              aria-selected={cat === c.id}
              aria-controls="cs-panel"
              style={{ ["--i" as string]: i }}
              onClick={() => choose(c.id)}
            >
              <Icon size={15} aria-hidden />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      <div className="cstudio__body">
        <div className="cstudio__details card" role="tabpanel" id="cs-panel" aria-labelledby={`cs-tab-${cat}`}>
          <div key={cat} className="cstudio__panel" data-dir={dir}>
            <p className="t-label cstudio__where" style={{ ["--i" as string]: 0 }}>
              <span className="cstudio__crumb">{spec.where}</span>
            </p>

            {cat === "look" && (
              <>
                <Lead i={1} title="Tune the page, live">
                  Two views anywhere, five accent inks, five text sizes on top of your phone&rsquo;s own, three densities, four headline faces and any four modules in the dock. Try them on the phone.
                </Lead>
                <Group i={2} label="Accent ink">
                  <div className="cstudio__swatches">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className={`cstudio__swatch${accent.id === a.id ? " is-on" : ""}`}
                        aria-pressed={accent.id === a.id}
                        style={{ ["--sw" as string]: a.color }}
                        onClick={() => {
                          if (a.id === accent.id) return;
                          setAccent(a);
                          setWash((w) => w + 1);
                          tick("drop");
                        }}
                      >
                        <span className="cstudio__dot" aria-hidden />
                        <span>{a.name}</span>
                      </button>
                    ))}
                  </div>
                </Group>
                <Group i={3} label="View">
                  <Segmented
                    options={[
                      ["cards", "Cards"],
                      ["editorial", "Editorial"],
                    ]}
                    value={view}
                    onChange={(v) => {
                      setView(v as "cards" | "editorial");
                      tick("paper");
                    }}
                  />
                </Group>
                <div className="cstudio__row" style={{ ["--i" as string]: 4 }}>
                  <Group label="Text size">
                    <Pills items={SCALES.map((s) => [s.id, s.label])} value={scale.id} onChange={(id) => (setScale(SCALES.find((s) => s.id === id)!), tick())} />
                  </Group>
                  <Group label="Spacing">
                    <Pills items={DENSITIES.map((d) => [d.id, d.label])} value={density.id} onChange={(id) => (setDensity(DENSITIES.find((d) => d.id === id)!), tick())} />
                  </Group>
                </div>
                <Group i={5} label="Headlines">
                  <Pills
                    items={HEADLINES.map((h) => [h.id, h.label])}
                    value={headline.id}
                    onChange={(id) => (setHeadline(HEADLINES.find((h) => h.id === id)!), tick())}
                    fontOf={(id) => HEADLINES.find((h) => h.id === id)!.css}
                  />
                </Group>
                <Group i={6} label="Dock">
                  <button type="button" className="btn btn-ghost cstudio__act" onClick={shuffleDock}>
                    <Shuffle size={15} aria-hidden /> Rearrange the dock
                  </button>
                </Group>
              </>
            )}

            {cat === "display" && (
              <>
                <Lead i={1} title="A typeface for every module">
                  One font for the whole app, or a different one for Notes, Tasks, Journal and Expenses. Choose the landing screen, a 12 or 24 hour clock, the first day of the week and how firmly it taps back.
                </Lead>
                <Group i={2} label="Module">
                  <Segmented options={FONT_MODULES.map((m) => [m, m])} value={fontFor} onChange={(m) => (setFontFor(m as FontModule), tick())} />
                </Group>
                <Group i={3} label={`9 fonts · for ${fontFor}`}>
                  <div className="cstudio__fonts">
                    {FONTS.map(([name, css], i) => (
                      <button
                        key={name}
                        type="button"
                        className={`cstudio__font${fonts[fontFor] === i ? " is-on" : ""}`}
                        aria-pressed={fonts[fontFor] === i}
                        style={{ ["--j" as string]: i }}
                        onClick={() => {
                          setFonts((f) => ({ ...f, [fontFor]: i }));
                          tick();
                        }}
                      >
                        <span className="cstudio__aa" style={{ fontFamily: css }} aria-hidden>
                          Aa
                        </span>
                        <span>{name}</span>
                      </button>
                    ))}
                  </div>
                </Group>
                <Group i={4} label="Home screen">
                  <Toggle on={minimal} onChange={(v) => (setMinimal(v), tick("paper"))} label="Minimalist home: hide the briefing and budget cards" />
                </Group>
                <p className="cstudio__note muted" style={{ ["--i" as string]: 5 }}>
                  Plus a Widget Studio with 8 home-screen widgets: sticky memo, checklist, polaroid pin, outfit of the day, budget meter, voice memo, boarding pass and focus clock.
                </p>
              </>
            )}

            {cat === "motion" && (
              <>
                <Lead i={1} title="31 craft animations, off until you want them">
                  Small, tactile moments for everyday actions, each with its own synthesized foley. Choose a ceremony finish (Match view, Paper press or Sculpted cards) and Calm motion if you prefer less. Tap one to see it on the phone.
                </Lead>
                <div className="cstudio__crafts" style={{ ["--i" as string]: 2 }} role="group" aria-label="Craft animations">
                  {CRAFTS.slice(0, compact ? 18 : CRAFTS.length).map(([name, kind], i) => (
                    <button
                      key={name}
                      type="button"
                      className={`cstudio__craft cstudio__craft--${kind}${craft === i ? " is-on" : ""}`}
                      aria-pressed={craft === i}
                      style={{ ["--j" as string]: i }}
                      onClick={() => runCraft(i)}
                    >
                      <CraftGlyph kind={kind} />
                      <span>{name}</span>
                    </button>
                  ))}
                  {compact && (
                    <a className="cstudio__craft cstudio__craft--more" href="/customize#studio-title" style={{ ["--j" as string]: 18 }}>
                      +{CRAFTS.length - 18} more
                    </a>
                  )}
                </div>
              </>
            )}

            {cat === "audio" && (
              <>
                <Lead i={1} title="An audio studio on the phone">
                  Every sound is synthesized on the device. Five notification tones, five alarm melodies and five endless focus soundtracks you can layer, or upload your own file for any of them.
                </Lead>
                <Group i={2} label="Focus mixer · layer as many as you like">
                  <div className="cstudio__mixer">
                    {SOUNDTRACKS.map((s, i) => {
                      const on = mix.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          className={`cstudio__track${on ? " is-on" : ""}`}
                          aria-pressed={on}
                          style={{ ["--j" as string]: i }}
                          onClick={() => {
                            setMix((m) => (on ? m.filter((x) => x !== s) : [...m, s]));
                            tick();
                          }}
                        >
                          <span className="cstudio__eq" aria-hidden>
                            {[0, 1, 2, 3].map((b) => (
                              <i key={b} style={{ ["--b" as string]: b }} />
                            ))}
                          </span>
                          <span>{s}</span>
                        </button>
                      );
                    })}
                    <span className="cstudio__track cstudio__track--upload" style={{ ["--j" as string]: 5 }}>
                      + Your own file
                    </span>
                  </div>
                </Group>
                <Facts
                  i={3}
                  items={[
                    ["Alerts & alarms", "5 notification tones · 5 alarm melodies · preview before saving"],
                    ["Haptics", "Off, Delicate, Mechanical or Firm"],
                  ]}
                />
              </>
            )}

            {cat === "alerts" && (
              <>
                <Lead i={1} title="Reminders at the minute, quiet when you are">
                  Exact due reminders, a morning briefing and an evening reflection. Set how often it checks in, set quiet hours, mute everything with one switch, or send a test to the notification shade.
                </Lead>
                <Group i={2} label="Check-in cadence">
                  <Pills items={CADENCES.map((c) => [c, c])} value={cadence} onChange={(c) => (setCadence(c), tick())} />
                </Group>
                <Group i={3} label="Try it">
                  <div className="cstudio__acts">
                    <button type="button" className="btn btn-ghost cstudio__act" onClick={testAlert} disabled={quiet}>
                      <BellRing size={15} aria-hidden /> Send a test alert
                    </button>
                    <Toggle on={quiet} onChange={(v) => (setQuiet(v), tick("paper"))} label="Quiet hours" />
                  </div>
                </Group>
                <Facts
                  i={4}
                  items={[
                    ["Travel ready", "Follows your time zone across trips and reschedules after a restart."],
                    ["Audit log", "Search every notification it has sent, in Settings → Notifications."],
                  ]}
                />
              </>
            )}

            {cat === "nodo" && (
              <>
                <Lead i={1} title="Your currency, your pace, Nodo's voice">
                  Pick a currency, a monthly ceiling and when to warn you about pace (75 to 100%). Give Nodo one of four personas, turn Cloud AI on or off, keep private notes out of it, and see or erase what it remembers.
                </Lead>
                <Group i={2} label="Currency">
                  <Pills items={CURRENCIES.map(([s], i) => [String(i), s])} value={String(currency)} onChange={(i) => (setCurrency(Number(i)), tick("coin"))} />
                </Group>
                <Group i={3} label="Nodo persona">
                  <div className="cstudio__personas">
                    {PERSONAS.map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`cstudio__persona${persona === i ? " is-on" : ""}`}
                        aria-pressed={persona === i}
                        onClick={() => (setPersona(i), tick())}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </Group>
                <Facts i={4} items={[["Money that learns", "Saved UPI profiles, split-bill squads and merchant-to-category rules it learns as you go."]]} />
              </>
            )}

            {cat === "privacy" && (
              <>
                <Lead i={1} title="Locks, shields and a way out">
                  An App Lock PIN and a Vault PIN with biometrics, auto-lock from immediately to an hour, a shield over the app switcher, screenshots blocked, erase after 10 wrong PINs, and a recovery key.
                </Lead>
                <Group i={2} label="Try it">
                  <div className="cstudio__acts">
                    <Toggle on={shield} onChange={(v) => (setShield(v), tick("paper"))} label="Privacy Shield" />
                    <button type="button" className="btn btn-ghost cstudio__act" onClick={() => (setLocked(true), tick("seal", 14))} disabled={locked}>
                      <Lock size={15} aria-hidden /> Lock the app
                    </button>
                  </div>
                </Group>
                <Facts
                  i={3}
                  items={[
                    ["Backups & exports", "7-day encrypted snapshots, CSV, Markdown, .ics and printable dossiers."],
                    ["Sign-in & sync", "Native Google account picker, with an optional zero-knowledge passphrase."],
                  ]}
                />
              </>
            )}
          </div>
        </div>

        {/* ---------------------------------------------------------------- the live phone */}
        <aside className="cstudio__stage" aria-label="Live preview" onPointerMove={onTilt} onPointerLeave={offTilt}>
          <div
            ref={phoneRef}
            className={`cstudio__phone is-${view}${shield ? " is-shielded" : ""}${quiet && cat === "alerts" ? " is-quiet" : ""}${minimal && cat === "display" ? " is-minimal" : ""}`}
            style={{
              ["--pa" as string]: accent.color,
              ["--pad" as string]: `${density.pad}px`,
              ["--fs" as string]: scale.em,
            }}
          >
            <span key={`w${wash}`} className={`cstudio__wash${wash ? " is-go" : ""}`} aria-hidden="true" />
            <div className="cstudio__status" aria-hidden="true">
              <span className="t-num">9:41</span>
              <i className="cstudio__punch" />
              <span className="cstudio__sig">{quiet && cat === "alerts" ? <Moon size={11} /> : "●●●"}</span>
            </div>

            <div className="cstudio__screen">
              <div className="cstudio__mast">
                <p className="cstudio__date">Thursday · 10 December</p>
                <p key={headline.id} className="cstudio__title" style={{ fontFamily: headline.css }}>
                  <span className="sr-only">Today&rsquo;s desk</span>
                  {"Today's desk".split("").map((ch, i) => (
                    <span key={i} style={{ ["--l" as string]: i }} aria-hidden="true">
                      {ch === " " ? " " : ch}
                    </span>
                  ))}
                </p>
              </div>

              <div className="cstudio__brief">
                <span className="t-label">Briefing</span>
                <p>
                  3 tasks · 1 event · <b className="t-num">{cur[0]}{cur[1]}</b> safe to spend
                </p>
              </div>

              <button type="button" className={`cstudio__item${done ? " is-done" : ""}`} onClick={() => (setDone((d) => !d), tick("tick", 10))} style={{ fontFamily: fontCss("Tasks") }}>
                <span className="cstudio__check" aria-hidden="true">
                  <svg viewBox="0 0 16 16">
                    <path d="M3.5 8.4 6.6 11.2 12.6 4.8" />
                  </svg>
                </span>
                <span className="cstudio__label">Call the bank about the card</span>
                <i className="cstudio__strike" aria-hidden="true" />
              </button>
              <div className="cstudio__item" style={{ fontFamily: fontCss("Notes") }}>
                <span className="cstudio__bullet" aria-hidden="true" />
                <span>Moodboard ideas · Kyoto</span>
              </div>
              <div className="cstudio__item" style={{ fontFamily: fontCss("Journal") }}>
                <span className="cstudio__bullet" aria-hidden="true" />
                <span>Morning pages · Grateful</span>
              </div>
              <div className="cstudio__item cstudio__item--money" style={{ fontFamily: fontCss("Expenses") }}>
                <span className="cstudio__bullet" aria-hidden="true" />
                <span>Groceries</span>
                <b key={cur[0]} className="t-num cstudio__amt">
                  {cur[0]}
                  {cur[1]}
                </b>
              </div>

              {cat === "nodo" && (
                <div key={persona} className="cstudio__nodo">
                  <span className="t-label">Nodo · {PERSONAS[persona]!.name}</span>
                  <p>
                    <Typed text={PERSONAS[persona]!.line} />
                  </p>
                </div>
              )}
            </div>

            <div ref={dockRef} className="cstudio__dock" role="group" aria-label="Dock">
              {dock.map((d) => (
                <span key={d} data-dock={d} className="cstudio__dockitem">
                  <i aria-hidden="true">{d[0]}</i>
                  {d}
                </span>
              ))}
            </div>

            {/* overlays */}
            {cat === "motion" && (
              <div key={craftRun} className={`cstudio__craftstage is-${craftKind}`} aria-live="polite">
                <CraftScene kind={craftKind} label={craftLabel} />
                <span className="cstudio__craftname t-label">{craftName}</span>
              </div>
            )}
            <div className="cstudio__alerts" aria-live="polite">
              {alerts.map((a) => (
                <div key={a.id} className="cstudio__alert">
                  <b>NOTtEodo · now</b>
                  <span className="cstudio__alert-title">{a.title}</span>
                  <span>{a.body}</span>
                </div>
              ))}
            </div>
            {cat === "audio" && (
              <div className="cstudio__player">
                <span className="t-label">Focus · {mix.length ? mix.join(" + ") : "silence"}</span>
                <span className={`cstudio__wave${mix.length ? " is-on" : ""}`} aria-hidden="true">
                  {Array.from({ length: 24 }, (_, i) => (
                    <i key={i} style={{ ["--b" as string]: i }} />
                  ))}
                </span>
              </div>
            )}
            {locked && (
              <div className="cstudio__lock" role="status" aria-label="App locked">
                <Lock size={22} aria-hidden />
                <span className="t-label">Enter PIN</span>
                <span className="cstudio__pins" aria-hidden="true">
                  {[1, 2, 3, 4].map((n) => (
                    <i key={n} className={pin >= n ? "is-on" : ""} />
                  ))}
                </span>
              </div>
            )}
            <span className="cstudio__glare" aria-hidden="true" />
          </div>
          <p className="cstudio__caption t-label" aria-live="polite">
            {accent.name} · {scale.factor} · {density.label} · {headline.family}
          </p>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ parts */

function Lead({ i, title, children }: { i: number; title: string; children: React.ReactNode }) {
  return (
    <div style={{ ["--i" as string]: i }}>
      <h3 className="t-h3 cstudio__h">{title}</h3>
      <p className="muted cstudio__p">{children}</p>
    </div>
  );
}

function Group({ i, label, children }: { i?: number; label: string; children: React.ReactNode }) {
  return (
    <div className="cstudio__group" style={i === undefined ? undefined : { ["--i" as string]: i }}>
      <span className="t-label">{label}</span>
      {children}
    </div>
  );
}

function Pills({ items, value, onChange, fontOf }: { items: [string, string][]; value: string; onChange: (id: string) => void; fontOf?: (id: string) => string }) {
  return (
    <div className="cstudio__pills">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={`chip chip-btn${value === id ? " is-on" : ""}`}
          aria-pressed={value === id}
          style={fontOf ? { fontFamily: fontOf(id) } : undefined}
          onClick={() => value !== id && onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Segmented({ options, value, onChange }: { options: [string, string][]; value: string; onChange: (v: string) => void }) {
  const idx = Math.max(0, options.findIndex(([v]) => v === value));
  return (
    <div className="cstudio__seg" style={{ ["--n" as string]: options.length, ["--k" as string]: idx }} role="group">
      <span className="cstudio__seg-thumb" aria-hidden="true" />
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => value !== v && onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`cstudio__toggle${on ? " is-on" : ""}`} onClick={() => onChange(!on)}>
      <span className="cstudio__knob" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function Facts({ i, items }: { i: number; items: [string, string][] }) {
  return (
    <div className="cstudio__facts" style={{ ["--i" as string]: i }}>
      {items.map(([h, b]) => (
        <div key={h}>
          <p className="t-label">{h}</p>
          <p className="cstudio__fact">{b}</p>
        </div>
      ))}
    </div>
  );
}

/** Nodo's reply, typed out a few characters at a time. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (isReduced()) return setN(text.length);
    setN(0);
    const id = setInterval(() => setN((k) => (k >= text.length ? (clearInterval(id), k) : k + 2)), 28);
    return () => clearInterval(id);
  }, [text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, n)}
        {n < text.length && <i className="cstudio__caret" />}
      </span>
    </>
  );
}

function CraftGlyph({ kind }: { kind: CraftKind }) {
  return (
    <svg className="cstudio__glyph" viewBox="0 0 20 20" aria-hidden="true">
      {kind === "tick" && <path d="M4 10.5 8 14 16 5.5" />}
      {kind === "stamp" && (
        <>
          <circle cx="10" cy="10" r="6.5" />
          <circle cx="10" cy="10" r="3.5" />
        </>
      )}
      {kind === "peel" && <path d="M4 4h12v8l-4 4H4z M12 16v-4h4" />}
      {kind === "fly" && <path d="M3 13c4-1 7-4 9-8l1 5 4 1c-4 2-9 3-14 2z" />}
      {kind === "type" && <path d="M4 6h12 M10 6v9 M7 15h6" />}
      {kind === "bloom" && (
        <>
          <circle cx="10" cy="10" r="2" />
          <path d="M10 3v4 M10 13v4 M3 10h4 M13 10h4" />
        </>
      )}
    </svg>
  );
}

/** What plays on the phone for each kind of craft animation. */
function CraftScene({ kind, label }: { kind: CraftKind; label: string }) {
  switch (kind) {
    case "tick":
      return (
        <div className="cs-tick">
          <svg viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="24" />
            <path d="M18 31 26.5 39 43 21" />
          </svg>
          <span>{label}</span>
        </div>
      );
    case "stamp":
      return (
        <div className="cs-stamp">
          <span>{label}</span>
        </div>
      );
    case "peel":
      return (
        <div className="cs-peel">
          <span>{label}</span>
        </div>
      );
    case "fly":
      return (
        <div className="cs-fly">
          <span>{label}</span>
        </div>
      );
    case "type":
      return (
        <div className="cs-type" style={{ ["--chars" as string]: label.length }}>
          <span>{label}</span>
        </div>
      );
    case "bloom":
      return (
        <div className="cs-bloom">
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} style={{ ["--p" as string]: i }} />
          ))}
          <b />
          <span>{label}</span>
        </div>
      );
  }
}
