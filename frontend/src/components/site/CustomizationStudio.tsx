"use client";

import { useState } from "react";
import { Sliders, Sparkles, Type, Volume2, BellRing, Bot, ShieldCheck } from "lucide-react";
import { haptic, play } from "@/lib/sound";
import { useView } from "@/lib/prefs";

type CategoryId = "look" | "display" | "motion" | "audio" | "alerts" | "nodo" | "privacy";

const CATEGORIES: { id: CategoryId; label: string; where: string; icon: typeof Sliders }[] = [
  { id: "look", label: "Look & feel", where: "Settings → Look & feel", icon: Sliders },
  { id: "display", label: "Fonts & layout", where: "Settings → Display & layout", icon: Type },
  { id: "motion", label: "Craft & ceremonies", where: "Settings → Look & feel", icon: Sparkles },
  { id: "audio", label: "Audio studio", where: "Settings → Sounds", icon: Volume2 },
  { id: "alerts", label: "Notifications", where: "Settings → Notifications", icon: BellRing },
  { id: "nodo", label: "Money & Nodo", where: "Settings → Money · Nodo assistant", icon: Bot },
  { id: "privacy", label: "Privacy & export", where: "Settings → Security · Backup", icon: ShieldCheck },
];

const ACCENTS = [
  { id: "oxblood", name: "Oxblood", color: "var(--c-accent)" },
  { id: "ink", name: "Ink", color: "var(--c-ink)" },
  { id: "ruby", name: "Ruby", color: "var(--c-oxblood)" },
  { id: "plum", name: "Plum", color: "var(--c-rosewood)" },
  { id: "wine", name: "Wine", color: "var(--c-noir)" },
] as const;

const SCALES = [
  { id: "smaller", label: "Smaller", factor: "0.95×", em: 0.92 },
  { id: "regular", label: "Regular", factor: "1.00×", em: 1.0 },
  { id: "larger", label: "Larger", factor: "1.18×", em: 1.12 },
  { id: "largest", label: "Largest", factor: "1.30×", em: 1.22 },
  { id: "sovereign", label: "Huge", factor: "1.42×", em: 1.32 },
] as const;

const DENSITIES = [
  { id: "compact", label: "Compact", pad: 12 },
  { id: "comfortable", label: "Comfortable", pad: 18 },
  { id: "airy", label: "Airy", pad: 26 },
] as const;

const HEADLINES = [
  { id: "classic", label: "Classic", family: "Bodoni Moda", css: "var(--font-display)" },
  { id: "modern", label: "Modern", family: "DM Sans", css: "var(--font-sans)" },
  { id: "technical", label: "Technical", family: "Space Grotesk", css: "var(--font-mono)" },
] as const;

const BUNDLED_AND_SELECTABLE_FONTS = [
  "DM Sans",
  "Inter",
  "Space Grotesk",
  "Bodoni Moda",
  "Playfair Display",
  "Courier Prime",
  "Plus Jakarta Sans",
  "Outfit",
  "Lora",
];

const CRAFT_ANIMATIONS = [
  "Ink tick",
  "Done stamp",
  "Sticky peel",
  "Calendar tear",
  "Card flight",
  "Typewriter",
  "Folder tuck",
  "Push-pin",
  "Sprout",
  "Bloom",
  "Hole punch",
  "Abacus bead",
  "Polaroid",
  "Washi tape",
  "Pressed flower",
  "Ink blot",
  "Coin jar",
  "Budget gauge",
  "Shredder",
  "Tote bag",
  "Hanger",
  "Worn tag",
  "Map pin",
  "Boarding pass",
  "Crumple",
  "Restore",
  "Postbox",
  "Padlock",
  "Safe dial",
  "Library card",
  "Flip-book",
];

export function CustomizationStudio({ compact = false }: { compact?: boolean }) {
  const ed = useView() === "editorial";
  const [cat, setCat] = useState<CategoryId>("look");
  const [accent, setAccent] = useState<(typeof ACCENTS)[number]>(ACCENTS[0]);
  const [scale, setScale] = useState<(typeof SCALES)[number]>(SCALES[1]);
  const [density, setDensity] = useState<(typeof DENSITIES)[number]>(DENSITIES[1]);
  const [headline, setHeadline] = useState<(typeof HEADLINES)[number]>(HEADLINES[0]);

  const activeSpec = CATEGORIES.find((c) => c.id === cat) ?? CATEGORIES[0]!;

  return (
    <div className={`cstudio${ed ? " cstudio--ed" : ""}`}>
      <div className="cstudio__tabs" role="tablist" aria-label="Settings customization categories">
        {CATEGORIES.map((c) => {
          const Icon = c.icon;
          const selected = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setCat(c.id);
                play("tick");
                haptic(8);
              }}
            >
              <Icon size={15} aria-hidden />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      <div className="cstudio__body">
        <div className="cstudio__details card" role="tabpanel" aria-label={activeSpec.label}>
          <p className="t-label cstudio__where">{activeSpec.where}</p>

          {cat === "look" && (
            <div className="stack">
              <div>
                <h3 className="t-h3" style={{ margin: "0 0 6px" }}>Tune the page live</h3>
                <p className="muted" style={{ margin: 0 }}>
                  Switch between Cards and Editorial anywhere, pinch cards flat with two fingers, choose 1 of 5 ink accents, 5 text scales stacked atop your phone&rsquo;s own scale, 3 spacing densities, your bottom dock order (any 4 modules), and which sections appear in the menu.
                </p>
              </div>
              <div className="cstudio__controls">
                <div>
                  <span className="t-label">Accent colour</span>
                  <div className="cstudio__swatches" role="group" aria-label="Accent colour preview">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className={`cstudio__swatch${accent.id === a.id ? " is-on" : ""}`}
                        aria-pressed={accent.id === a.id}
                        onClick={() => {
                          setAccent(a);
                          play("tick");
                          haptic(6);
                        }}
                      >
                        <span className="cstudio__dot" style={{ background: a.color }} aria-hidden />
                        <span>{a.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cstudio__row">
                  <div>
                    <span className="t-label">Text size</span>
                    <div className="cstudio__pills" role="group" aria-label="Text size preview">
                      {SCALES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`chip chip-btn${scale.id === s.id ? " is-on" : ""}`}
                          aria-pressed={scale.id === s.id}
                          onClick={() => {
                            setScale(s);
                            play("tick");
                          }}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="t-label">Spacing density</span>
                    <div className="cstudio__pills" role="group" aria-label="Spacing density preview">
                      {DENSITIES.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`chip chip-btn${density.id === d.id ? " is-on" : ""}`}
                          aria-pressed={density.id === d.id}
                          onClick={() => {
                            setDensity(d);
                            play("tick");
                          }}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <span className="t-label">Headline style</span>
                  <div className="cstudio__pills" role="group" aria-label="Headline typeface preview">
                    {HEADLINES.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className={`chip chip-btn${headline.id === h.id ? " is-on" : ""}`}
                        aria-pressed={headline.id === h.id}
                        onClick={() => {
                          setHeadline(h);
                          play("tick");
                        }}
                      >
                        {h.label} · {h.family}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {cat === "display" && (
            <div className="stack">
              <div>
                <h3 className="t-h3" style={{ margin: "0 0 6px" }}>Typography per module &amp; calm homescreen</h3>
                <p className="muted" style={{ margin: 0 }}>
                  Pick a global typeface or assign dedicated fonts separately for <strong>Notes</strong>, <strong>Tasks</strong>, <strong>Journal</strong>, and <strong>Expenses</strong>. Choose your landing screen on launch, 12h or 24h clock, Monday or Sunday week start, and 4 haptic intensities (<em>Off, Delicate, Mechanical, Firm</em>).
                </p>
              </div>
              <div className="cstudio__facts">
                <div>
                  <p className="t-label">9 fonts</p>
                  <p style={{ margin: "4px 0 0" }}>{BUNDLED_AND_SELECTABLE_FONTS.join(" · ")}</p>
                </div>
                <div>
                  <p className="t-label">Card visibility &amp; clutter</p>
                  <p style={{ margin: "4px 0 0" }}>
                    Enable <strong>Minimalist Homescreen Mode</strong> or individually hide Daily Briefing, Monthly Budget Ceiling, or Expenses Summary cards.
                  </p>
                </div>
                <div>
                  <p className="t-label">Widget Studio (8 widgets)</p>
                  <p style={{ margin: "4px 0 0" }}>
                    Customize &amp; pin Sticky memo, Daily checklist, Polaroid pin, Outfit of the day, Budget meter, Voice memo, Boarding pass, and Focus clock.
                  </p>
                </div>
              </div>
            </div>
          )}

          {cat === "motion" && (
            <div className="stack">
              <div>
                <h3 className="t-h3" style={{ margin: "0 0 6px" }}>Tactile ceremonies &amp; 31 opt-in craft animations</h3>
                <p className="muted" style={{ margin: 0 }}>
                  Choose <strong>Match view</strong>, <strong>Paper press</strong> (borderless ink-on-paper stamps), or <strong>Sculpted cards</strong> (dimensional pitch-black/ivory pods) under <em>Ceremony finish</em>. Turn on <strong>Craft animations</strong> (off by default), <strong>Daily edition masthead</strong>, <strong>Calm motion</strong>, swipe actions, and celebration controls.
                </p>
              </div>
              <div>
                <p className="t-label" style={{ marginBottom: 8 }}>31 craft animations previewable in Settings → Look &amp; feel</p>
                <div className="cstudio__chips">
                  {(compact ? CRAFT_ANIMATIONS.slice(0, 16) : CRAFT_ANIMATIONS).map((name) => (
                    <span key={name} className="chip">{name}</span>
                  ))}
                  {compact && <span className="chip">+{CRAFT_ANIMATIONS.length - 16} more</span>}
                </div>
              </div>
            </div>
          )}

          {cat === "audio" && (
            <div className="stack">
              <div>
                <h3 className="t-h3" style={{ margin: "0 0 6px" }}>Aesthetic Audio Studio &amp; custom uploads</h3>
                <p className="muted" style={{ margin: 0 }}>
                  Every sound effect and foley cue is synthesized on-device, plus 5 presets each for notification tones, alarm melodies, and endless looping focus soundtracks—or upload your own audio file for any of the three.
                </p>
              </div>
              <div className="cstudio__facts">
                <div>
                  <p className="t-label">Focus soundtracks (multi-track mixer)</p>
                  <p style={{ margin: "4px 0 0" }}>Rain · Zen drone · Forest wind · Singing bowl · Campfire · + Custom audio upload</p>
                </div>
                <div>
                  <p className="t-label">Alerts &amp; alarms</p>
                  <p style={{ margin: "4px 0 0" }}>5 notification tones · 5 harmonic alarm melodies · Preview in Settings before saving</p>
                </div>
              </div>
            </div>
          )}

          {cat === "alerts" && (
            <div className="stack">
              <div>
                <h3 className="t-h3" style={{ margin: "0 0 6px" }}>Reminders, cadence &amp; quiet hours</h3>
                <p className="muted" style={{ margin: 0 }}>
                  Schedule exact-minute due reminders, morning briefings, and evening reflections. Adjust smart check-in cadence (1h, 2h, 3h, 4h, 6h, Twice Daily, Once Daily), set Do Not Disturb quiet hours, mute everything with one kill switch, or test alerts directly in the Android shade.
                </p>
              </div>
              <div className="cstudio__facts">
                <div>
                  <p className="t-label">Live cadence &amp; travel ready</p>
                  <p style={{ margin: "4px 0 0" }}>Adapts automatically to your local timezone across trips and re-schedules after device restarts.</p>
                </div>
                <div>
                  <p className="t-label">Notification audit log</p>
                  <p style={{ margin: "4px 0 0" }}>Search and filter every dispatched notification directly inside Settings → Notifications.</p>
                </div>
              </div>
            </div>
          )}

          {cat === "nodo" && (
            <div className="stack">
              <div>
                <h3 className="t-h3" style={{ margin: "0 0 6px" }}>Your currency, budget pace &amp; Nodo&rsquo;s voice</h3>
                <p className="muted" style={{ margin: 0 }}>
                  Pick your currency (₹, $, €, £, ¥, CHF), monthly budget ceiling, and burn-pace alert threshold (75%, 80%, 90%, 100%). Switch Nodo between 4 distinct personas, turn Cloud AI on or off at any time, exclude private notes, and inspect or erase what Nodo remembers.
                </p>
              </div>
              <div className="cstudio__facts">
                <div>
                  <p className="t-label">4 Nodo personas</p>
                  <p style={{ margin: "4px 0 0" }}>Witty &amp; Sarcastic · Scholarly &amp; Poetic · Stoic &amp; Concise · Sprightly &amp; Energetic</p>
                </div>
                <div>
                  <p className="t-label">Expense &amp; note intelligence</p>
                  <p style={{ margin: "4px 0 0" }}>Save UPI payment profiles, split-bill squads, and learned merchant-to-category rules.</p>
                </div>
              </div>
            </div>
          )}

          {cat === "privacy" && (
            <div className="stack">
              <div>
                <h3 className="t-h3" style={{ margin: "0 0 6px" }}>Hardware locks, auto-wipe &amp; portable backups</h3>
                <p className="muted" style={{ margin: 0 }}>
                  Set an App Lock PIN or 4-digit Vault PIN with biometric unlock, choose auto-lock timing (Immediate to 60 min), hide content in the app switcher (<em>Privacy Shield</em>), block screenshots (<code>FLAG_SECURE</code>), enable erase after 10 wrong PINs, and save a Master Recovery Key.
                </p>
              </div>
              <div className="cstudio__facts">
                <div>
                  <p className="t-label">7-day auto snapshots &amp; exports</p>
                  <p style={{ margin: "4px 0 0" }}>Encrypted JSON backups, CSV spreadsheets, Markdown notes, .ics calendars, and printable HTML/PDF dossiers.</p>
                </div>
                <div>
                  <p className="t-label">Native Google sign-in &amp; E2EE</p>
                  <p style={{ margin: "4px 0 0" }}>In-app account picker on Android with optional zero-knowledge sync passphrase.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="cstudio__preview card" aria-label="Live look and feel preview">
          <div
            className="cstudio__phone"
            style={{
              padding: density.pad,
              fontSize: `${scale.em}rem`,
              ["--preview-accent" as string]: accent.color,
            }}
          >
            <div className="cstudio__phone-head">
              <span className="t-label" style={{ color: "var(--preview-accent)" }}>Live preview</span>
              <span className="t-label">{accent.name} · {scale.factor}</span>
            </div>
            <p
              className="cstudio__phone-title"
              style={{ fontFamily: headline.css }}
            >
              Today&rsquo;s desk
            </p>
            <div className="cstudio__phone-item" style={{ paddingBlock: Math.round(density.pad * 0.6) }}>
              <span className="cstudio__bullet" style={{ background: "var(--preview-accent)" }} aria-hidden />
              <span>Notes in launcher folders</span>
            </div>
            <div className="cstudio__phone-item" style={{ paddingBlock: Math.round(density.pad * 0.6) }}>
              <span className="cstudio__bullet" style={{ background: "var(--preview-accent)" }} aria-hidden />
              <span>{headline.family} · {density.label}</span>
            </div>
            <p className="cstudio__phone-meta muted">
              Changes in Settings → Look &amp; feel apply across the whole app immediately and sync with your account.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
