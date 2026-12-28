import type { Metadata } from "next";
import { siteUrl } from "@/lib/env";

const SITE_NAME = "NOTtEodo";
const DEFAULT_OG = "/posters/og/og-default-light.png";

/**
 * Builds complete OpenGraph + Twitter metadata so child pages never accidentally
 * drop `type`, `siteName`, `locale`, or `twitter.card` when overriding `openGraph.images`.
 */
export function pageSocial({
  title,
  description,
  path,
  image = DEFAULT_OG,
  alt,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  alt?: string;
}): Pick<Metadata, "alternates" | "openGraph" | "twitter"> {
  const url = path === "/" ? siteUrl : `${siteUrl}${path}`;
  const imgAlt = alt ?? `${title} · ${SITE_NAME}`;
  return {
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      url,
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: imgAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
