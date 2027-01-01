import app from "@/content/generated/app.json";
import { IDENTITY } from "@/content/identity";
import { GITHUB_URL, PACKAGE_NAME, modules } from "@/content/site";
import type { Release } from "@/lib/db/types";
import { siteUrl } from "@/lib/env";

function LdScript({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/**
 * Connected Schema.org Knowledge Graph for the homepage: SoftwareApplication, Organization,
 * Founder/Person, and WebSite linked by `@id` (no fabricated ratings or reviews).
 */
export function JsonLd({ release }: { release: Release | null }) {
  const appId = `${siteUrl}/#app`;
  const orgId = `${siteUrl}/#organization`;
  const personId = `${siteUrl}/#author`;
  const siteId = `${siteUrl}/#website`;

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: "NOTtEodo",
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
        founder: { "@id": personId },
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: IDENTITY.supportEmail,
          url: `${siteUrl}/support`,
          availableLanguage: ["en"],
        },
        sameAs: [GITHUB_URL],
      },
      {
        "@type": "Person",
        "@id": personId,
        name: IDENTITY.developer,
        url: siteUrl,
        homeLocation: {
          "@type": "Country",
          name: IDENTITY.country,
        },
      },
      {
        "@type": "WebSite",
        "@id": siteId,
        name: "NOTtEodo",
        alternateName: ["NOTtEodo: Notes. Tasks. Life.", "Notteodo", new URL(siteUrl).host],
        url: siteUrl,
        inLanguage: "en-IN",
        description:
          "Official website of NOTtEodo, a free, private, offline-first daily organiser app for Android with notes, tasks, planner, habits, expenses, travel, journal, place reminders, automations and Nodo AI.",
        publisher: { "@id": orgId },
        about: { "@id": appId },
      },
      {
        "@type": "SoftwareApplication",
        "@id": appId,
        name: "NOTtEodo",
        alternateName: ["NOTtEodo: Notes, Tasks, Life", "Notteodo"],
        identifier: PACKAGE_NAME,
        operatingSystem: "Android",
        applicationCategory: "ProductivityApplication",
        applicationSubCategory: "Notes, Tasks, Planner, Habits, Expense Tracker, Journal, Place Reminders",
        description:
          "A free, private, offline-first daily organiser for Android: notes, tasks, planner, habits, focus dial, expenses, wardrobe, travel, journal, moodboards, shopping lists, place reminders, automations and Nodo AI.",
        isAccessibleForFree: true,
        inLanguage: "en-IN",
        softwareVersion: release?.version_name ?? app.versionName,
        downloadUrl: `${siteUrl}/download`,
        installUrl: `${siteUrl}/download`,
        url: siteUrl,
        image: `${siteUrl}/icon-512.png`,
        screenshot: `${siteUrl}/posters/og/og-default-light.png`,
        featureList: modules.map((m) => `${m.name}: ${m.line}`),
        keywords: "offline-first organiser, Android notes app, task manager, habit tracker, budget tracker, journal, Nodo AI, place reminders, privacy",
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR", availability: "https://schema.org/InStock" },
        author: { "@id": personId },
        publisher: { "@id": orgId },
        sameAs: [GITHUB_URL],
        ...(release?.min_sdk ? { softwareRequirements: `Android API ${release.min_sdk}+` } : {}),
        ...(release?.file_size_bytes ? { fileSize: `${(release.file_size_bytes / (1024 * 1024)).toFixed(1)} MB` } : {}),
      },
    ],
  };

  return <LdScript data={data} />;
}

/** Breadcrumbs for nested pages. */
export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      ...items.map((it, i) => ({ "@type": "ListItem", position: i + 2, name: it.name, item: `${siteUrl}${it.path}` })),
    ],
  };
  return <LdScript data={data} />;
}

/** Structured ItemList for directory pages (/features, /guides). */
export function CollectionJsonLd({
  name,
  description,
  path,
  items,
}: {
  name: string;
  description: string;
  path: string;
  items: { name: string; path: string; description?: string }[];
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: `${siteUrl}${path}`,
    isPartOf: { "@id": `${siteUrl}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((it, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: it.name,
        url: `${siteUrl}${it.path}`,
        ...(it.description ? { description: it.description } : {}),
      })),
    },
  };
  return <LdScript data={data} />;
}

/** Lightweight WebPage node linking inner pages back to the main WebSite and SoftwareApplication. */
export function WebPageJsonLd({ name, description, path }: { name: string; description: string; path: string }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    description,
    url: `${siteUrl}${path}`,
    inLanguage: "en-IN",
    isPartOf: { "@id": `${siteUrl}/#website` },
    about: { "@id": `${siteUrl}/#app` },
  };
  return <LdScript data={data} />;
}
