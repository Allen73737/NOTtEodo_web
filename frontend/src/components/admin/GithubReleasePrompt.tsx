"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { toast } from "sonner";
import { releaseFromGithub } from "@/app/admin/actions";
import { formatBytes } from "@/lib/format";

/**
 * Opens on any admin page when the newest release on GitHub is not on the website yet, so a
 * release published straight on GitHub only needs one click here to reach the download buttons.
 * "Not now" hides it for this tab's session; it comes back next time until it is released.
 */
export function GithubReleasePrompt({ tag, name, apk, size, page }: { tag: string; name: string; apk: string; size: number; page: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const key = `nt-gh-later:${tag}`;

  useEffect(() => {
    if (sessionStorage.getItem(key)) return;
    ref.current?.showModal();
  }, [key]);

  return (
    <dialog ref={ref} className="gh-prompt" aria-labelledby="gh-prompt-title" onCancel={() => sessionStorage.setItem(key, "1")}>
      <p className="mono-cap">New on GitHub</p>
      <h2 id="gh-prompt-title" className="t-h3">{name} is published on GitHub</h2>
      <p className="muted">
        <a href={page} target="_blank" rel="noopener noreferrer">{apk}</a> · {formatBytes(size)}. It isn&rsquo;t on the website yet. Release it, and every
        download button on the site serves this version from now on.
      </p>
      <p className="t-label muted">The APK is checked first: package name, a higher version code and the signing certificate.</p>
      <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={pending}
          onClick={() => {
            sessionStorage.setItem(key, "1");
            ref.current?.close();
          }}
        >
          Not now
        </button>
        <button
          type="button"
          className="btn"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await releaseFromGithub(tag);
              if (!r.ok) {
                toast.error(r.message ?? "Could not release it.");
                return;
              }
              toast.success(r.message ?? "Released.");
              ref.current?.close();
              router.refresh();
            })
          }
        >
          {pending ? "Checking the APK…" : "Release on website"}
        </button>
      </div>
    </dialog>
  );
}
