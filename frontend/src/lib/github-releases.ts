import "server-only";
import { DEFAULT_GITHUB_REPO } from "@/lib/release-url";

export type GithubReleaseAsset = { name: string; size: number; downloads: number; url: string };
export type GithubRelease = {
  id: number;
  tag: string;
  body: string;
  name: string;
  draft: boolean;
  prerelease: boolean;
  publishedAt: string | null;
  page: string;
  apks: GithubReleaseAsset[];
};

/**
 * Every release on the site's GitHub repo, newest first, with the APKs attached to each and
 * GitHub's own download count. Public API (GITHUB_TOKEN, optional and read-only, lifts the rate
 * limit and also shows drafts). Returns null when GitHub can't be reached, so the page still renders.
 */
export async function listGithubReleases(): Promise<GithubRelease[] | null> {
  const token = process.env.GITHUB_TOKEN;
  try {
    const res = await fetch(`https://api.github.com/repos/${DEFAULT_GITHUB_REPO}/releases?per_page=50`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "notteodo-admin", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      next: { revalidate: 60, tags: ["github-releases"] },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as {
      id: number;
      body: string | null;
      tag_name: string;
      name: string | null;
      draft: boolean;
      prerelease: boolean;
      published_at: string | null;
      html_url: string;
      assets: { name: string; size: number; download_count: number; browser_download_url: string }[];
    }[];
    return rows.map((r) => ({
      id: r.id,
      body: r.body ?? "",
      tag: r.tag_name,
      name: r.name || r.tag_name,
      draft: r.draft,
      prerelease: r.prerelease,
      publishedAt: r.published_at,
      page: r.html_url,
      apks: r.assets
        .filter((a) => /\.apk$/i.test(a.name))
        .map((a) => ({ name: a.name, size: a.size, downloads: a.download_count, url: a.browser_download_url })),
    }));
  } catch {
    return null;
  }
}

/**
 * A call to the GitHub API for the site's repo, path starting after /repos/<owner>/<repo>.
 * Editing and deleting releases needs GITHUB_TOKEN with "Contents: read and write" on that repo.
 */
export async function githubApi(path: string, init: RequestInit = {}) {
  const token = process.env.GITHUB_TOKEN;
  return fetch(`https://api.github.com/repos/${DEFAULT_GITHUB_REPO}${path}`, {
    ...init,
    headers: { Accept: "application/vnd.github+json", "User-Agent": "notteodo-admin", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}
