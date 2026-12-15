import { GITHUB_URL } from "@/content/site";

/** Legacy Supabase Storage object name in the `apk-releases` bucket. */
export const SUPABASE_APK_PATH_RE = /^NOTtEodo-[0-9A-Za-z.+-]+\.apk$/;

/** Direct HTTPS asset URL on GitHub Releases (`.../releases/download/<tag>/<file>.apk`). */
export const GITHUB_RELEASE_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/releases\/download\/[A-Za-z0-9._%+-]+\/[A-Za-z0-9._+-]+\.apk$/;

/** `owner/repo` slug derived from `GITHUB_URL`, e.g. `Allen73737/NOTtEodo`. */
export const DEFAULT_GITHUB_REPO = GITHUB_URL.replace(/^https:\/\/github\.com\//, "").replace(/\/+$/, "");

export function isSupabaseApkPath(value: string): boolean {
  return SUPABASE_APK_PATH_RE.test(value);
}

export function isGithubReleaseUrl(value: string): boolean {
  return GITHUB_RELEASE_URL_RE.test(value);
}

export function isValidReleaseFilePath(value: string): boolean {
  return isSupabaseApkPath(value) || isGithubReleaseUrl(value);
}

export function normalizeGithubTag(versionName: string): string {
  const clean = versionName.trim().replace(/[^A-Za-z0-9._+-]/g, "-");
  return clean.startsWith("v") ? clean : `v${clean}`;
}

export function normalizeApkAssetName(versionName: string): string {
  const clean = versionName.trim().replace(/[^0-9A-Za-z.+-]/g, "-");
  return `NOTtEodo-${clean}.apk`;
}

/**
 * A file name visitors get, as GitHub will store it: letters, digits, dot, dash, underscore and plus
 * (anything else, spaces included, becomes a dash), always ending in .apk. Empty input gives "".
 */
export function sanitizeApkFileName(name: string): string {
  const base = name.trim().replace(/\.apk$/i, "").replace(/[^0-9A-Za-z._+-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 96);
  return base ? `${base}.apk` : "";
}

export function buildGithubReleaseAssetUrl(repo: string, tag: string, assetName: string): string {
  const cleanRepo = repo.trim().replace(/^https?:\/\/github\.com\//, "").replace(/^\/+|\/+$/g, "");
  const cleanTag = tag.trim().replace(/^\/+|\/+$/g, "");
  const cleanAsset = assetName.trim().replace(/^\/+|\/+$/g, "");
  return `https://github.com/${cleanRepo}/releases/download/${cleanTag}/${cleanAsset}`;
}

/**
 * Resolves a stored `app_releases.file_path` to its download redirect target:
 * either a direct GitHub Releases HTTPS URL or a public Supabase Storage URL.
 * Returns `""` if the stored value fails validation.
 */
export function resolveDownloadTarget(filePath: string, supabaseUrl: string): string {
  if (isGithubReleaseUrl(filePath)) return filePath;
  if (isSupabaseApkPath(filePath) && supabaseUrl) {
    const base = supabaseUrl.replace(/\/$/, "");
    return `${base}/storage/v1/object/public/apk-releases/${encodeURIComponent(filePath)}`;
  }
  return "";
}
