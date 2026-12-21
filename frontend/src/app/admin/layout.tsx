import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Monogram } from "@/components/brand/Monogram";
import { Wordmark } from "@/components/brand/Wordmark";
import { AdminMobileMenu, AdminNav } from "@/components/admin/AdminNav";
import { Architect } from "@/components/admin/Architect";
import { GithubReleasePrompt } from "@/components/admin/GithubReleasePrompt";
import { IdleTimeout } from "@/components/admin/ui";
import { ThemeToggle, ViewToggle } from "@/components/site/Toggles";
import { listGithubReleases } from "@/lib/github-releases";
import { normalizeGithubTag } from "@/lib/release-url";
import { getViewer } from "@/lib/supabase/server";
import "@/styles/admin.css";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · NOTtEodo" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Server-side gate: admin status is re-read from public.is_app_admin() on every request.
 * Non-admins get a plain 403 page (nothing about the portal is revealed).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { sb, user, isAdmin } = await getViewer();
  if (!sb || !user || !isAdmin) {
    return (
      <main className="admin-denied">
        <Monogram size={64} />
        <h1 className="t-h2">Not available.</h1>
        <p className="muted">This area is for NOTtEodo administrators.</p>
        {user ? (
          <Link className="btn btn-ghost" href="/admin-invite">
            I have an invite
          </Link>
        ) : (
          <Link className="btn" href="/auth/sign-in?next=/admin">
            Sign in
          </Link>
        )}
        <Link href="/" className="admin__site">
          <ArrowLeft size={15} strokeWidth={1.8} aria-hidden />
          Back to the website
        </Link>
      </main>
    );
  }
  // The admin's notice: the newest release published on GitHub, while the site has neither its APK
  // nor its version, and nothing on the site is newer (so one click can never roll the site back).
  const [github, { data: saved }] = await Promise.all([
    listGithubReleases(),
    sb.from("app_releases").select("file_path, version_name, published_at"),
  ]);
  const newest = github?.find((r) => !r.draft && r.apks.length > 0);
  const rows = saved ?? [];
  const lastOnSite = Math.max(0, ...rows.map((r) => (r.published_at ? Date.parse(r.published_at) : 0)));
  const unreleased =
    newest &&
    !rows.some((r) => newest.apks.some((a) => a.url === r.file_path) || normalizeGithubTag(r.version_name) === newest.tag) &&
    Date.parse(newest.publishedAt ?? "") > lastOnSite
      ? newest
      : null;
  return (
    <div className="admin">
      <IdleTimeout />
      <aside className="admin__side">
        <div className="admin__top">
          <Link href="/admin" className="admin__brand" aria-label="Admin overview">
            <Wordmark />
            <span className="mono-cap">Admin</span>
          </Link>
          <div className="admin__mobile-tools">
            <Link href="/" className="admin__site admin__site--compact" aria-label="Back to the website">
              <ArrowLeft size={15} strokeWidth={1.8} aria-hidden />
              <span>Site</span>
            </Link>
            <AdminMobileMenu userEmail={user.email ?? ""} />
          </div>
          <Link href="/" className="admin__site admin__site--desktop">
            <ArrowLeft size={15} strokeWidth={1.8} aria-hidden />
            Back to the website
          </Link>
        </div>
        <AdminNav />
        <div className="admin__me">
          <p className="mono-cap">Signed in</p>
          <p className="admin__email">{user.email}</p>
          <div className="row" style={{ gap: 4 }}>
            <ViewToggle />
            <ThemeToggle />
          </div>
          <form action="/auth/sign-out" method="post">
            <button className="btn btn-quiet">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="admin__main" id="main">
        {children}
      </main>
      <Architect />
      {unreleased && (
        <GithubReleasePrompt tag={unreleased.tag} name={unreleased.name} apk={unreleased.apks[0]!.name} size={unreleased.apks[0]!.size} page={unreleased.page} />
      )}
    </div>
  );
}
