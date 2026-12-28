import type { MetadataRoute } from "next";
import { LEGAL_META, type LegalDoc } from "@/components/legal/LegalPage";
import guide from "@/content/generated/app_guide.json";
import { guides } from "@/content/guides";
import { modules, personas } from "@/content/site";
import { siteUrl } from "@/lib/env";
import { getConfig, getLatestRelease } from "@/lib/platform";

export const revalidate = 3600;

const LEGAL_DATE = new Date("2026-12-22");
const SITE_UPDATE = new Date("2026-12-28");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [config, release] = await Promise.all([getConfig(), getLatestRelease()]);
  const releaseDate = release?.published_at ? new Date(release.published_at) : SITE_UPDATE;

  const paths = [
    "", "/features", "/customize", "/try", "/why", "/design", "/craft", "/security", "/nodo", "/gallery", "/download", "/changelog",
    "/help", "/faq", "/guides", "/status", "/support", "/press", "/brand",
    "/privacy", "/terms", "/delete-account", "/data-safety", "/child-safety", "/cookies", "/accessibility", "/licenses",
    ...modules.map((m) => `/features/${m.slug}`),
    ...personas.map((p) => `/for/${p.slug}`),
    ...guide.sections.map((s) => `/help/${s.id}`),
    ...guides.map((g) => `/guides/${g.slug}`),
    ...(config.flags.roadmap === false ? [] : ["/roadmap"]),
  ];

  return paths.map((p) => {
    const slug = p.slice(1) as LegalDoc;
    const isLegal = slug in LEGAL_META;
    const lastModified =
      p === "/download" || p === "/changelog" || p === ""
        ? releaseDate
        : isLegal
          ? new Date(LEGAL_META[slug].effective)
          : p.startsWith("/features") || p === "/faq" || p === "/nodo"
            ? LEGAL_DATE
            : SITE_UPDATE;

    const priority =
      p === ""
        ? 1.0
        : p === "/download" || p === "/features" || p === "/nodo" || p === "/try"
          ? 0.9
          : p.startsWith("/features/") || p === "/faq" || p === "/guides" || p.startsWith("/guides/")
            ? 0.8
            : p.startsWith("/for/") || p === "/help" || p === "/security" || p === "/customize" || p === "/why"
              ? 0.7
              : 0.5;

    return {
      url: `${siteUrl}${p}`,
      lastModified,
      changeFrequency: p === "" || p === "/download" || p === "/changelog" ? "weekly" : isLegal ? "yearly" : "monthly",
      priority,
    };
  });
}
