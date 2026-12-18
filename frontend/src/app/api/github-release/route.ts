import { createHmac, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { emailHtml, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { supabaseService } from "@/lib/supabase/server";

/**
 * POST /api/github-release: GitHub webhook (event "Releases", content type application/json,
 * secret GITHUB_WEBHOOK_SECRET). When a release is published on GitHub it emails every admin a
 * link to the admin panel, where a dialog offers to release it on the website in one click.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function POST(req: NextRequest) {
  const secret = serverEnv.GITHUB_WEBHOOK_SECRET;
  const raw = await req.text();
  const sig = Buffer.from(req.headers.get("x-hub-signature-256") ?? "");
  const want = Buffer.from(`sha256=${createHmac("sha256", secret ?? "").update(raw).digest("hex")}`);
  if (!secret || sig.length !== want.length || !timingSafeEqual(sig, want)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const event = req.headers.get("x-github-event");
  if (event === "ping") return NextResponse.json({ ok: true });
  const body = JSON.parse(raw) as { action?: string; release?: { tag_name: string; name: string | null; draft: boolean; html_url: string; assets?: { name: string }[] } };
  const rel = body.release;
  if (event !== "release" || body.action !== "published" || !rel || rel.draft) return NextResponse.json({ ignored: true });

  revalidateTag("github-releases", "max");
  const hasApk = (rel.assets ?? []).some((a) => /\.apk$/i.test(a.name));
  const name = rel.name || rel.tag_name;
  const sb = supabaseService();
  const { data: admins } = sb ? await sb.from("app_admins").select("user_id") : { data: null };
  let sent = 0;
  for (const a of admins ?? []) {
    const { data } = await sb!.auth.admin.getUserById(a.user_id as string);
    const to = data.user?.email;
    if (!to) continue;
    const note = hasApk
      ? `${name} was published on GitHub. Open the admin panel and choose “Release on website” to make it the version every download button serves.`
      : `${name} was published on GitHub without an APK attached. Attach the APK to the release, then open the admin panel to release it on the website.`;
    if (
      await sendEmail({
        to,
        subject: `New GitHub release: ${name}`,
        text: `${note}\n\n${siteUrl}/admin/releases\n${rel.html_url}`,
        html: emailHtml(`${esc(name)} is on GitHub.`, `<p>${esc(note)}</p>`, { label: "Open the admin panel", url: `${siteUrl}/admin/releases` }),
      })
    )
      sent++;
  }
  return NextResponse.json({ notified: sent });
}
