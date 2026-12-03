"use client";

import { useEffect, useState } from "react";
import { haptic, play } from "@/lib/sound";
import { useView } from "@/lib/prefs";

/**
 * The Daily Edition (the app's DailyEditionMasthead): the day as a publication. Issue number counts
 * days since 1 Jan 2025, the volume counts years since 2024 in roman numerals, and the edition
 * follows the visitor's own clock, Dawn to Nocturne. Tap to unfold the day's line.
 * Editorial: a kicker and an italic date over a razor rule. Cards: a small archival card.
 */
function edition(hour: number) {
  if (hour >= 4 && hour < 8) return "Dawn edition";
  if (hour >= 8 && hour < 12) return "Morning edition";
  if (hour >= 12 && hour < 17) return "Afternoon edition";
  if (hour >= 17 && hour < 21) return "Twilight edition";
  return "Nocturne edition";
}

function roman(n: number) {
  const map: [number, string][] = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of map) while (n >= v) (out += s), (n -= v);
  return out || "I";
}

type Issue = { no: number; vol: string; edition: string; date: string };

function issueFor(now: Date): Issue {
  const day = Math.floor((now.getTime() - new Date(2025, 0, 1).getTime()) / 86_400_000) + 1;
  return {
    no: Math.max(1, day),
    vol: roman(Math.max(1, Math.min(10, now.getFullYear() - 2024))),
    edition: edition(now.getHours()),
    date: now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  };
}

export function DailyEdition() {
  const view = useView();
  const [issue, setIssue] = useState<Issue | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const tick = () => setIssue(issueFor(new Date()));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <button
      type="button"
      className={`edition edition--${view}${issue ? " is-ready" : ""}`}
      aria-expanded={open}
      aria-label={issue ? `Daily Edition: issue ${issue.no}, ${issue.edition}` : "Daily Edition"}
      onClick={() => {
        setOpen((o) => !o);
        play("paper");
        haptic(6);
      }}
    >
      <span className="edition__kicker">
        <span className="edition__issue">
          {view === "editorial" && <span className="edition__brand">NOTtEodo · </span>}Issue no. <span className="t-num">{issue?.no ?? "—"}</span> · Vol. {issue?.vol ?? "II"}
        </span>
        <span className="edition__cadence">
          <i aria-hidden="true" />
          {issue?.edition ?? "Today’s edition"}
        </span>
      </span>
      <span className="edition__date">
        {issue?.date ?? " "}
        <svg className="edition__chev" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </span>
      <span className="edition__fold">
        <span>4 intentions awaiting focus · a 12-day run in rhythm. The app writes this line from your own day.</span>
      </span>
    </button>
  );
}
