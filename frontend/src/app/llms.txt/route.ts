import app from "@/content/generated/app.json";
import guide from "@/content/generated/app_guide.json";
import { guides } from "@/content/guides";
import { IDENTITY } from "@/content/identity";
import { GITHUB_URL, PACKAGE_NAME, modules, personas } from "@/content/site";
import { siteUrl } from "@/lib/env";

export const revalidate = 3600;

/**
 * Standard /llms.txt summary (llmstxt.org) so AI search engines, assistants, and coding agents
 * get an accurate, concise map of NOTtEodo straight from the site's source of truth.
 */
export function GET() {
  const lines = [
    "# NOTtEodo",
    "",
    "> NOTtEodo (Notes. Tasks. Life.) is a free, private, offline-first daily organiser app for Android (`" +
      PACKAGE_NAME +
      "`, v" +
      app.versionName +
      "). It combines notes, tasks, planner, habits, focus timer, expenses, wardrobe, travel, journal, moodboards, shopping lists, place reminders, automations, widgets, and the Nodo AI companion in one app encrypted on-device with AES-256-GCM (Android Keystore) and zero ads or analytics SDKs. Made in " +
      IDENTITY.country +
      ".",
    "",
    `For complete product, FAQ, guide, privacy, and help documentation in one file, see [llms-full.txt](${siteUrl}/llms-full.txt).`,
    "",
    "## Key Facts",
    "",
    `- **Platform:** Android (package \`${PACKAGE_NAME}\`)`,
    `- **Current version:** ${app.versionName} (code ${app.versionCode})`,
    "- **Price:** Free to use today (no ads, no trackers, no analytics SDKs)",
    "- **Privacy & encryption:** Offline-first, AES-256-GCM on-device via Android Keystore; optional account sync (India region) with optional client-side E2EE passphrase",
    "- **Design:** Two views — Cards (tactile) and Editorial (calm magazine layout); Ivory (light) and pure OLED black (dark)",
    "- **AI companion:** Nodo (runs on-device without an account or with cloud AI off; optional cloud AI with transparent, deletable memories)",
    "- **Location & Places:** On-device geofencing with explicit disclosure; optional place search via OpenStreetMap (query + ~1 km rounded area only) and Google Maps link parsing",
    `- **Developer:** ${IDENTITY.developer} (${IDENTITY.address})`,
    `- **Source code:** ${GITHUB_URL} (MIT licence)`,
    "",
    "## Core Pages",
    "",
    `- [Home](${siteUrl}/): Overview and interactive story of NOTtEodo`,
    `- [All Features](${siteUrl}/features): Complete list of modules and capabilities`,
    `- [Download](${siteUrl}/download): Signed Android APK download, SHA-256 verification, and Google Play status`,
    `- [Try it in the Browser](${siteUrl}/try): Interactive web simulator (nothing leaves the browser)`,
    `- [Nodo Assistant](${siteUrl}/nodo): On-device vs cloud AI, memory controls, and four personas`,
    `- [Customization & Settings](${siteUrl}/customize): Views, accents, fonts, text scale, dock, sounds, and craft animations`,
    `- [Why NOTtEodo](${siteUrl}/why): Philosophy and comparison against juggling separate apps`,
    `- [Security](${siteUrl}/security): Technical encryption, Keystore, E2EE, RLS, and vulnerability reporting`,
    `- [FAQ](${siteUrl}/faq): Direct answers to common questions`,
    `- [Help Centre](${siteUrl}/help): Full user guide (${guide.sections.length} sections, shared with Nodo in-app)`,
    `- [Guides](${siteUrl}/guides): Step-by-step tutorials`,
    `- [Changelog](${siteUrl}/changelog): Release notes ([RSS](${siteUrl}/changelog/rss.xml))`,
    `- [Press Kit](${siteUrl}/press): Logos, palette, fact sheet, and screenshots`,
    `- [Support](${siteUrl}/support): Contact and feedback`,
    "",
    "## Features",
    "",
    ...modules.map((m) => `- [${m.name}](${siteUrl}/features/${m.slug}): ${m.line} ${m.summary}`),
    "",
    "## Use Cases",
    "",
    ...personas.map((p) => `- [NOTtEodo for ${p.name}](${siteUrl}/for/${p.slug}): ${p.lede}`),
    "",
    "## Guides",
    "",
    ...guides.map((g) => `- [${g.title}](${siteUrl}/guides/${g.slug}): ${g.lede}`),
    "",
    "## Trust & Legal",
    "",
    `- [Privacy Policy](${siteUrl}/privacy): Complete data handling, providers, permissions, and rights`,
    `- [Data Safety](${siteUrl}/data-safety): Mirror of Google Play Data safety declarations`,
    `- [Delete Account](${siteUrl}/delete-account): How to permanently delete cloud and local data`,
    `- [Terms of Use](${siteUrl}/terms)`,
    `- [Child Safety](${siteUrl}/child-safety)`,
    `- [Cookies](${siteUrl}/cookies)`,
    `- [Accessibility](${siteUrl}/accessibility)`,
    `- [Licences](${siteUrl}/licenses)`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
