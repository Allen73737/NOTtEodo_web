"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { AdminError, requireAdmin } from "@/lib/admin";
import { emailHtml, releaseEmail, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";
import { randomToken, sha256Hex } from "@/lib/hash";
import { TAGS } from "@/lib/platform";
import { DEFAULT_GITHUB_REPO, isGithubReleaseUrl, isSupabaseApkPath, isValidReleaseFilePath } from "@/lib/release-url";
import { githubApi, listGithubReleases } from "@/lib/github-releases";
import { supabaseService } from "@/lib/supabase/server";

/**
 * Admin server actions. Each one: re-checks admin status (requireAdmin), validates input
 * with Zod, writes as the admin (RLS + audit trigger), and revalidates the affected cache tag.
 * Next.js server actions reject cross-origin posts (Origin must match Host), which covers CSRF.
 */
export type Result = { ok: boolean; message?: string; data?: unknown };

async function run(fn: () => Promise<Result | void>): Promise<Result> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (e) {
    if (e instanceof AdminError) return { ok: false, message: e.message };
    const msg = (e as { message?: string })?.message ?? "Something went wrong.";
    console.error(JSON.stringify({ level: "error", msg: "admin action failed", err: msg }));
    return { ok: false, message: msg };
  }
}
const fail = (message: string): Result => ({ ok: false, message });
const RECENT = 15;

/* ------------------------------------------------------------------ config */

const configSchemas: Record<string, z.ZodType> = {
  play_live: z.boolean(),
  nodo_cloud_opt_in: z.boolean(),
  groq_zdr: z.boolean(),
  min_supported_version_code: z.number().int().min(1),
  latest_version_code: z.number().int().min(1),
  maintenance: z.object({ on: z.boolean(), message: z.string().max(300) }),
  urls: z.record(z.enum(["privacy", "terms", "delete_account", "support", "help", "play", "website", "status"]), z.url()),
  flags: z.object({ release_emails: z.boolean(), testimonials: z.boolean(), roadmap: z.boolean() }),
  hero: z.object({ eyebrow: z.string().max(60), headline: z.string().min(2).max(80), sub: z.string().max(200) }),
  ai: z.object({ cloud_enabled: z.boolean(), note: z.string().max(300) }),
  posters: z.record(z.string(), z.string()),
  identity: z.object({
    developer: z.string().min(1).max(100),
    supportEmail: z.string().email(),
    privacyEmail: z.string().email(),
    grievanceOfficer: z.string().min(1).max(100),
    grievanceEmail: z.string().email(),
    address: z.string().min(1).max(250),
    country: z.string().min(1).max(100),
    domain: z.string().min(1).max(100),
    securityContact: z.string().email(),
  }),
};

export async function saveStoreAndPlaceholders(data: {
  playStoreUrl: string;
  playLive: boolean;
  minSupportedVersionCode: number;
  developer: string;
  supportEmail: string;
  privacyEmail: string;
  grievanceOfficer: string;
  grievanceEmail: string;
  address: string;
  country: string;
  domain: string;
  securityContact: string;
}): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin();

    const { data: curUrls } = await sb.from("platform_config").select("value").eq("key", "urls").maybeSingle();
    const urls = { ...((curUrls?.value as Record<string, string>) ?? {}) };
    if (data.playStoreUrl) urls.play = data.playStoreUrl;
    if (data.domain) {
      urls.website = data.domain.startsWith("http") ? data.domain : `https://${data.domain}`;
    }
    if (data.supportEmail) urls.support = `mailto:${data.supportEmail}`;

    await sb.from("platform_config").upsert({ key: "urls", value: urls });
    await sb.from("platform_config").upsert({ key: "play_live", value: data.playLive });
    await sb.from("platform_config").upsert({ key: "min_supported_version_code", value: data.minSupportedVersionCode });

    const identity = {
      developer: data.developer,
      supportEmail: data.supportEmail,
      privacyEmail: data.privacyEmail,
      grievanceOfficer: data.grievanceOfficer,
      grievanceEmail: data.grievanceEmail,
      address: data.address,
      country: data.country,
      domain: data.domain,
      securityContact: data.securityContact,
    };
    await sb.from("platform_config").upsert({ key: "identity", value: identity });

    revalidateTag(TAGS.config, "max");
    revalidatePath("/admin/config");
    revalidatePath("/download");
    revalidatePath("/privacy");
    revalidatePath("/terms");
    return { ok: true, message: "Store links, app version & legal placeholders updated successfully!" };
  });
}

export async function saveConfig(key: string, json: string): Promise<Result> {
  return run(async () => {
    const schema = configSchemas[key];
    if (!schema) return fail(`Unknown key ${key}.`);
    let value: unknown;
    try {
      value = JSON.parse(json);
    } catch {
      return fail("That isn't valid JSON.");
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join(".") || key}: ${i.message}`).join("; "));
    const { sb } = await requireAdmin(key === "maintenance" || key === "urls" ? { recentAuthMinutes: RECENT } : {});
    const { error } = await sb.from("platform_config").upsert({ key, value: parsed.data });
    if (error) return fail(error.message);
    revalidateTag(TAGS.config, "max");
    revalidatePath("/admin/config");
  });
}

/* ------------------------------------------------------------- announcements */

const announcementSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1).max(120),
  body_md: z.string().max(2000).default(""),
  severity: z.enum(["info", "notice", "warning", "critical"]),
  target: z.enum(["web", "app", "both"]),
  audience: z.enum(["all", "signed_in"]),
  starts_at: z.string().optional().transform((v) => (v ? new Date(v).toISOString() : null)),
  ends_at: z.string().optional().transform((v) => (v ? new Date(v).toISOString() : null)),
  cta_label: z.string().max(40).optional().transform((v) => v || null),
  cta_url: z
    .string()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || /^(https:\/\/[A-Za-z0-9.-]+(\/\S*)?|\/(?!\/)\S*)$/.test(v), "Use an https:// link or a site path"),
  is_active: z.coerce.boolean().default(true),
});

export async function saveAnnouncement(fd: FormData): Promise<Result> {
  return run(async () => {
    const parsed = announcementSchema.safeParse({ ...Object.fromEntries(fd), is_active: fd.get("is_active") === "on" });
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
    const { sb } = await requireAdmin();
    const { id, ...row } = parsed.data;
    const { error } = id ? await sb.from("announcements").update(row).eq("id", id) : await sb.from("announcements").insert(row);
    if (error) return fail(error.message);
    revalidateTag(TAGS.announcements, "max");
    revalidatePath("/admin/alerts");
  });
}

export async function deleteAnnouncement(id: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const { error } = await sb.from("announcements").delete().eq("id", z.uuid().parse(id));
    if (error) return fail(error.message);
    revalidateTag(TAGS.announcements, "max");
    revalidatePath("/admin/alerts");
  });
}

/* ---------------------------------------------------------------- releases */

const releaseSchema = z.object({
  version_name: z.string().regex(/^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/),
  version_code: z.number().int().positive(),
  channel: z.enum(["stable", "beta"]),
  file_path: z.string().refine(isValidReleaseFilePath, "Must be a GitHub Releases .apk URL or valid APK filename."),
  file_size_bytes: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  signing_cert_sha256: z.string().regex(/^[0-9A-F:]{95}$/).nullable(),
  min_sdk: z.number().int().nullable(),
  release_notes_md: z.string().max(20000),
  poster_key: z.string().max(120).nullable(),
});

export async function createRelease(input: z.input<typeof releaseSchema>): Promise<Result> {
  return run(async () => {
    const parsed = releaseSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid release.");
    const { sb } = await requireAdmin();
    const { data, error } = await sb.from("app_releases").insert(parsed.data).select("id").single();
    if (error) return fail(error.message);
    revalidatePath("/admin/releases");
    return { ok: true, data };
  });
}

export async function updateRelease(id: string, patch: { is_published?: boolean; is_latest?: boolean; release_notes_md?: string }): Promise<Result> {
  return run(async () => {
    const destructive = patch.is_published === false;
    const { sb } = await requireAdmin(destructive ? { recentAuthMinutes: RECENT } : {});
    const clean = z
      .object({ is_published: z.boolean().optional(), is_latest: z.boolean().optional(), release_notes_md: z.string().max(20000).optional() })
      .parse(patch);
    if (clean.is_published === false) clean.is_latest = false;
    const { error } = await sb.from("app_releases").update(clean).eq("id", z.uuid().parse(id));
    if (error) return fail(error.message);
    revalidateTag(TAGS.releases, "max");
    revalidateTag(TAGS.config, "max");
    revalidatePath("/admin/releases");
  });
}

export async function verifyGithubReleaseAsset(url: string): Promise<Result> {
  return run(async () => {
    await requireAdmin();
    const clean = z
      .string()
      .refine(
        isGithubReleaseUrl,
        "Enter a valid GitHub Releases .apk URL (https://github.com/<owner>/<repo>/releases/download/<tag>/<file>.apk).",
      )
      .parse(url.trim());
    let res = await fetch(clean, { method: "HEAD", redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(clean, {
        method: "GET",
        headers: { Range: "bytes=0-0" },
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
    }
    const rangeTotal = res.status === 206 ? res.headers.get("content-range")?.split("/")[1] : null;
    const rawLength = rangeTotal ?? res.headers.get("content-length");
    const contentLength = rawLength && /^\d+$/.test(rawLength) ? Number(rawLength) : null;
    return { ok: true, data: { reachable: res.ok, status: res.status, contentLength } };
  });
}

export type GithubApk = { name: string; size: number; url: string };
export type GithubReleaseLookup = { exists: boolean; draft: boolean; prerelease?: boolean; body?: string; page: string; apks: GithubApk[] };

/**
 * Looks up a release on the site's GitHub repo by tag and lists the APKs attached to it, so the
 * uploader can find the asset by itself (whatever the file was called) instead of guessing its URL.
 * Public API, no token needed; GITHUB_TOKEN (optional, read-only) only lifts the rate limit.
 */
export async function findGithubReleaseApks(tag: string): Promise<Result> {
  return run(async () => {
    await requireAdmin();
    const clean = z.string().regex(/^[A-Za-z0-9._+-]{1,64}$/, "Invalid tag.").parse(tag.trim());
    const page = `https://github.com/${DEFAULT_GITHUB_REPO}/releases/tag/${encodeURIComponent(clean)}`;
    const token = process.env.GITHUB_TOKEN;
    const res = await fetch(`https://api.github.com/repos/${DEFAULT_GITHUB_REPO}/releases/tags/${encodeURIComponent(clean)}`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "notteodo-admin", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return { ok: true, data: { exists: false, draft: false, page, apks: [] } satisfies GithubReleaseLookup };
    if (!res.ok) return fail(res.status === 403 ? "GitHub is rate-limiting this server. Try again in a few minutes." : `GitHub answered ${res.status}.`);
    const body = (await res.json()) as { draft?: boolean; prerelease?: boolean; body?: string | null; html_url?: string; assets?: { name: string; size: number; browser_download_url: string }[] };
    const apks = (body.assets ?? [])
      .filter((a) => /\.apk$/i.test(a.name))
      .map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url }));
    return { ok: true, data: { exists: true, draft: Boolean(body.draft), prerelease: Boolean(body.prerelease), body: body.body ?? "", page: body.html_url ?? page, apks } satisfies GithubReleaseLookup };
  });
}

export async function deleteRelease(id: string, filePath: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin({ recentAuthMinutes: RECENT });
    const cleanPath = z.string().refine(isValidReleaseFilePath, "Invalid release file path.").parse(filePath);
    if (isSupabaseApkPath(cleanPath)) {
      await sb.storage.from("apk-releases").remove([cleanPath]);
    }
    const { error } = await sb.from("app_releases").delete().eq("id", z.uuid().parse(id));
    if (error) return fail(error.message);
    revalidateTag(TAGS.releases, "max");
    revalidatePath("/admin/releases");
  });
}

/** Emails confirmed subscribers about a release (or the Play launch). Needs RESEND_API_KEY. */
export async function emailSubscribers(topic: "play_launch" | "releases", releaseId?: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin({ recentAuthMinutes: RECENT });
    const service = supabaseService();
    if (!service) return fail("Set SUPABASE_SERVICE_ROLE_KEY and RESEND_API_KEY to send email.");
    const { data: rel } = releaseId ? await sb.from("app_releases").select("version_name,release_notes_md").eq("id", releaseId).single() : { data: null };
    const { data: subs } = await sb.from("release_subscribers").select("id,email").eq("topic", topic).eq("status", "confirmed");
    let sent = 0;
    for (const s of subs ?? []) {
      // A fresh unsubscribe token per send; only its hash is stored.
      const token = randomToken();
      await service.from("release_subscribers").update({ unsubscribe_token_hash: await sha256Hex(token) }).eq("id", s.id);
      const mail = releaseEmail({
        version: rel?.version_name ?? "",
        notes: rel?.release_notes_md ?? "NOTtEodo is now on Google Play.",
        url: topic === "play_launch" ? `${siteUrl}/download` : `${siteUrl}/download`,
        unsubscribeUrl: `${siteUrl}/api/unsubscribe?token=${token}`,
        playLive: topic === "play_launch",
      });
      if (await sendEmail({ to: s.email as string, ...mail, unsubscribeUrl: `${siteUrl}/api/unsubscribe?token=${token}` })) sent++;
    }
    return { ok: true, message: `Sent ${sent} of ${(subs ?? []).length}.` };
  });
}

/* ---------------------------------------------------------------- feedback */

export async function updateFeedback(fd: FormData): Promise<Result> {
  return run(async () => {
    const p = z
      .object({
        id: z.uuid(),
        status: z.enum(["pending", "reviewed", "planned", "resolved"]),
        admin_reply: z.string().max(5000).optional(),
        admin_notes: z.string().max(5000).optional(),
      })
      .safeParse(Object.fromEntries(fd));
    if (!p.success) return fail("Check the form.");
    const { sb, user } = await requireAdmin();
    const reply = p.data.admin_reply?.trim();
    const { error } = await sb
      .from("user_feedback")
      .update({
        status: p.data.status,
        admin_notes: p.data.admin_notes?.trim() || null,
        ...(reply ? { admin_reply: reply, replied_at: new Date().toISOString(), replied_by: user.id } : {}),
      })
      .eq("id", p.data.id);
    if (error) return fail(error.message);
    revalidatePath("/admin/feedback");
  });
}

export async function deleteFeedback(id: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin({ recentAuthMinutes: RECENT });
    const { error } = await sb.from("user_feedback").delete().eq("id", z.uuid().parse(id));
    if (error) return fail(error.message);
    revalidatePath("/admin/feedback");
  });
}

/* ------------------------------------------------------------ nodo insights */

export async function reviewInsight(fd: FormData): Promise<Result> {
  return run(async () => {
    const p = z
      .object({ topic: z.string().regex(/^[a-z0-9_]{2,48}$/), status: z.enum(["approved", "rejected", "candidate"]), answer: z.string().max(1200).optional() })
      .safeParse(Object.fromEntries(fd));
    if (!p.success) return fail("Check the form.");
    const { sb } = await requireAdmin();
    const { error } = await sb
      .from("nodo_app_insights")
      .update({ status: p.data.status, reviewed_by_admin: true, ...(p.data.answer ? { answer: p.data.answer } : {}), updated_at: new Date().toISOString() })
      .eq("topic", p.data.topic);
    if (error) return fail(error.message);
    revalidateTag(TAGS.content, "max");
    revalidatePath("/admin/nodo");
  });
}

/* -------------------------------------------------------------------- legal */

export async function publishLegal(fd: FormData): Promise<Result> {
  return run(async () => {
    const p = z
      .object({
        doc: z.enum(["privacy", "terms", "child-safety", "cookies", "data-safety", "accessibility"]),
        version: z.string().regex(/^\d+\.\d+$/),
        effective_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        summary_of_changes: z.string().min(3).max(2000),
      })
      .safeParse(Object.fromEntries(fd));
    if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
    const { sb } = await requireAdmin({ recentAuthMinutes: RECENT });
    // Hash the page text as published, so the app can tell exactly which text a user saw.
    const url = `${siteUrl}/${p.data.doc}`;
    let text = `${p.data.doc}@${p.data.version}:${p.data.summary_of_changes}`;
    try {
      const html = await (await fetch(url, { cache: "no-store" })).text();
      text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    } catch {
      /* fall back to hashing the summary */
    }
    const { error } = await sb.from("legal_documents").insert({ ...p.data, url, content_sha256: await sha256Hex(text) });
    if (error) return fail(error.message);
    revalidateTag(TAGS.legal, "max");
    revalidatePath("/admin/legal");
  });
}

/* ---------------------------------------------------------------------- CMS */

const cmsTables = {
  faq_overrides: z.object({ question: z.string().min(3).max(300), answer_md: z.string().min(3).max(4000), section: z.string().max(40).optional(), sort: z.coerce.number().int().default(100), is_published: z.boolean() }),
  roadmap_items: z.object({ title: z.string().min(2).max(120), body: z.string().max(1000).default(""), status: z.enum(["exploring", "planned", "building", "shipped"]), sort: z.coerce.number().int().default(100), is_published: z.boolean() }),
  testimonials: z.object({
    quote: z.string().min(10).max(600),
    name: z.string().min(1).max(80),
    handle: z.string().max(80).optional(),
    source: z.string().min(2).max(200),
    consent_at: z.string().optional().transform((v) => (v ? new Date(v).toISOString() : null)),
    consent_note: z.string().max(500).optional(),
    is_published: z.boolean(),
  }),
} as const;

export async function saveCmsRow(table: keyof typeof cmsTables, fd: FormData): Promise<Result> {
  return run(async () => {
    const schema = cmsTables[table];
    if (!schema) return fail("Unknown table.");
    const raw = Object.fromEntries(fd) as Record<string, unknown>;
    const id = raw.id ? z.uuid().parse(raw.id) : null;
    delete raw.id;
    const parsed = schema.safeParse({ ...raw, is_published: fd.get("is_published") === "on" });
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
    if (table === "testimonials" && (parsed.data as { is_published: boolean; consent_at: string | null }).is_published && !(parsed.data as { consent_at: string | null }).consent_at) {
      return fail("Record when the person consented before publishing their words.");
    }
    const { sb } = await requireAdmin();
    const row = parsed.data as Record<string, unknown>;
    const { error } = id ? await sb.from(table).update(row).eq("id", id) : await sb.from(table).insert(row);
    if (error) return fail(error.message);
    revalidateTag(TAGS.content, "max");
    revalidatePath("/admin/cms");
  });
}

export async function deleteCmsRow(table: keyof typeof cmsTables, id: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const { error } = await sb.from(table).delete().eq("id", z.uuid().parse(id));
    if (error) return fail(error.message);
    revalidateTag(TAGS.content, "max");
    revalidatePath("/admin/cms");
  });
}

/* -------------------------------------------------------------- admins */

export async function createInvite(fd: FormData): Promise<Result> {
  return run(async () => {
    const note = z.string().max(200).optional().parse(fd.get("note") || undefined);
    const hours = z.coerce.number().int().min(1).max(336).parse(fd.get("hours") ?? 72);
    const { sb } = await requireAdmin({ recentAuthMinutes: RECENT });
    const { data, error } = await sb.rpc("create_admin_invite", { p_note: note ?? null, p_hours: hours });
    if (error) return fail(error.message);
    revalidatePath("/admin/users");
    return { ok: true, data: { code: data as string, link: `${siteUrl}/admin-invite?code=${encodeURIComponent(data as string)}` } };
  });
}

export async function revokeInvite(id: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const { error } = await sb.from("admin_invites").update({ revoked_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
    if (error) return fail(error.message);
    revalidatePath("/admin/users");
  });
}

export async function removeAdmin(userId: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin({ recentAuthMinutes: RECENT });
    const { error } = await sb.rpc("admin_revoke_admin", { p_user_id: z.uuid().parse(userId) });
    if (error) return fail(error.message);
    revalidatePath("/admin/users");
  });
}

/** Any signed-in user can redeem a valid invite (the RPC checks it). */
export async function redeemInvite(code: string): Promise<Result> {
  return run(async () => {
    const { getViewer } = await import("@/lib/supabase/server");
    const { sb, user } = await getViewer();
    if (!sb || !user) return fail("Sign in first.");
    const { data, error } = await sb.rpc("redeem_admin_invite", { p_code: z.string().min(10).max(64).parse(code) });
    if (error) return fail(error.message);
    return data ? { ok: true } : fail("That invite is invalid, used, revoked or expired.");
  });
}

/** Test email to the signed-in admin, to check Resend configuration. */
export async function testEmail(): Promise<Result> {
  return run(async () => {
    const { user } = await requireAdmin();
    const ok = await sendEmail({
      to: user.email!,
      subject: "NOTtEodo admin: test email",
      text: "Resend is configured correctly.",
      html: emailHtml("Email works.", "<p>Resend is configured correctly for NOTtEodo.</p>"),
    });
    return ok ? { ok: true, message: "Sent." } : fail("Not sent. Check RESEND_API_KEY and RESEND_FROM.");
  });
}

/**
 * One-click release of an APK that was published straight on GitHub: the server downloads it from
 * the release, runs the same checks as the uploader (package, versionCode, signing cert), hashes it
 * and saves it published and latest, so every download button switches to it at once.
 * Runs on the server because GitHub's file host does not allow browsers to read the APK (no CORS).
 */
export async function releaseFromGithub(tag: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const lookup = await findGithubReleaseApks(tag);
    if (!lookup.ok) return lookup;
    const rel = lookup.data as GithubReleaseLookup;
    if (!rel.exists || rel.draft) return fail("That release is not published on GitHub.");
    const asset = rel.apks[0];
    if (!asset) return fail("No APK is attached to that GitHub release.");
    if (!isGithubReleaseUrl(asset.url) || !asset.url.includes(`/${DEFAULT_GITHUB_REPO}/`)) return fail("That APK is not on the site's repository.");
    if (asset.size > 300 * 1024 * 1024) return fail("APK is larger than 300 MB.");

    const res = await fetch(asset.url, { redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(45_000) });
    if (!res.ok) return fail(`GitHub answered ${res.status} for the APK.`);
    const buf = await res.arrayBuffer();
    if (buf.byteLength !== asset.size) return fail("The download from GitHub was incomplete. Try again.");

    const { inspectApk, validateApk } = await import("@/lib/apk/parse");
    const info = await inspectApk(buf);
    const { data: prev } = await sb.from("app_releases").select("version_code, version_name, signing_cert_sha256").order("version_code", { ascending: false });
    const same = prev?.find((r) => r.version_code === info.versionCode);
    if (same) return fail(`versionCode ${info.versionCode} is already on the site as ${same.version_name}. Use “Make latest” on it instead.`);
    const lastCert = prev?.find((r) => r.signing_cert_sha256)?.signing_cert_sha256 ?? null;
    // 0: an older version may be chosen on purpose (a rollback); a duplicate is refused above.
    const { errors, warnings } = validateApk(info, 0, lastCert);
    if (errors.length) return fail(errors.join(" "));
    if ((prev?.[0]?.version_code ?? 0) > info.versionCode) warnings.push("This is older than the newest saved release: phones that already have the newer one won't install it.");

    const { createHash } = await import("node:crypto");
    const row = releaseSchema.parse({
      version_name: info.versionName,
      version_code: info.versionCode,
      channel: rel.prerelease ? "beta" : "stable",
      file_path: asset.url,
      file_size_bytes: buf.byteLength,
      sha256: createHash("sha256").update(new Uint8Array(buf)).digest("hex"),
      signing_cert_sha256: info.signingCertSha256,
      min_sdk: info.minSdk,
      release_notes_md: (rel.body ?? "").slice(0, 20000),
      poster_key: null,
    });
    const { error } = await sb.from("app_releases").insert({ ...row, is_published: true, is_latest: true });
    if (error) return fail(error.message);
    revalidateTag(TAGS.releases, "max");
    revalidateTag(TAGS.config, "max");
    revalidatePath("/admin", "layout");
    return { ok: true, message: `${info.versionName} is live on the website.${warnings.length ? ` Note: ${warnings.join(" ")}` : ""}` };
  });
}

/* ------------------------------------------------------- GitHub releases (edit, delete, notes) */

const ghWriteFail = (status: number) =>
  fail(
    status === 401 || status === 403 || status === 404
      ? "GitHub refused. Set GITHUB_TOKEN on the server with “Contents: read and write” on the app’s repository."
      : `GitHub answered ${status}.`,
  );

/** Renames a GitHub release and rewrites its notes; the site's copy of the notes follows when it has one. */
export async function updateGithubRelease(id: number, input: { name: string; body: string; siteReleaseId?: string }): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const clean = z.object({ name: z.string().trim().min(1).max(120), body: z.string().max(20000), siteReleaseId: z.uuid().optional() }).parse(input);
    const res = await githubApi(`/releases/${z.number().int().positive().parse(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ name: clean.name, body: clean.body }),
    });
    if (!res.ok) return ghWriteFail(res.status);
    if (clean.siteReleaseId) {
      const { error } = await sb.from("app_releases").update({ release_notes_md: clean.body }).eq("id", clean.siteReleaseId);
      if (error) return fail(error.message);
      revalidateTag(TAGS.releases, "max");
    }
    updateTag("github-releases");
    revalidatePath("/admin/releases");
    return { ok: true, message: "Saved on GitHub." };
  });
}

/**
 * Deletes a GitHub release and its APKs (the git tag stays, so the version can be published again).
 * Refused while a published site release still downloads from it, so no download button breaks.
 */
export async function deleteGithubRelease(id: number): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin({ recentAuthMinutes: RECENT });
    const rel = (await listGithubReleases())?.find((r) => r.id === z.number().int().positive().parse(id));
    if (!rel) return fail("That release is no longer on GitHub. Reload the page.");
    const { data: live } = await sb.from("app_releases").select("version_name, file_path").eq("is_published", true);
    const inUse = live?.find((r) => rel.apks.some((a) => a.url === r.file_path));
    if (inUse) return fail(`The website still serves ${inUse.version_name} from this release. Unpublish it on the site first.`);
    const res = await githubApi(`/releases/${rel.id}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) return ghWriteFail(res.status);
    updateTag("github-releases");
    revalidatePath("/admin", "layout");
    return { ok: true, message: `${rel.name} deleted from GitHub.` };
  });
}

/**
 * Release notes drafted by the admin AI from the app repository's commits: from the previous
 * published release up to this tag, or up to the default branch when the tag isn't released yet.
 */
export async function draftReleaseNotes(tag: string, title: string): Promise<Result> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const cleanTag = z.string().trim().regex(/^[A-Za-z0-9._+-]{1,64}$/, "Invalid tag.").parse(tag);
    const releases = ((await listGithubReleases()) ?? []).filter((r) => !r.draft);
    const at = releases.findIndex((r) => r.tag === cleanTag);
    let head = cleanTag;
    if (at === -1) {
      const repo = await githubApi("");
      head = repo.ok ? ((await repo.json()) as { default_branch: string }).default_branch : "main";
    }
    const base = releases[at === -1 ? 0 : at + 1]?.tag;
    const res = await githubApi(base ? `/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}` : `/commits?sha=${encodeURIComponent(head)}&per_page=60`);
    if (!res.ok) return fail(`GitHub answered ${res.status} while reading the commits.`);
    type GhFile = { filename: string; status: string; changes: number; patch?: string };
    const raw = (await res.json()) as { commits?: { commit: { message: string } }[]; files?: GhFile[] } | { commit: { message: string } }[];
    const commits = Array.isArray(raw) ? [...raw].reverse() : (raw.commits ?? []);
    const files = Array.isArray(raw) ? [] : (raw.files ?? []);
    // Full commit messages, bodies included: they usually say why, not only what.
    const messages = commits
      .map((c) => c.commit.message.replace(/\r/g, "").trim())
      .filter((m) => m && !/^Merge (pull request|branch)/.test(m))
      .map((m) => {
        const [subject, ...body] = m.split("\n");
        const rest = body.join(" ").replace(/\s+/g, " ").trim().slice(0, 300);
        return `- ${subject!.trim()}${rest ? `: ${rest}` : ""}`;
      });
    if (!messages.length) return fail(base ? `No commits between ${base} and ${head}.` : "No commits found.");
    // What the code actually changed: the added lines of user-facing files (screens, strings, changelogs),
    // biggest changes first. Tests, generated code, lockfiles, CI and assets tell users nothing.
    const noise = /(^|\/)(test|tests|\.github|build|generated|ios\/Pods)\/|\.(g|freezed|mocks)\.dart$|\.(lock|png|jpe?g|webp|gif|svg|ttf|otf|json|ya?ml)$|pubspec\.lock$/i;
    const weight = (f: GhFile) => (/changelog|release|whats.?new/i.test(f.filename) ? 1e6 : 0) + (/\/lib\//.test(`/${f.filename}`) ? 1e3 : 0) + f.changes;
    const changes = files
      .filter((f) => f.patch && !noise.test(f.filename))
      .sort((a, b) => weight(b) - weight(a))
      .map((f) => {
        const added = f
          .patch!.split("\n")
          .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
          .map((l) => l.slice(1).trim())
          .filter((l) => l.length > 2 && !/^(import|export|part|library) /.test(l))
          .join("\n")
          .slice(0, 700);
        return added ? `### ${f.filename} (${f.status})\n${added}` : "";
      })
      .filter(Boolean);
    const head1 = [`Commits ${base ? `from ${base} ` : ""}to ${head}, oldest first:`, ...messages].join("\n").slice(0, 4500);
    let context = head1;
    if (changes.length) {
      context += "\n\nLines added in the code (read these for what really changed for users):";
      for (const c of changes) {
        if (context.length + c.length + 2 > 9800) continue;
        context += `\n\n${c}`;
      }
    }
    const { data, error } = await sb.functions.invoke("ai-assist", {
      body: {
        task: "ask",
        mode: "tool",
        scope: "Release notes",
        context,
        query:
          `Write the release notes for ${title.slice(0, 80)} of the NOTtEodo Android app. The context holds the commit messages and the lines added in the code. ` +
          "Work out from the code what each change means for someone using the app (new screens, buttons, settings, wording, behaviour, fixed crashes), and be specific: name the feature and what it now does. " +
          "Markdown for app users: one short summary line, then the headings New, Improved and Fixed (leave out any that would be empty) " +
          "with short bullets in plain words. Leave out internal work users never notice (CI, refactors, tests, dependency bumps). " +
          "No commit hashes, no developer jargon. Reply with only the notes.",
      },
    });
    const answer = String((data as { answer?: string } | null)?.answer ?? "").trim();
    if (error || !answer) return fail("The admin AI couldn’t write the notes right now. Try again in a minute.");
    return { ok: true, data: answer };
  });
}
