import { z } from "zod";
import { IDENTITY } from "@/content/identity";

/** Public config, safe for the browser. Every value has a sane default so the site builds offline. */
const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().optional().or(z.literal("").transform(() => undefined)),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional().or(z.literal("").transform(() => undefined)),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  /** Google web client ID (the one the app uses). Set it to sign in with Google on this site. */
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: z.string().optional().or(z.literal("").transform(() => undefined)),
  NEXT_PUBLIC_PLAY_STORE_URL: z
    .url()
    .default("https://play.google.com/store/apps/details?id=com.notteodo.notteodo"),
  /** Optional Search Console / Bing Webmaster verification tokens. */
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: z.string().optional().or(z.literal("").transform(() => undefined)),
  NEXT_PUBLIC_BING_SITE_VERIFICATION: z.string().optional().or(z.literal("").transform(() => undefined)),
});

export const env = publicSchema.parse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
  NEXT_PUBLIC_PLAY_STORE_URL: process.env.NEXT_PUBLIC_PLAY_STORE_URL || undefined,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
  NEXT_PUBLIC_BING_SITE_VERIFICATION: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || undefined,
});

/** True when the site is wired to Supabase. Without it, pages render from build-time fallbacks. */
export const hasSupabase = Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const fallbackSiteUrl =
  process.env.NODE_ENV === "production"
    ? process.env.URL?.startsWith("https://")
      ? process.env.URL
      : `https://${IDENTITY.domain}`
    : "http://localhost:3000";

export const siteUrl = (env.NEXT_PUBLIC_SITE_URL || fallbackSiteUrl).replace(/\/$/, "");
