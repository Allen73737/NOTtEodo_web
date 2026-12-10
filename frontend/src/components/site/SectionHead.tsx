import type { ReactNode } from "react";
import { KineticText } from "@/motion/primitives";

/**
 * The heading for the homepage's sections after the story, set in the same system as the acts:
 * a roman numeral, a time pill and a label in the kicker, then the display title with its italic
 * words, a lede and an optional action. Keeps every section on the page reading as one book.
 */
export function SectionHead({
  id,
  n,
  time,
  label,
  title,
  italic,
  lede,
  action,
}: {
  id: string;
  n: string;
  time?: string;
  label: string;
  title: string;
  italic?: string[];
  lede?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="shead">
      <div className="shead__top">
        <p className="act__kicker shead__kicker">
          <span className="act__n">{n}</span>
          {time && <span className="act__time t-num">{time}</span>}
          <span className="act__label">{label}</span>
        </p>
        {action && <div className="shead__action">{action}</div>}
      </div>
      <h2 id={id} className="t-display shead__title">
        <KineticText text={title} italicWords={italic} />
      </h2>
      {lede && <p className="t-lede shead__lede">{lede}</p>}
      <span className="shead__rule" aria-hidden="true" />
    </header>
  );
}
