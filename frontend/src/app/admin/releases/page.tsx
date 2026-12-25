import posterManifest from "@/content/generated/posters.json";
import { AdminHead, Empty, Panel } from "@/components/admin/parts";
import { ActionButton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import type { Release } from "@/lib/db/types";
import { formatBytes, formatDate } from "@/lib/format";
import { listGithubReleases } from "@/lib/github-releases";
import { DEFAULT_GITHUB_REPO, isGithubReleaseUrl, normalizeGithubTag } from "@/lib/release-url";
import { GithubReleaseEditor } from "@/components/admin/GithubReleaseEditor";
import { deleteGithubRelease, deleteRelease, emailSubscribers, releaseFromGithub, updateRelease } from "../actions";
import { Uploader } from "./Uploader";

export const metadata = { title: "Releases & APK" };

export default async function ReleasesPage() {
  const { sb } = await requireAdmin();
  const [{ data }, github] = await Promise.all([
    sb.from("app_releases").select("*").order("version_code", { ascending: false }),
    listGithubReleases(),
  ]);
  const releases = (data ?? []) as Release[];
  const latestCode = releases[0]?.version_code ?? 0;
  const lastCert = releases.find((r) => r.signing_cert_sha256)?.signing_cert_sha256 ?? null;
  const posters = posterManifest.posters
    .filter((p) => p.series === "covers" || p.series === "play")
    .map((p) => ({ id: p.id, title: p.title }));
  return (
    <>
      <AdminHead
        cap="Releases & APK"
        title="Releases & APK"
        lede="Inspect → attach GitHub Release (or Supabase fallback) → publish. Publishing a stable release as latest updates the website instantly over Realtime and sets latest_version_code for the app's update check."
      />
      <Panel cap="New release" note="Checked in your browser before anything uploads.">
        <Uploader latestVersionCode={latestCode} lastCert={lastCert} posters={posters} />
      </Panel>
      <Panel cap="Releases on this site" note="Every version saved here, newest first. Published ones are what visitors download.">
        {releases.length === 0 ? (
          <Empty>No releases saved on the site yet. Add one above; past versions on GitHub are listed below.</Empty>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Channel</th>
                  <th>Size</th>
                  <th>Downloads</th>
                  <th>State</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {releases.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Version">
                      <strong>{r.version_name}</strong>{" "}
                      <span className="t-num muted">({r.version_code})</span>
                      <br />
                      <span className="t-label">
                        {formatDate(r.published_at ?? r.created_at)} ·{" "}
                        {isGithubReleaseUrl(r.file_path) ? (
                          <a href={r.file_path} target="_blank" rel="noopener noreferrer">GitHub Release</a>
                        ) : (
                          "Supabase"
                        )}
                      </span>
                    </td>
                    <td data-label="Channel">{r.channel}</td>
                    <td data-label="Size" className="t-num">{formatBytes(r.file_size_bytes)}</td>
                    <td data-label="Downloads" className="t-num">{r.download_count}</td>
                    <td data-label="State">
                      <span className="pill-state" data-on={r.is_published}>
                        {r.is_published ? (r.is_latest ? "Latest" : "Published") : "Draft"}
                      </span>
                    </td>
                    <td className="tbl__actions">
                      <div className="row" style={{ gap: 6 }}>
                        <GithubReleaseEditor tag={normalizeGithubTag(r.version_name)} name={`NOTtEodo ${r.version_name}`} body={r.release_notes_md} siteReleaseId={r.id} label="Notes" />
                        {!r.is_published && (
                          <ActionButton
                            className="btn"
                            action={updateRelease.bind(null, r.id, { is_published: true, is_latest: true })}
                            confirm={`Publish ${r.version_name} as the latest ${r.channel} release?`}
                          >
                            Publish as latest
                          </ActionButton>
                        )}
                        {r.is_published && !r.is_latest && (
                          <ActionButton
                            action={updateRelease.bind(null, r.id, { is_latest: true })}
                            confirm={`Roll back: make ${r.version_name} the latest?`}
                          >
                            Make latest
                          </ActionButton>
                        )}
                        {r.is_published && (
                          <ActionButton
                            className="btn btn-quiet"
                            action={updateRelease.bind(null, r.id, { is_published: false })}
                            confirm={`Unpublish ${r.version_name}? Its download link stops working.`}
                          >
                            Unpublish
                          </ActionButton>
                        )}
                        {r.is_published && r.is_latest && (
                          <ActionButton
                            className="btn btn-quiet"
                            action={emailSubscribers.bind(null, "releases", r.id)}
                            confirm="Email every confirmed release subscriber about this version?"
                          >
                            Email subscribers
                          </ActionButton>
                        )}
                        {!r.is_published && (
                          <ActionButton
                            className="btn btn-quiet"
                            action={deleteRelease.bind(null, r.id, r.file_path)}
                            confirm={
                              isGithubReleaseUrl(r.file_path)
                                ? `Delete draft ${r.version_name}? (The APK asset stays on GitHub Releases.)`
                                : `Delete draft ${r.version_name} and its file?`
                            }
                          >
                            Delete
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel
        cap="On GitHub"
        note={`Every release on github.com/${DEFAULT_GITHUB_REPO}, newest first, with GitHub's own download counts.`}
      >
        {github === null ? (
          <Empty>GitHub couldn&rsquo;t be reached just now. Reload in a minute.</Empty>
        ) : github.length === 0 ? (
          <Empty>No releases on GitHub yet.</Empty>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Release</th>
                  <th>APK</th>
                  <th>Size</th>
                  <th>Downloads</th>
                  <th>On the site</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {github.map((g) => {
                  const onSite = releases.find((r) => g.apks.some((a) => a.url === r.file_path));
                  return (
                    <tr key={g.tag}>
                      <td data-label="Release">
                        <a href={g.page} target="_blank" rel="noopener noreferrer">
                          <strong>{g.name}</strong>
                        </a>
                        <br />
                        <span className="t-label">
                          {g.tag} · {g.draft ? "Draft on GitHub" : g.publishedAt ? formatDate(g.publishedAt) : "Unpublished"}
                          {g.prerelease ? " · Pre-release" : ""}
                        </span>
                      </td>
                      <td data-label="APK">
                        {g.apks.length === 0 ? (
                          <span className="muted">No APK attached</span>
                        ) : (
                          g.apks.map((a) => (
                            <div key={a.name}>
                              <a href={a.url} className="t-num" style={{ wordBreak: "break-all" }}>{a.name}</a>
                            </div>
                          ))
                        )}
                      </td>
                      <td data-label="Size" className="t-num">{g.apks.map((a) => formatBytes(a.size)).join(" · ") || "—"}</td>
                      <td data-label="Downloads" className="t-num">{g.apks.length ? g.apks.reduce((n, a) => n + a.downloads, 0) : "—"}</td>
                      <td data-label="On the site">
                        {onSite ? (
                          <span className="pill-state" data-on={onSite.is_published}>
                            {onSite.version_name} · {onSite.is_published ? (onSite.is_latest ? "Latest" : "Published") : "Draft"}
                          </span>
                        ) : (
                          <span className="muted">{g.apks.length ? "Not on the site yet" : "Attach an APK first"}</span>
                        )}
                      </td>
                      <td className="tbl__actions">
                        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                          {onSite?.is_published && onSite.is_latest ? (
                            <span className="muted">Serving now</span>
                          ) : onSite ? (
                            <ActionButton
                              action={updateRelease.bind(null, onSite.id, { is_published: true, is_latest: true })}
                              confirm={`Make ${onSite.version_name} the version every download button serves?`}
                            >
                              Make latest
                            </ActionButton>
                          ) : !g.draft && g.apks.length > 0 ? (
                            <ActionButton
                              className="btn"
                              action={releaseFromGithub.bind(null, g.tag)}
                              confirm={`Release ${g.name} on the website as the latest version? The APK is checked first.`}
                              success="Released."
                            >
                              Release as latest
                            </ActionButton>
                          ) : null}
                          <GithubReleaseEditor id={g.id} tag={g.tag} name={g.name} body={g.body} siteReleaseId={onSite?.id} />
                          {!onSite?.is_published && (
                            <ActionButton
                              className="btn btn-quiet"
                              action={deleteGithubRelease.bind(null, g.id)}
                              confirm={`Delete ${g.name} from GitHub, with its APK? This can't be undone. (The git tag stays.)`}
                            >
                              Delete
                            </ActionButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel
        cap="Google Play launch"
        note="When the listing goes live: mark Play live in Platform Config, then tell everyone who asked."
      >
        <ActionButton
          action={emailSubscribers.bind(null, "play_launch", undefined)}
          confirm="Email every confirmed 'tell me when it's on Google Play' subscriber now?"
        >
          Email Play-launch subscribers
        </ActionButton>
      </Panel>
    </>
  );
}
