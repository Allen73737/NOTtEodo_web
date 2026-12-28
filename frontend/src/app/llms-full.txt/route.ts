import app from "@/content/generated/app.json";
import guide from "@/content/generated/app_guide.json";
import { CORE_FAQS } from "@/content/faqs";
import { guides } from "@/content/guides";
import { IDENTITY } from "@/content/identity";
import { GITHUB_URL, PACKAGE_NAME, modules, personas } from "@/content/site";
import { siteUrl } from "@/lib/env";

export const revalidate = 3600;

/**
 * Full plain-text Markdown knowledge base for AI search engines and LLMs.
 * Generated directly from the site's canonical content files so it never drifts.
 */
export function GET() {
  const lines: string[] = [
    "# NOTtEodo — Full Reference for AI Assistants & Search Engines",
    "",
    `Canonical URL: ${siteUrl}`,
    `Summary index: ${siteUrl}/llms.txt`,
    `Android package: ${PACKAGE_NAME}`,
    `Current app version: ${app.versionName} (versionCode ${app.versionCode})`,
    `Developer: ${IDENTITY.developer} (${IDENTITY.address})`,
    `Contact: ${IDENTITY.supportEmail}`,
    `Source code: ${GITHUB_URL} (MIT licence)`,
    "",
    "## Overview",
    "",
    "NOTtEodo (\"Notes. Tasks. Life.\" — tagline: \"Curate your everyday.\") is a free, private, offline-first daily organiser app for Android. It replaces separate notes, to-do list, calendar/planner, habit tracker, focus timer, budget/expense tracker, wardrobe, travel, journal, moodboard, and shopping list apps with a single cohesive, encrypted app.",
    "",
    "Key differentiators:",
    "- **Offline-first & private by design:** No account is required. Everything stored locally is encrypted with AES-256-GCM using a key held by Android's Keystore (and optionally wrapped with an app PIN via PBKDF2-HMAC-SHA256, 600,000 iterations). Android cloud backups are disabled (`android:allowBackup=false`).",
    "- **Optional cloud sync & E2EE:** Signing in (email/password or Google) syncs data to Supabase (India region) with row-level security. Adding an optional end-to-end encryption passphrase encrypts items on-device before upload.",
    "- **Zero ads & zero tracking SDKs:** No advertising IDs, no analytics SDKs, no tracking cookies on the website. Release builds only send scrubbed crash diagnostics (error type, stack trace, device/OS version, random install ID — never user content).",
    "- **Two visual modes:** Cards (tactile, alive) and Editorial (quiet, magazine-style typography with no boxes), in Ivory (light) or pure OLED black (dark).",
    "- **Deep customization:** 5 accent inks, 9 fonts per module, 5 text scales (0.95x–1.42x), 3 spacing densities, custom dock slots, minimalist homescreen toggles, 31 opt-in craft animations, custom notification/alarm/focus audio uploads, and 4 haptic strengths.",
    "- **Nodo AI companion:** Works on-device by searching local items without an account; optional cloud mode adds richer synthesis and editable/deletable memories (up to 150 short facts) with four personas: Witty & Sarcastic, Scholarly & Poetic, Stoic & Concise, and Sprightly & Energetic.",
    "- **Places & Automations:** Optional on-device geofencing for arrive, leave, or dwell (10 min) reminders, spoken alerts, and auto check-offs—even with the app closed. Place search uses OpenStreetMap (Photon & Overpass) sending only the query text and a ~1 km rounded area; Google Maps links are parsed on-device. Android's `USE_EXACT_ALARM` and `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` permissions are not used.",
    "- **Free & open source:** Free to use today with no subscription or paywall. Source code published under the MIT licence (the NOTtEodo name, wordmark, and ribbon N monogram remain reserved).",
    "",
    "## Features & Modules",
    "",
  ];

  for (const m of modules) {
    lines.push(
      `### ${m.name} (${siteUrl}/features/${m.slug})`,
      `*${m.line}*`,
      "",
      m.summary,
      "",
      ...m.benefits.map((b) => `- ${b}`),
      "",
    );
  }

  lines.push("## Who It Is For", "");
  for (const p of personas) {
    lines.push(`### NOTtEodo for ${p.name} (${siteUrl}/for/${p.slug})`, `*${p.line}* — ${p.lede}`, "");
  }

  lines.push("## Frequently Asked Questions", "");
  for (const f of CORE_FAQS) {
    lines.push(`### ${f.q}`, f.a, "");
  }

  lines.push("## Step-by-Step Guides", "");
  for (const g of guides) {
    lines.push(
      `### ${g.title} (${siteUrl}/guides/${g.slug})`,
      g.lede,
      "",
      ...g.steps.map((s, i) => `${i + 1}. **${s.name}:** ${s.text}`),
      "",
    );
  }

  lines.push("## App Guide (In-App Help Knowledge Base)", "");
  for (const s of guide.sections) {
    lines.push(`### ${s.title} (${siteUrl}/help/${s.id})`, s.body, "");
  }

  lines.push(
    "## Links",
    "",
    `- Download & APK verification: ${siteUrl}/download`,
    `- Browser simulator: ${siteUrl}/try`,
    `- Privacy policy: ${siteUrl}/privacy`,
    `- Data safety: ${siteUrl}/data-safety`,
    `- Security details: ${siteUrl}/security`,
    `- Account deletion: ${siteUrl}/delete-account`,
    `- Terms of use: ${siteUrl}/terms`,
    `- Changelog: ${siteUrl}/changelog`,
    `- RSS feed: ${siteUrl}/changelog/rss.xml`,
    `- GitHub: ${GITHUB_URL}`,
    "",
  );

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
