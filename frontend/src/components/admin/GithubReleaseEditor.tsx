"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { draftReleaseNotes, updateGithubRelease, updateRelease } from "@/app/admin/actions";

/**
 * Edit a release's notes from the admin panel; the admin AI can draft them from the commits.
 * With a GitHub release id it also renames that release on GitHub; without one it edits only the
 * website's copy of the notes (siteReleaseId).
 */
export function GithubReleaseEditor({ id, tag, name, body, siteReleaseId, label = "Edit" }: { id?: number; tag: string; name: string; body: string; siteReleaseId?: string; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(name);
  const [notes, setNotes] = useState(body);
  const [saving, save] = useTransition();
  const [drafting, draft] = useTransition();
  const router = useRouter();

  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog ref={ref} className="gh-prompt" aria-label={id ? `Edit ${name} on GitHub` : `Release notes for ${name}`} data-no-autosave>
        <p className="mono-cap">{id ? "Edit on GitHub" : "Release notes on the website"} · {tag}</p>
        {id && (
          <label className="field">
            Name
            <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </label>
        )}
        <label className="field">
          Release notes (Markdown){id && siteReleaseId ? ", also updated on the website" : ""}
          <textarea className="input" rows={10} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <div className="row" style={{ gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={drafting || saving}
            onClick={() =>
              draft(async () => {
                const r = await draftReleaseNotes(tag, title);
                if (r.ok) setNotes(String(r.data));
                else toast.error(r.message ?? "Could not draft the notes.");
              })
            }
          >
            {drafting ? "Reading the commits…" : "Write with AI"}
          </button>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()}>
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              disabled={saving || drafting || !title.trim()}
              onClick={() =>
                save(async () => {
                  const r = id
                    ? await updateGithubRelease(id, { name: title, body: notes, siteReleaseId })
                    : siteReleaseId
                      ? await updateRelease(siteReleaseId, { release_notes_md: notes })
                      : { ok: false, message: "Nothing to save to." };
                  if (!r.ok) {
                    toast.error(r.message ?? "Could not save.");
                    return;
                  }
                  toast.success(r.message ?? "Saved.");
                  ref.current?.close();
                  router.refresh();
                })
              }
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
