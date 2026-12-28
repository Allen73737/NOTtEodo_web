import type { Metadata } from "next";
import Link from "next/link";
import { CustomizationStudio } from "@/components/site/CustomizationStudio";
import { DownloadCta } from "@/components/site/DownloadCta";
import { Breadcrumbs, WebPageJsonLd } from "@/components/site/JsonLd";
import { PageHeader } from "@/components/site/PageHeader";
import { getConfig, getLatestRelease } from "@/lib/platform";
import { pageSocial } from "@/lib/seo";
import { Reveal } from "@/motion/primitives";

const TITLE = "Customization & Settings";
const DESCRIPTION =
  "Make NOTtEodo yours: two views, 5 accent inks, 9 typefaces per module, 31 opt-in craft animations, your own sounds, dock and home screen, and privacy locks.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...pageSocial({ title: TITLE, description: DESCRIPTION, path: "/customize" }),
};

const HIGHLIGHTS = [
  ["Look & feel", "Switch Cards ↔ Editorial anywhere, tune 5 accent inks, 5 text scales (0.95× to 1.42×), 4 headline faces (Bodoni, Playfair, DM Sans, Space Grotesk), 3 densities, and any 4 modules in the dock."],
  ["Module typography", "Choose from 9 bundled and selectable fonts globally or override them separately for Notes, Tasks, Journal, and Expenses."],
  ["Craft & ceremonies", "Toggle 31 opt-in craft animations and choose between Paper press impressions or Sculpted cards, with Calm motion support and on-device synthesized sound."],
  ["Audio & alerts", "Pick 5 notification tones, 5 alarm melodies, and 5 endless focus loops—or upload custom audio. Set check-in cadence (1h–24h) and Quiet Hours."],
  ["Home & widgets", "Enable Minimalist Homescreen Mode, hide briefing or budget cards, and customize 8 Android & iOS home-screen widgets in the Widget Studio."],
  ["Assistant & security", "Select 4 Nodo personalities, manage saved AI memories, lock the app & Vault with biometrics, block screenshots, and schedule 7-day auto backups."],
];

export default async function CustomizePage() {
  const [cfg, release] = await Promise.all([getConfig(), getLatestRelease()]);

  return (
    <>
      <Breadcrumbs items={[{ name: "Customization", path: "/customize" }]} />
      <WebPageJsonLd name="Customization & Settings" description={DESCRIPTION} path="/customize" />
      <PageHeader
        eyebrow="Settings · Look & feel"
        title="Shaped around your day."
        italic={["your", "day."]}
        lede="Every surface in NOTtEodo adapts to how you read, focus, listen, and work—every preference applies immediately and follows your account."
        word="Yours"
      >
        <DownloadCta release={release} playLive={cfg.play_live} playUrl={cfg.urls.play} meta={false} />
      </PageHeader>

      <section className="wrap section" style={{ paddingTop: 0 }} aria-labelledby="studio-title">
        <h2 id="studio-title" className="t-h2" style={{ marginBottom: 16 }}>
          Explore every setting
        </h2>
        <CustomizationStudio />
      </section>

      <section className="wrap section" aria-labelledby="pillars-title">
        <h2 id="pillars-title" className="t-h2">
          Built to bend, <span className="it">never shout</span>
        </h2>
        <Reveal className="grid-auto" style={{ marginTop: 24 }}>
          {HIGHLIGHTS.map(([title, body], i) => (
            <div key={title} className="card pad stack">
              <span className="t-num acc">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="t-h3" style={{ margin: 0 }}>{title}</h3>
              <p className="muted" style={{ margin: 0 }}>{body}</p>
            </div>
          ))}
        </Reveal>
        <p style={{ marginTop: 32 }}>
          <Link href="/features/customization">Read the Look &amp; feel feature brief</Link> · <Link href="/design">Design language</Link> · <Link href="/craft">Behind the craft</Link>
        </p>
      </section>
    </>
  );
}
