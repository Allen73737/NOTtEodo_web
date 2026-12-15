"use client";

import { useEffect, useRef, useState } from "react";
import { env } from "@/lib/env";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Continue with Google.
 *
 * With NEXT_PUBLIC_GOOGLE_CLIENT_ID set (the same web client the app uses), sign-in happens on this
 * site: Google's own button opens Google's account chooser for NOTtEodo, hands back an ID token,
 * and Supabase signs in with it (signInWithIdToken, as the app does). The visitor never passes
 * through the Supabase domain, so Google names NOTtEodo, not a supabase.co address.
 * The client needs this site's address under "Authorized JavaScript origins" in Google Cloud.
 *
 * Without it, or if Google's script cannot load, it falls back to the redirect through Supabase.
 */
type GoogleId = {
  initialize: (o: Record<string, unknown>) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

let gsi: Promise<GoogleId> | null = null;
function loadGsi(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  gsi ??= new Promise<GoogleId>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error("gsi")));
    s.onerror = () => {
      gsi = null;
      reject(new Error("gsi"));
    };
    document.head.appendChild(s);
  });
  return gsi;
}

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function RedirectButton({ next }: { next: string }) {
  const sb = supabaseBrowser();
  return (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={() =>
        sb?.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
        })
      }
    >
      Continue with Google
    </button>
  );
}

export function GoogleSignIn({ next, onSignedIn }: { next: string; onSignedIn: () => void | Promise<void> }) {
  const clientId = env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onSignedIn);
  done.current = onSignedIn;
  const [failed, setFailed] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!clientId) return;
    let live = true;
    (async () => {
      // The raw nonce goes to Supabase, its hash to Google; Supabase checks the token carries it.
      const raw = `${crypto.randomUUID()}${crypto.randomUUID()}`;
      const hashed = await sha256Hex(raw);
      const id = await loadGsi();
      const el = box.current;
      if (!live || !el) return;
      id.initialize({
        client_id: clientId,
        nonce: hashed,
        context: "signin",
        ux_mode: "popup",
        itp_support: true,
        use_fedcm_for_button: true,
        callback: async (r: { credential?: string }) => {
          const sb = supabaseBrowser();
          if (!sb || !r.credential) return setErr("Google didn't send a sign-in. Try again.");
          setErr(null);
          const { error } = await sb.auth.signInWithIdToken({ provider: "google", token: r.credential, nonce: raw });
          if (error) return setErr("Google sign-in didn't go through. Try again, or use your email.");
          await done.current();
        },
      });
      const dark = document.documentElement.dataset.mode === "dark";
      id.renderButton(el, {
        type: "standard",
        theme: dark ? "filled_black" : "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        logo_alignment: "center",
        width: Math.max(200, Math.min(400, Math.round(el.clientWidth))),
      });
    })().catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [clientId]);

  if (!clientId || failed) return <RedirectButton next={next} />;
  return (
    <>
      <div ref={box} className="gsi-box" />
      {err && (
        <p role="alert" style={{ color: "var(--c-error)", margin: 0 }}>
          {err}
        </p>
      )}
    </>
  );
}
