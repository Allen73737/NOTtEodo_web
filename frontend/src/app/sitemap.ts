import type { MetadataRoute } from "next";
import guide from "@/content/generated/app_guide.json";
import { guides } from "@/content/guides";
import { modules, personas } from "@/content/site";
import { siteUrl } from "@/lib/env";
import { getConfig } from "@/lib/platform";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  // The roadmap is listed whenever it is shown (the footer's rule: on unless the flag is off).
  const config = await getConfig();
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
  return paths.map((p) => ({
    url: `${siteUrl}${p}`,
    lastModified: now,
    changeFrequency: p === "" || p === "/download" || p === "/changelog" ? "weekly" : "monthly",
    priority: p === "" ? 1 : p.startsWith("/features") || p === "/download" ? 0.8 : 0.5,
  }));
}
