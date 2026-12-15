"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * Form memory: what someone types is kept on their device until they send it.
 *
 * Every text field, text area, dropdown and checkbox on the site and in the admin is saved to
 * localStorage as it changes (per page and per field). Coming back to the page, after a refresh,
 * a closed tab or a visit elsewhere, puts it all back, with a note and a way to discard it.
 * Sending the form clears its draft; drafts also expire after two weeks.
 *
 * Never kept: passwords, one-time codes, card details, anything named like a key, token or secret,
 * hidden and file inputs, search boxes, and anything inside [data-no-autosave].
 * Values are written through the native setters and announced with input/change events, so React's
 * controlled fields take them up like typing.
 */
const PREFIX = "nt-draft:";
const TTL = 14 * 24 * 60 * 60 * 1000;
const SKIP_TYPES = new Set(["password", "hidden", "file", "submit", "button", "reset", "image", "search"]);
const SENSITIVE = /pass(word|phrase)?|secret|token|api[-_ ]?key|otp|one-time|cvc|cvv|card|iban|ssn|private/i;

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Draft = { v: string; t: number };

function eligible(el: Element): el is Field {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return false;
  if (el.disabled || (el instanceof HTMLInputElement && el.readOnly) || (el instanceof HTMLTextAreaElement && el.readOnly)) return false;
  if (el instanceof HTMLInputElement && SKIP_TYPES.has(el.type)) return false;
  const ac = el.getAttribute("autocomplete") ?? "";
  if (/one-time-code|cc-|password/.test(ac)) return false;
  if (el.getAttribute("role") === "combobox") return false;
  if (el.closest("[data-no-autosave], [cmdk-root], [aria-modal='true'][role='dialog'] [cmdk-input]")) return false;
  const hint = [el.name, el.id, el.getAttribute("aria-label"), el.getAttribute("placeholder"), el.labels?.[0]?.textContent].join(" ");
  return !SENSITIVE.test(hint);
}

/** A stable name for a field on this page: its form's place on the page, then name or label. */
function keyOf(el: Field, path: string): string {
  const forms = [...document.forms];
  const form = el.form;
  const formKey = form ? form.id || form.getAttribute("name") || `f${forms.indexOf(form)}` : "page";
  const label = el.labels?.[0]?.textContent?.trim().replace(/\s+/g, " ").slice(0, 60);
  let field = el.name || label || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "";
  if (el instanceof HTMLInputElement && el.type === "radio") field = `radio:${el.name}`;
  if (!field) {
    const scope = form ?? document;
    field = `${el.tagName.toLowerCase()}#${[...scope.querySelectorAll("input, textarea, select")].indexOf(el)}`;
  }
  return `${PREFIX}${path}|${formKey}|${field}`;
}

function read(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    if (Date.now() - d.t > TTL) {
      localStorage.removeItem(key);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

function valueOf(el: Field): string {
  if (el instanceof HTMLInputElement && el.type === "checkbox") return el.checked ? "1" : "0";
  if (el instanceof HTMLInputElement && el.type === "radio") {
    const group = el.form ? el.form.querySelectorAll<HTMLInputElement>(`input[type=radio][name="${CSS.escape(el.name)}"]`) : [el];
    return [...group].find((r) => r.checked)?.value ?? "";
  }
  return el.value;
}

/** Puts a value back the way typing would, so React state follows. */
function setValue(el: Field, v: string) {
  if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
    if (el.type === "checkbox") {
      if ((v === "1") !== el.checked) el.click();
    } else {
      const group = el.form ? el.form.querySelectorAll<HTMLInputElement>(`input[type=radio][name="${CSS.escape(el.name)}"]`) : [el];
      const target = [...group].find((r) => r.value === v);
      if (target && !target.checked) target.click();
    }
    return;
  }
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

export function FormMemory() {
  const path = usePathname();
  const [saved, setSaved] = useState(false);
  const hide = useRef(0);

  useEffect(() => {
    let alive = true;
    const seen = new WeakSet<Element>();
    const restored: { el: Field; key: string; before: string }[] = [];
    let noted = false;
    const timers = new Map<string, number>();
    let restoring = false;

    const restoreAll = () => {
      if (!alive) return;
      let count = 0;
      restoring = true;
      for (const el of document.querySelectorAll("input, textarea, select")) {
        if (seen.has(el) || !eligible(el)) continue;
        seen.add(el);
        if (el instanceof HTMLInputElement && el.type === "radio" && restored.some((r) => r.el instanceof HTMLInputElement && r.el.name === el.name)) continue;
        const key = keyOf(el, path);
        const d = read(key);
        if (!d) continue;
        const now = valueOf(el);
        if (d.v === now) {
          localStorage.removeItem(key);
          continue;
        }
        restored.push({ el, key, before: now });
        setValue(el, d.v);
        count++;
      }
      restoring = false;
      if (count && !noted) {
        noted = true;
        toast("Restored what you were typing", {
          description: "It was kept on this device.",
          action: {
            label: "Discard",
            onClick: () => {
              for (const r of restored) {
                localStorage.removeItem(r.key);
                setValue(r.el, r.before);
                localStorage.removeItem(r.key);
              }
            },
          },
        });
      }
    };

    const onEdit = (e: Event) => {
      const el = e.target as Element;
      if (restoring || !e.isTrusted || !eligible(el)) return;
      const key = keyOf(el, path);
      clearTimeout(timers.get(key));
      timers.set(
        key,
        window.setTimeout(() => {
          try {
            const v = valueOf(el);
            const fresh = !(el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) && v.trim() === "";
            if (fresh) localStorage.removeItem(key);
            else localStorage.setItem(key, JSON.stringify({ v, t: Date.now() } satisfies Draft));
            setSaved(true);
            clearTimeout(hide.current);
            hide.current = window.setTimeout(() => setSaved(false), 1600);
          } catch {
            /* storage full or blocked: typing still works, it just isn't kept */
          }
        }, 350),
      );
    };

    const onSubmit = (e: Event) => {
      const form = e.target as HTMLFormElement;
      // Cleared just after sending, once the page's own handler has read the fields.
      window.setTimeout(() => {
        for (const el of form.querySelectorAll("input, textarea, select")) {
          if (!eligible(el)) continue;
          const key = keyOf(el, path);
          clearTimeout(timers.get(key));
          localStorage.removeItem(key);
        }
      }, 0);
    };

    // Tidy drafts that have run out.
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k?.startsWith(PREFIX)) read(k);
      }
    } catch {
      /* storage blocked */
    }

    let pending = 0;
    const schedule = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        restoreAll();
      });
    };
    // Fields that appear later (a form that opens, a step that unlocks) are restored when they do.
    const mo = new MutationObserver(schedule);
    const first = window.setTimeout(() => {
      restoreAll();
      mo.observe(document.body, { childList: true, subtree: true });
    }, 120);

    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      alive = false;
      clearTimeout(first);
      cancelAnimationFrame(pending);
      mo.disconnect();
      timers.forEach((t) => clearTimeout(t));
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, [path]);

  return (
    <div className="draft-pill no-print" data-on={saved} role="status" aria-live="polite">
      {saved ? "Draft kept on this device" : ""}
    </div>
  );
}
