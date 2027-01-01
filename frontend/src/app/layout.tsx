import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { IDENTITY } from "@/content/identity";
import { colors } from "@/content/generated/tokens";
import { siteUrl, env } from "@/lib/env";
import { bodoni, dmSans, grotesk } from "@/lib/fonts";
import { FormMemory } from "@/components/site/FormMemory";
import { themeScript } from "@/lib/theme-script";
import "@/styles/globals.css";
import "@/styles/brand.css";
import "@/styles/chrome.css";
import "@/styles/motion.css";
import "@/styles/sections.css";
import "@/styles/film.css";
import "@/styles/rituals.css";
import "@/styles/simulator.css";
import "@/styles/pages.css";
import "@/styles/studio.css";
import "@/styles/editorial.css";
import "@/styles/folio.css";
import "@/styles/places.css";
import "@/styles/mobile.css";

const DEFAULT_DESCRIPTION =
  "A private, offline-first daily organiser for Android: notes, tasks, planner, habits, expenses, travel, journal, place reminders and Nodo AI in one calm app. Free, no ads, no trackers.";

const verification: Metadata["verification"] = {
  ...(env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : {}),
  ...(env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { other: { "msvalidate.01": env.NEXT_PUBLIC_BING_SITE_VERIFICATION } } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "NOTtEodo: Notes. Tasks. Life.", template: "%s · NOTtEodo" },
  description: DEFAULT_DESCRIPTION,
  applicationName: "NOTtEodo",
  category: "productivity",
  keywords: [
    "NOTtEodo",
    "offline-first organiser",
    "Android notes app",
    "privacy-first task manager",
    "habit tracker Android",
    "expense tracker India",
    "daily planner app",
    "encrypted journal app",
    "place reminders geofencing",
    "all-in-one productivity app",
    "no ads productivity app",
    "Nodo AI assistant",
  ],
  authors: [{ name: IDENTITY.developer, url: siteUrl }],
  creator: IDENTITY.developer,
  publisher: "NOTtEodo",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    types: {
      "application/rss+xml": "/changelog/rss.xml",
      "text/plain": "/llms.txt",
    },
  },
  ...(Object.keys(verification).length ? { verification } : {}),
  // The default share card. No title, description or url here: every page inherits this object, so they would
  // label each inner page as the homepage. Next fills them from the page itself, and the Twitter image from openGraph.
  openGraph: {
    type: "website",
    siteName: "NOTtEodo",
    locale: "en_IN",
    images: [{ url: "/posters/og/og-default-light.png", width: 1200, height: 630, alt: "NOTtEodo: Notes. Tasks. Life." }],
  },
  twitter: {
    card: "summary_large_image",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      // Google Search does not read SVG icons, so it gets the PNG.
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-light.svg", type: "image/svg+xml", media: "(prefers-color-scheme: light)" },
      { url: "/icon-dark.svg", type: "image/svg+xml", media: "(prefers-color-scheme: dark)" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors.light.canvas },
    { media: "(prefers-color-scheme: dark)", color: colors.dark.canvas },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-IN"
      dir="ltr"
      className={`no-js ${bodoni.variable} ${dmSans.variable} ${grotesk.variable}`}
      data-view="cards"
      suppressHydrationWarning
    >
      <head>
        <meta name="theme-color" content={colors.light.canvas} />
      </head>
      <body className="grain">
        {/* The theme script opens <body> rather than sitting in <head>: it still runs before anything
            paints, and <head> is left with only tags React hoists and never has to find again. Hosts
            add their own nodes to <head> (Netlify puts a comment and a line break after the charset),
            and a stray node there stops React matching a head script, so it would throw the server
            page away, render it again and wipe the theme and `js` marks off <html>. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
        <Toaster position="bottom-center" toastOptions={{ className: "toast" }} />
        <FormMemory />
      </body>
    </html>
  );
}
