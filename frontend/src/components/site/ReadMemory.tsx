"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** localStorage key: { [path]: { p: furthest share read 0..1, y: last scroll position, at: ms } } */
const KEY = "nt-read";
type Entry = { p: number; y: number; at: number };

export function readMemory(): Record<string, Entry> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Entry>;
  } catch {
    return {};
  }
}

/**
 * Quietly remembers how far down a long page you read (for ReadBadge on /guides)
 * without showing any scroll-restore notification pill. Stays in this browser (see /cookies).
 */
export function ReadMemory() {
  const path = usePathname();

  useEffect(() => {
    let raf = 0;
    let saveTimer = 0;
    const save = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (max <= 0) return;
      const next = readMemory();
      const prev = next[path];
      next[path] = { p: Math.max(prev?.p ?? 0, scrollY / max), y: scrollY, at: Date.now() };
      // Keep the 40 most recent pages.
      const keep = Object.entries(next)
        .sort((a, b) => b[1].at - a[1].at)
        .slice(0, 40);
      try {
        localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep)));
      } catch {
        /* storage full or blocked */
      }
    };
    const on = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          clearTimeout(saveTimer);
          saveTimer = window.setTimeout(save, 400);
        });
    };
    addEventListener("scroll", on, { passive: true });
    addEventListener("pagehide", save);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(saveTimer);
      removeEventListener("scroll", on);
      removeEventListener("pagehide", save);
    };
  }, [path]);

  return null;
}

/** "2 of 3 read" over the guides list, and a mark on each card you've read. */
export function ReadBadge({ paths, mode }: { paths: string[]; mode: "count" | "one" }) {
  const [mem, setMem] = useState<Record<string, Entry> | null>(null);
  useEffect(() => setMem(readMemory()), []);
  if (!mem) return null;
  const share = (p: string) => mem[p]?.p ?? 0;
  if (mode === "count") {
    const done = paths.filter((p) => share(p) >= 0.9).length;
    if (!paths.some((p) => share(p) > 0)) return null;
    return (
      <p className="read-count t-label">
        <span className="t-num">{done}</span> of <span className="t-num">{paths.length}</span> read
      </p>
    );
  }
  const s = share(paths[0]!);
  if (s <= 0.05) return null;
  return <span className={`read-mark t-label${s >= 0.9 ? " is-done" : ""}`}>{s >= 0.9 ? "Read" : `${Math.round(s * 100)}% read`}</span>;
}
