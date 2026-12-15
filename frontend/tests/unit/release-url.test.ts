import { describe, expect, it } from "vitest";
import {
  buildGithubReleaseAssetUrl,
  DEFAULT_GITHUB_REPO,
  isGithubReleaseUrl,
  isSupabaseApkPath,
  isValidReleaseFilePath,
  normalizeApkAssetName,
  normalizeGithubTag,
  resolveDownloadTarget,
  sanitizeApkFileName,
} from "@/lib/release-url";

describe("release-url", () => {
  it("builds standard GitHub release URLs from versionName", () => {
    expect(DEFAULT_GITHUB_REPO).toBe("Allen73737/NOTtEodo");
    expect(
      buildGithubReleaseAssetUrl(
        DEFAULT_GITHUB_REPO,
        normalizeGithubTag("1.2.3+4"),
        normalizeApkAssetName("1.2.3+4"),
      ),
    ).toBe("https://github.com/Allen73737/NOTtEodo/releases/download/v1.2.3+4/NOTtEodo-1.2.3+4.apk");
  });

  it("accepts GitHub Release APK URLs and legacy Supabase filenames", () => {
    const gh = "https://github.com/Allen73737/NOTtEodo/releases/download/v1.2.0-beta.1/NOTtEodo-1.2.0-beta.1.apk";
    expect(isGithubReleaseUrl(gh)).toBe(true);
    expect(isSupabaseApkPath(gh)).toBe(false);
    expect(isValidReleaseFilePath(gh)).toBe(true);
    expect(isValidReleaseFilePath("NOTtEodo-1.2.0.apk")).toBe(true);
    expect(isSupabaseApkPath("NOTtEodo-1.2.0.apk")).toBe(true);
  });

  it("rejects non-GitHub hosts, non-release GitHub paths, and non-APK extensions", () => {
    for (const bad of [
      "https://evil.example/releases/download/v1.0.0/NOTtEodo-1.0.0.apk",
      "https://github.com/Allen73737/NOTtEodo/blob/main/NOTtEodo-1.0.0.apk",
      "https://github.com/Allen73737/NOTtEodo/releases/download/v1.0.0/notes.txt",
      "http://github.com/Allen73737/NOTtEodo/releases/download/v1.0.0/NOTtEodo-1.0.0.apk",
      "https://github.com/Allen73737/NOTtEodo/releases/download/v1.0.0/NOTtEodo-1.0.0.apk?raw=1",
      "javascript:alert(1)",
      "../NOTtEodo-1.0.0.apk",
    ]) {
      expect(isValidReleaseFilePath(bad), bad).toBe(false);
    }
  });

  it("resolves download targets directly for GitHub or via Supabase public bucket", () => {
    const gh = "https://github.com/Allen73737/NOTtEodo/releases/download/v1.2.0/app-arm64-v8a-release.apk";
    expect(resolveDownloadTarget(gh, "https://proj.supabase.co")).toBe(gh);
    expect(resolveDownloadTarget("NOTtEodo-1.2.0.apk", "https://proj.supabase.co/")).toBe(
      "https://proj.supabase.co/storage/v1/object/public/apk-releases/NOTtEodo-1.2.0.apk",
    );
    expect(resolveDownloadTarget("https://evil.example/x.apk", "https://proj.supabase.co")).toBe("");
  });
});

describe("sanitizeApkFileName", () => {
  it("keeps a clean name and adds .apk once", () => {
    expect(sanitizeApkFileName("NOTtEodo-1.0.0")).toBe("NOTtEodo-1.0.0.apk");
    expect(sanitizeApkFileName("NOTtEodo-1.0.0.APK")).toBe("NOTtEodo-1.0.0.apk");
  });
  it("turns spaces and odd characters into dashes, as a GitHub-safe name", () => {
    expect(sanitizeApkFileName("  NOTtEodo Beta (final) ")).toBe("NOTtEodo-Beta-final.apk");
    expect(isGithubReleaseUrl(buildGithubReleaseAssetUrl(DEFAULT_GITHUB_REPO, "v1.0.0", sanitizeApkFileName("My App #2")))).toBe(true);
  });
  it("gives an empty name for nothing usable", () => {
    expect(sanitizeApkFileName("   ")).toBe("");
    expect(sanitizeApkFileName(".apk")).toBe("");
  });
});
