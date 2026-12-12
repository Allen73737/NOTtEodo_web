import { MapPin } from "lucide-react";
import type { Module } from "@/content/site";

/**
 * Faithful HTML/CSS recreations for parts of the app that have no screenshot yet,
 * built from the Flutter source and clearly labelled as illustrations.
 */
export function Illustration({ kind }: { kind: NonNullable<Module["illustration"]> }) {
  const body: Record<string, React.ReactNode> = {
    customization: (
      <div className="illo-grid">
        {["5 accent inks", "9 module fonts", "Text scale 0.95×–1.42×", "31 craft animations", "Custom audio & loops", "4-slot dock & widgets"].map((w) => (
          <span key={w} className="illo-tile">{w}</span>
        ))}
      </div>
    ),
    widgets: (
      <div className="illo-grid">
        {["Sticky memo", "Daily checklist", "Polaroid pin", "Outfit of the day", "Budget meter", "Voice memo", "Boarding pass", "Focus clock"].map((w) => (
          <span key={w} className="illo-tile">{w}</span>
        ))}
      </div>
    ),
    vault: (
      <div className="illo-center">
        <p className="t-h3" style={{ margin: 0 }}>Vault</p>
        <div className="illo-pin" aria-hidden="true">{"• • • •"}</div>
        <p className="muted">Enter PIN or use fingerprint</p>
      </div>
    ),
    shopping: (
      <ul className="illo-list">
        {[["Fruit & veg", "Tomatoes"], ["Bakery", "Sourdough"], ["Dairy & eggs", "Curd"], ["Pantry", "Basmati rice"]].map(([aisle, item]) => (
          <li key={item}><span className="t-label">{aisle}</span>{item}</li>
        ))}
      </ul>
    ),
    wardrobe: (
      <div className="illo-grid">
        {["Linen shirt · Summer", "Wool coat · Winter", "Oxblood scarf · All", "Loafers · All"].map((w) => (
          <span key={w} className="illo-tile">{w}</span>
        ))}
      </div>
    ),
    capture: (
      <div className="illo-center">
        <p className="illo-input">call mom tomorrow 5pm</p>
        <p className="t-label">Becomes a task · tomorrow, 5:00 pm</p>
      </div>
    ),
    rewards: (
      <div className="illo-center">
        <p className="t-display" style={{ margin: 0 }}>12</p>
        <p className="t-label">day streak · Level 4 · Organiser</p>
      </div>
    ),
    notifications: (
      <ul className="illo-list">
        <li><span className="t-label">08:00</span>Today: 3 tasks, dinner at 8</li>
        <li><span className="t-label">13:30</span>&ldquo;Submit the lab report&rdquo; is due in 2 hours</li>
        <li><span className="t-label">21:30</span>Your streak is safe. Evening review?</li>
      </ul>
    ),
    places: (
      <div className="illo-places stack">
        <div className="placedemo__map">
          <svg className="placedemo__paper" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
            <path className="placedemo__park" d="M250 40c30-14 70-6 84 16s-8 40-40 42-60-6-62-26 6-26 18-32z" />
            <path className="placedemo__river" d="M-10 200c70-40 130 30 210 6s130-60 210-20" />
            <g className="placedemo__streets">
              {[40, 90, 140, 190, 240, 290, 340].map((x) => (
                <line key={x} x1={x} y1="-10" x2={x + 30} y2="270" />
              ))}
              {[30, 80, 130, 180, 230].map((y) => (
                <line key={y} x1="-10" y1={y} x2="410" y2={y - 24} />
              ))}
            </g>
            <path className="placedemo__avenue" d="M-10 150 C 120 120, 260 170, 410 110" />
          </svg>
          {[
            ["Home", 16, 70, "When I leave"],
            ["Gym", 74, 24, "When I stay 10 min"],
            ["Market", 80, 72, "When I arrive"],
          ].map(([name, x, y, when]) => (
            <span key={name as string} className={`placedemo__place${name === "Gym" ? " is-here" : ""}`} style={{ left: `${x}%`, top: `${y}%` }}>
              <span className="placedemo__fence" aria-hidden="true">
                <i />
              </span>
              <span className="placedemo__pin" aria-hidden="true">
                <MapPin size={16} strokeWidth={2.2} />
              </span>
              <span className="placedemo__name">
                {name}
                <small>{when}</small>
              </span>
            </span>
          ))}
        </div>
        <div className="placedemo__notif" style={{ animation: "none" }}>
          <p className="placedemo__app">
            <span className="placedemo__mark" aria-hidden="true">N</span>NOTtEodo · now · Gym
          </p>
          <p className="placedemo__title">Done at the gym</p>
          <p className="placedemo__body">Workout ticked off for today</p>
        </div>
      </div>
    ),
    automations: (
      <div className="illo-rule">
        <div className="illo-rule__card">
          <span className="t-label">When</span>
          <p>I add a task with &ldquo;urgent&rdquo;</p>
          <span className="t-label">Then</span>
          <p>Set it to High priority</p>
        </div>
        <ul className="illo-list">
          <li><span className="t-label">On</span>Carry over unfinished tasks</li>
          <li><span className="t-label">On</span>Tasks from notes</li>
          <li><span className="t-label">On</span>Restock reminders</li>
          <li><span className="t-label">Workout</span>Ticks itself when I stay at the gym</li>
        </ul>
      </div>
    ),
    sync: (
      <ul className="illo-list">
        <li><span className="t-label">Account &amp; sync</span>Signed in · synced 2 minutes ago</li>
        <li><span className="t-label">Encryption passphrase</span>On: encrypted before upload</li>
        <li><span className="t-label">Backup &amp; export</span>Encrypted backup · CSV · .ics</li>
      </ul>
    ),
  };
  return (
    <figure className="illo card pad">
      {body[kind]}
      <figcaption className="t-label">Illustration recreated from the app&rsquo;s design, not a screenshot.</figcaption>
    </figure>
  );
}
