"use client";

import { createSHA256 } from "hash-wasm";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Upload } from "tus-js-client";
import { inspectApk, validateApk, type ApkInfo } from "@/lib/apk/parse";
import { env } from "@/lib/env";
import { formatBytes } from "@/lib/format";
import {
  buildGithubReleaseAssetUrl,
  DEFAULT_GITHUB_REPO,
  isGithubReleaseUrl,
  normalizeApkAssetName,
  normalizeGithubTag,
  sanitizeApkFileName,
} from "@/lib/release-url";
import { supabaseBrowser } from "@/lib/supabase/client";
import { createRelease, draftReleaseNotes, findGithubReleaseApks, verifyGithubReleaseAsset, type GithubApk, type GithubReleaseLookup } from "../actions";

type Stage = "idle" | "checking" | "ready" | "uploading" | "paused" | "saving" | "done";
type HostMode = "github" | "supabase";
type VerifyState = { status: "idle" | "checking" | "ok" | "warn"; note?: string };
type Lookup = { state: "idle" | "checking" | "done" | "error"; data?: GithubReleaseLookup; match?: GithubApk | null; note?: string };

/**
 * Drop an APK → it's inspected in the browser (package, versionCode, signing cert), hashed
 * (SHA-256, streamed in 8 MB chunks), then linked from a GitHub Release (recommended, $0
 * unlimited bandwidth) or uploaded via TUS to Supabase `apk-releases` as a fallback, and
 * recorded as an unpublished draft release you can review and publish.
 */
export function Uploader({ latestVersionCode, lastCert, posters }: { latestVersionCode: number; lastCert: string | null; posters: { id: string; title: string }[] }) {
  const [stage, setStage] = useState<Stage>("idle");
  const [host, setHost] = useState<HostMode>("github");
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<ApkInfo | null>(null);
  const [sha, setSha] = useState("");
  const [issues, setIssues] = useState<{ errors: string[]; warnings: string[] }>({ errors: [], warnings: [] });
  const [progress, setProgress] = useState(0);
  const [over, setOver] = useState(false);
  const [notes, setNotes] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [channel, setChannel] = useState<"stable" | "beta">("stable");
  const [poster, setPoster] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [verify, setVerify] = useState<VerifyState>({ status: "idle" });
  const [fileName, setFileName] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const upload = useRef<Upload | null>(null);
  const router = useRouter();

  async function check(f: File) {
    setFile(f);
    setStage("checking");
    setVerify({ status: "idle" });
    setLookup({ state: "idle" });
    setProgress(0);
    try {
      const buf = await f.arrayBuffer();
      const parsed = await inspectApk(buf);
      setInfo(parsed);
      setIssues(validateApk(parsed, latestVersionCode, lastCert));
      setFileName(normalizeApkAssetName(parsed.versionName));
      setGithubUrl(
        buildGithubReleaseAssetUrl(
          DEFAULT_GITHUB_REPO,
          normalizeGithubTag(parsed.versionName),
          normalizeApkAssetName(parsed.versionName),
        ),
      );
      const hasher = await createSHA256();
      const CHUNK = 8 * 1024 * 1024;
      for (let o = 0; o < buf.byteLength; o += CHUNK) {
        hasher.update(new Uint8Array(buf, o, Math.min(CHUNK, buf.byteLength - o)));
        setProgress(Math.round(((o + CHUNK) / buf.byteLength) * 100));
        await new Promise((r) => setTimeout(r, 0));
      }
      setSha(hasher.digest("hex"));
      setStage("ready");
      setProgress(0);
    } catch (e) {
      setIssues({ errors: [(e as Error).message], warnings: [] });
      setStage("idle");
    }
  }

  async function saveReleaseRecord(filePath: string, verb: string) {
    if (!file || !info || !sha) return;
    setStage("saving");
    const r = await createRelease({
      version_name: info.versionName,
      version_code: info.versionCode,
      channel,
      file_path: filePath,
      file_size_bytes: file.size,
      sha256: sha,
      signing_cert_sha256: info.signingCertSha256,
      min_sdk: info.minSdk,
      release_notes_md: notes,
      poster_key: poster || null,
    });
    if (r.ok) {
      toast.success(`${info.versionName} ${verb}. Review it below, then publish.`);
      setStage("done");
      router.refresh();
    } else {
      toast.error(r.message ?? "Could not save the release.");
      setStage("ready");
    }
  }

  async function verifyAsset() {
    if (!file) return;
    const cleanUrl = githubUrl.trim();
    if (!isGithubReleaseUrl(cleanUrl)) {
      setVerify({ status: "warn", note: "URL must match https://github.com/<owner>/<repo>/releases/download/<tag>/<file>.apk" });
      return;
    }
    setVerify({ status: "checking" });
    const r = await verifyGithubReleaseAsset(cleanUrl);
    if (!r.ok) {
      setVerify({ status: "warn", note: r.message ?? "Could not check GitHub asset." });
      return;
    }
    const res = r.data as { reachable: boolean; status: number; contentLength: number | null };
    if (!res.reachable) {
      setVerify({ status: "warn", note: `GitHub returned HTTP ${res.status}. Publish the release with the APK attached first.` });
      return;
    }
    if (res.contentLength !== null && res.contentLength !== file.size) {
      setVerify({
        status: "warn",
        note: `Size mismatch: GitHub asset is ${formatBytes(res.contentLength)}, dropped APK is ${formatBytes(file.size)}.`,
      });
      return;
    }
    setVerify({ status: "ok", note: `Verified live on GitHub (${formatBytes(file.size)} exact match).` });
  }

  /** Finds the APK on the GitHub release by itself: the attached file whose size matches exactly. */
  async function findOnGithub() {
    if (!file || !info) return;
    setLookup({ state: "checking" });
    const r = await findGithubReleaseApks(normalizeGithubTag(info.versionName));
    if (!r.ok) return setLookup({ state: "error", note: r.message ?? "Could not reach GitHub." });
    const data = r.data as GithubReleaseLookup;
    const match = data.exists && !data.draft ? (data.apks.find((a) => a.size === file.size && isGithubReleaseUrl(a.url)) ?? null) : null;
    if (match) {
      setGithubUrl(match.url);
      setVerify({ status: "ok", note: `Found ${match.name} on GitHub (${formatBytes(match.size)}, exact match).` });
    }
    setLookup({ state: "done", data, match });
  }

  /** Saves the dropped APK again under the chosen name, ready to attach on GitHub. */
  function saveNamedCopy() {
    if (!file || !chosenName) return;
    const href = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = href;
    a.download = chosenName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
  }

  async function saveGithubRelease() {
    const cleanUrl = githubUrl.trim();
    if (!isGithubReleaseUrl(cleanUrl)) {
      toast.error("Enter a valid GitHub Releases .apk URL first.");
      return;
    }
    await saveReleaseRecord(cleanUrl, "saved");
  }

  async function startSupabaseUpload() {
    if (!file || !info) return;
    const sb = supabaseBrowser();
    const { data } = (await sb?.auth.getSession()) ?? { data: { session: null } };
    if (!data.session) return toast.error("Session expired. Sign in again.");
    const objectName = normalizeApkAssetName(info.versionName);
    setStage("uploading");
    upload.current = new Upload(file, {
      endpoint: `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/upload/resumable`,
      retryDelays: [0, 2000, 5000, 10000],
      headers: { authorization: `Bearer ${data.session.access_token}`, "x-upsert": "false" },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: 6 * 1024 * 1024, // Supabase requires 6 MB chunks
      metadata: { bucketName: "apk-releases", objectName, contentType: "application/vnd.android.package-archive", cacheControl: "3600" },
      onProgress: (sent, total) => setProgress(Math.round((sent / total) * 100)),
      onError: (err) => {
        toast.error(`Upload failed: ${err.message}`);
        setStage("ready");
      },
      onSuccess: () => {
        void saveReleaseRecord(objectName, "uploaded");
      },
    });
    const previous = await upload.current.findPreviousUploads();
    if (previous[0]) upload.current.resumeFromPreviousUpload(previous[0]);
    upload.current.start();
  }

  const blocked = issues.errors.length > 0;
  const tag = info ? normalizeGithubTag(info.versionName) : "";
  const assetName = info ? normalizeApkAssetName(info.versionName) : "";
  const chosenName = sanitizeApkFileName(fileName) || assetName;
  const ghEditUrl = tag ? `https://github.com/${DEFAULT_GITHUB_REPO}/releases/edit/${encodeURIComponent(tag)}` : "";
  const releaseOnGithub = lookup.data?.exists ?? false;
  const ghNewUrl = info
    ? `https://github.com/${DEFAULT_GITHUB_REPO}/releases/new?tag=${encodeURIComponent(tag)}&title=${encodeURIComponent(`NOTtEodo ${info.versionName}`)}${channel === "beta" ? "&prerelease=1" : ""}${notes ? `&body=${encodeURIComponent(notes)}` : ""}`
    : "";
  const ghCliCmd = file && info
    ? releaseOnGithub
      ? `gh release upload ${tag} "${chosenName}" --repo ${DEFAULT_GITHUB_REPO}`
      : `gh release create ${tag} "${chosenName}" --repo ${DEFAULT_GITHUB_REPO} --title "NOTtEodo ${info.versionName}"${channel === "beta" ? " --prerelease" : ""}`
    : "";
  // Once the APK is read, look for it on GitHub straight away (it may already be attached).
  useEffect(() => {
    if (stage === "ready" && host === "github" && info && sha && lookup.state === "idle") void findOnGithub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, host, info, sha, lookup.state]);

  return (
    <div className="stack">
      <label
        className="drop"
        data-over={over}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f) void check(f);
        }}
      >
        <strong>Drop the release APK here</strong>
        <span className="muted">or choose a file. It is checked in your browser before anything is uploaded.</span>
        <input type="file" accept=".apk,application/vnd.android.package-archive" className="sr-only" onChange={(e) => e.target.files?.[0] && void check(e.target.files[0])} />
        <span className="btn btn-ghost" aria-hidden="true">Choose APK</span>
      </label>

      {stage === "checking" && (
        <div className="stack">
          <p className="t-label" style={{ margin: 0 }}>Reading the manifest and hashing</p>
          <div className="progress" role="progressbar" aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
        </div>
      )}

      {info && (
        <div className="tbl-wrap">
          <table className="tbl tbl--kv">
            <tbody>
              <tr><th>Package</th><td className="t-num" style={{ wordBreak: "break-all" }}>{info.packageName}</td></tr>
              <tr><th>Version</th><td className="t-num">{info.versionName} (code {info.versionCode})</td></tr>
              <tr><th>Min SDK</th><td className="t-num">{info.minSdk ?? "?"}</td></tr>
              <tr><th>Signing cert</th><td className="t-num" style={{ wordBreak: "break-all" }}>{info.signingCertSha256 ?? "none found"}</td></tr>
              <tr><th>SHA-256</th><td className="t-num" style={{ wordBreak: "break-all" }}>{sha || "…"}</td></tr>
            </tbody>
          </table>
        </div>
      )}
      {issues.errors.map((e) => (
        <p key={e} role="alert" style={{ color: "var(--c-error)", margin: 0 }}>✕ {e}</p>
      ))}
      {issues.warnings.map((w) => (
        <p key={w} style={{ color: "var(--c-bronze)", margin: 0 }}>! {w}</p>
      ))}

      {info && !blocked && (stage === "ready" || stage === "uploading" || stage === "paused") && (
        <div className="stack">
          <div className="form-grid">
            <label className="field">
              Channel
              <select className="input" value={channel} onChange={(e) => setChannel(e.target.value as "stable" | "beta")}>
                <option value="stable">Stable</option>
                <option value="beta">Beta</option>
              </select>
            </label>
            <label className="field">
              Release poster
              <select className="input" value={poster} onChange={(e) => setPoster(e.target.value)}>
                <option value="">None</option>
                {posters.map((p) => (
                  <option key={p.id} value={p.id}>{p.title} ({p.id})</option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            Release notes (one change per line)
            <textarea className="input" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          {info && (
            <button
              type="button"
              className="btn btn-ghost"
              style={{ justifySelf: "start" }}
              disabled={drafting}
              onClick={async () => {
                setDrafting(true);
                const r = await draftReleaseNotes(normalizeGithubTag(info.versionName), `NOTtEodo ${info.versionName}`);
                setDrafting(false);
                if (r.ok) setNotes(String(r.data));
                else toast.error(r.message ?? "Could not draft the notes.");
              }}
            >
              {drafting ? "Reading the commits…" : "Write notes with AI from the commits"}
            </button>
          )}
          {notes && (
            <div className="card pad">
              <p className="mono-cap" style={{ margin: 0 }}>Preview</p>
              {notes.split("\n").filter(Boolean).map((l, i) => <p key={i} style={{ margin: "6px 0" }}>{l.replace(/^[-*]\s*/, "· ")}</p>)}
            </div>
          )}
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }} role="tablist" aria-label="APK hosting">
            <button
              type="button"
              role="tab"
              aria-selected={host === "github"}
              className={`chip${host === "github" ? " is-active" : ""}`}
              onClick={() => setHost("github")}
              disabled={stage === "uploading" || stage === "paused"}
            >
              GitHub Releases ($0 · unlimited)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={host === "supabase"}
              className={`chip${host === "supabase" ? " is-active" : ""}`}
              onClick={() => setHost("supabase")}
              disabled={stage === "uploading" || stage === "paused"}
            >
              Supabase Storage (legacy ≤ 50 MB)
            </button>
          </div>

          {host === "github" ? (
            <div className="card pad stack">
              <p className="mono-cap" style={{ margin: 0 }}>GitHub Releases delivery</p>
              <p className="muted" style={{ margin: 0 }}>
                Visitors download straight from GitHub (free, no size or bandwidth limit). Three steps, then save the draft and publish it below.
              </p>

              <ol className="gh-steps">
                <li>
                  <strong>Name the file visitors get.</strong>
                  <label className="field" style={{ marginTop: 8 }}>
                    File name
                    <input
                      className="input t-num"
                      value={fileName}
                      spellCheck={false}
                      onChange={(e) => setFileName(e.target.value)}
                      onBlur={() => setFileName(chosenName)}
                      placeholder={assetName}
                    />
                  </label>
                  <p className="t-label" style={{ margin: "6px 0 0" }}>
                    Saved as <code>{chosenName}</code>. GitHub keeps a file&rsquo;s own name, so attach a copy with this name.
                  </p>
                  <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                    <button type="button" className="btn btn-ghost" onClick={saveNamedCopy}>
                      Save a copy as {chosenName}
                    </button>
                    {fileName !== assetName && (
                      <button type="button" className="btn btn-quiet" onClick={() => setFileName(assetName)}>
                        Reset to {assetName}
                      </button>
                    )}
                  </div>
                </li>
                <li>
                  <strong>{releaseOnGithub ? `Attach it to release ${tag} on GitHub.` : `Create release ${tag} on GitHub and attach it.`}</strong>
                  <p className="muted" style={{ margin: "6px 0 0" }}>
                    {releaseOnGithub
                      ? <>Open the release, choose <em>Edit</em>, drag <code>{chosenName}</code> into &ldquo;Attach binaries&rdquo;, wait for it to finish uploading, then <em>Update release</em>.</>
                      : <>Drag <code>{chosenName}</code> into &ldquo;Attach binaries&rdquo;, wait for it to finish uploading, then <em>Publish release</em> (not a draft: visitors can&rsquo;t download from a draft).</>}
                  </p>
                  <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                    <a className="btn btn-ghost" href={releaseOnGithub ? ghEditUrl : ghNewUrl} target="_blank" rel="noopener noreferrer">
                      {releaseOnGithub ? `Edit release ${tag} on GitHub` : `Create release ${tag} on GitHub`}
                    </a>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={async () => {
                        await navigator.clipboard.writeText(ghCliCmd);
                        toast.success("gh CLI command copied");
                      }}
                    >
                      Copy gh CLI command
                    </button>
                  </div>
                </li>
                <li>
                  <strong>Find it on GitHub.</strong>
                  <p className="muted" style={{ margin: "6px 0 0" }}>The APK is matched by its exact size, so it is found whatever it is called.</p>
                  <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                    <button type="button" className="btn btn-ghost" onClick={() => void findOnGithub()} disabled={lookup.state === "checking"}>
                      {lookup.state === "checking" ? "Looking on GitHub…" : lookup.state === "idle" ? "Find the APK on GitHub" : "Check again"}
                    </button>
                  </div>
                  {lookup.state === "error" && <p role="alert" style={{ color: "var(--c-bronze)", margin: "8px 0 0" }}>! {lookup.note}</p>}
                  {lookup.state === "done" && lookup.data && (
                    <p role={lookup.match ? "status" : "alert"} style={{ color: lookup.match ? "var(--c-ink)" : "var(--c-bronze)", margin: "8px 0 0" }}>
                      {!lookup.data.exists
                        ? `! There is no release ${tag} on GitHub yet. Do step 2, then check again.`
                        : lookup.data.draft
                          ? `! Release ${tag} is still a draft on GitHub. Publish it there (visitors can't download from a draft), then check again.`
                          : lookup.data.apks.length === 0
                            ? `! Release ${tag} is on GitHub, but no APK is attached yet. Attach ${chosenName}, then check again.`
                            : !lookup.match
                              ? `! None of the APKs on ${tag} (${lookup.data.apks.map((x) => `${x.name}, ${formatBytes(x.size)}`).join("; ")}) is this file (${formatBytes(file?.size ?? 0)}). Attach this exact APK.`
                              : lookup.match.name === chosenName
                                ? `✓ Found ${lookup.match.name} (${formatBytes(lookup.match.size)}, exact match). Visitors will get it under this name.`
                                : `✓ Found it on GitHub as ${lookup.match.name} (exact match), and visitors will get that name. For ${chosenName} instead, delete that file from the release, attach the renamed copy and check again.`}
                    </p>
                  )}
                </li>
              </ol>

              <details className="gh-advanced">
                <summary>Advanced: set the download link by hand</summary>
                <label className="field" style={{ marginTop: 10 }}>
                  GitHub Release APK URL
                  <input
                    className="input t-num"
                    type="url"
                    value={githubUrl}
                    onChange={(e) => {
                      setGithubUrl(e.target.value);
                      setVerify({ status: "idle" });
                    }}
                    placeholder={`https://github.com/${DEFAULT_GITHUB_REPO}/releases/download/${tag}/${chosenName}`}
                  />
                </label>
                <button type="button" className="btn btn-ghost" style={{ marginTop: 8 }} onClick={() => void verifyAsset()} disabled={verify.status === "checking"}>
                  {verify.status === "checking" ? "Checking GitHub…" : "Verify URL"}
                </button>
              </details>
              {verify.status !== "idle" && verify.note && !(lookup.state === "done" && lookup.match) && (
                <p
                  role={verify.status === "warn" ? "alert" : "status"}
                  style={{ color: verify.status === "warn" ? "var(--c-bronze)" : "var(--c-ink)", margin: 0 }}
                >
                  {verify.status === "ok" ? "✓ " : "! "}
                  {verify.note}
                </p>
              )}
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void saveGithubRelease()}
                  disabled={!isGithubReleaseUrl(githubUrl.trim()) || verify.status !== "ok"}
                  title={verify.status !== "ok" ? "Find the APK on GitHub first" : undefined}
                >
                  Save {info.versionName} draft
                </button>
              </div>
            </div>
          ) : (
            <>
              {stage !== "ready" && (
                <div className="progress" role="progressbar" aria-valuenow={progress} aria-label="Upload progress"><span style={{ width: `${progress}%` }} /></div>
              )}
              <div className="row">
                {stage === "ready" && <button className="btn" onClick={startSupabaseUpload}>Upload {info.versionName}</button>}
                {stage === "uploading" && (
                  <button className="btn btn-ghost" onClick={() => { void upload.current?.abort(); setStage("paused"); }}>Pause ({progress}%)</button>
                )}
                {stage === "paused" && <button className="btn" onClick={() => { upload.current?.start(); setStage("uploading"); }}>Resume ({progress}%)</button>}
              </div>
            </>
          )}
        </div>
      )}
      {stage === "saving" && <p className="t-label">Recording the release</p>}
    </div>
  );
}
