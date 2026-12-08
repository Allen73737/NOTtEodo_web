import type { Metadata } from "next";
import { Monogram } from "@/components/brand/Monogram";
import { MotionDemos } from "@/components/demos/MotionDemos";
import { PageHeader } from "@/components/site/PageHeader";

export const metadata: Metadata = {
  title: "Behind the craft",
  description: "The tactile details in NOTtEodo: 31 opt-in craft animations, paper tears, ink strikes, Breguet dials, launcher folders and customizable ceremonies.",
  alternates: { canonical: "/craft" },
};

/** Only details normal users actually see in the app are described as "in the app". */
const IN_APP = [
  ["The wax seal", "Home → Check-in: press and hold the seal and the ribbon N is pressed into the wax. Tasks has a DONE stamp to celebrate finishing the day.", "wax_melt_compression_ritual"],
  ["Breguet hands", "The Focus Dial and the Home focus card use watchmaker's hands with hollow crescents and a sweeping luminous arc.", "breguet_hands_tracker"],
  ["31 opt-in craft animations", "In Settings → Look & feel, enable Craft animations (off by default) for growing habit plants, developing Polaroids, coin jars, receipt shredders, crumpled paper and synthesized foley.", "craft_host"],
  ["Paper press or Sculpted cards", "Ceremonies adapt automatically to Cards or Editorial views—or pin Paper press (ink impressions) or Sculpted cards (pitch-black/ivory pods) in Look & feel.", "ceremonyFinish"],
  ["Launcher-style note folders", "Grouped notes render as launcher folders with four mini note previews and dedicated folder tabs you can open cleanly without dragging.", "notes_screen"],
  ["The ink strike & paper tear", "Finishing a task draws a hand-inked line through it; deleting a note tears it away like deckled paper before resting in the Bin.", "ink_strike · deckled_paper_tear"],
  ["The theme wash & touch sheen", "Switching light and dark blooms a disc of pitch-black OLED or warm ivory from your fingertip; cards catch light where you touch without tilting.", "theme_wash · touch_sheen"],
];

export default function CraftPage() {
  return (
    <>
      <PageHeader
        eyebrow="Behind the craft"
        title="A watchmaker's patience, applied to a to-do list."
        italic={["patience,"]}
        lede="Small rituals make a daily tool feel like yours. These are the ones you'll meet in the app."
      />
      <section className="wrap section" style={{ paddingTop: 0 }}>
        <ol className="craft-list">
          {IN_APP.map(([h, b, src], i) => (
            <li key={h} className="card pad">
              <span className="t-num acc">{String(i + 1).padStart(2, "0")}</span>
              <h2 className="t-h3">{h}</h2>
              <p style={{ margin: 0 }}>{b}</p>
              <p className="t-label" style={{ margin: 0 }}>{src}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="wrap section">
        <h2 className="t-h2">Try them here</h2>
        <p className="t-lede">The website runs the same motion timings as the app, ported from its Flutter source.</p>
        <div style={{ marginTop: 24 }}>
          <MotionDemos />
        </div>
      </section>
      <section className="wrap section row" style={{ gap: 32 }}>
        <Monogram size={120} draw title="The ribbon N" />
        <p className="t-lede" style={{ maxWidth: "50ch" }}>
          The ribbon N is drawn the way the app&rsquo;s loader draws it: two pens trace the loop in parallel from the centre, then the
          tails land as a final flourish.
        </p>
      </section>
      <p className="wrap t-label" style={{ paddingBottom: 60 }}>
        The website also uses decorative ideas from the app&rsquo;s design lab (ink marbling, a watch movement, letterpress type) for its own
        scenes; those are the site&rsquo;s artwork, not features of the app.
      </p>
    </>
  );
}
