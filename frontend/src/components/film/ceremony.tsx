"use client";

/**
 * The app's ceremonies (lib/core/widgets/atelier_ceremony_animations.dart, paper_receipt_sheet.dart,
 * sending_animation_overlay.dart), rebuilt for the web with the same timings and curves. Each one is a
 * pure function of t (0..1) so it can be drawn frame by frame, and each has two faces like the app:
 * a dimensional object in Cards, ink on paper in Editorial.
 */
import { Lock, Receipt, ScanLine, ShoppingBag, Stamp, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { haptic, play, type Cue } from "@/lib/sound";
import { useReducedMotion, useView } from "@/lib/prefs";

/* ------------------------------------------------------------ curves (Flutter's, verbatim) */

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const outCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const inCubic = (x: number) => x * x * x;
const outBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
const elasticOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin(((x - 0.1) * 2 * Math.PI) / 0.4) + 1);
function bounceOut(x: number) {
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}

/* ------------------------------------------------------------ one timeline per ceremony */

/** Drives t from 0 to 1 over `ms` with requestAnimationFrame; reduced motion jumps to the end. */
export function useTimeline(initial = 1) {
  const reduced = useReducedMotion();
  const [t, setT] = useState(initial);
  const raf = useRef(0);
  const run = useCallback(
    (ms: number, onFrame?: (t: number) => void) =>
      new Promise<void>((done) => {
        cancelAnimationFrame(raf.current);
        if (reduced) {
          setT(1);
          onFrame?.(1);
          done();
          return;
        }
        const t0 = performance.now();
        const step = (now: number) => {
          const v = clamp((now - t0) / ms);
          setT(v);
          onFrame?.(v);
          if (v < 1) raf.current = requestAnimationFrame(step);
          else done();
        };
        setT(0);
        raf.current = requestAnimationFrame(step);
      }),
    [reduced],
  );
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return [t, run, setT] as const;
}

/** Fires `fn` once when t first passes `at` in the current run. */
function useBeat() {
  const fired = useRef(new Set<string>());
  return useMemo(
    () => ({
      reset: () => fired.current.clear(),
      at: (key: string, t: number, at: number, fn: () => void) => {
        if (t >= at && !fired.current.has(key)) {
          fired.current.add(key);
          fn();
        }
      },
    }),
    [],
  );
}

/* ------------------------------------------------------------ the bill */

const BILL = {
  title: "Thali dinner",
  no: "4F2A9C",
  date: "03 Dec 2026 · 19:42",
  items: [
    { q: 2, name: "Veg thali", amt: 640 },
    { q: 1, name: "Filter coffee", amt: 120 },
    { q: 2, name: "Gulab jamun", amt: 160 },
  ],
  tax: 46,
  shares: [
    { name: "You", badge: "PAID", cleared: true },
    { name: "Asha", badge: "OWES YOU", cleared: false },
    { name: "Rohan", badge: "SETTLED", cleared: true },
  ],
};
const subtotal = BILL.items.reduce((s, i) => s + i.amt, 0);
const total = subtotal + BILL.tax;
const each = Math.round(total / BILL.shares.length);
const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** A seeded thermal barcode, the same every render. */
function useBars(seed: number) {
  return useMemo(() => {
    let r = seed;
    const bars: { x: number; w: number }[] = [];
    let x = 0;
    while (x < 236) {
      r = (r * 1664525 + 1013904223) >>> 0;
      const w = 1 + (r % 3);
      if ((r >> 3) % 3 !== 0) bars.push({ x, w });
      x += w + 1 + ((r >> 5) % 2);
    }
    return bars;
  }, [seed]);
}

function Paper({ qr }: { qr?: string }) {
  const bars = useBars(0x4f2a9c);
  return (
    <div className="rcpt__paper">
      <p className="rcpt__brand">NOTtEodo</p>
      <p className="rcpt__sub">SPLIT BILL · #{BILL.no}</p>
      <hr className="rcpt__perf" />
      <dl className="rcpt__meta">
        <div><dt>BILL</dt><dd>{BILL.title.toUpperCase()}</dd></div>
        <div><dt>DATE</dt><dd>{BILL.date.toUpperCase()}</dd></div>
        <div><dt>PAID BY</dt><dd>YOU</dd></div>
        <div><dt>MODE</dt><dd>EQUAL SPLIT</dd></div>
      </dl>
      <hr className="rcpt__perf" />
      <div className="rcpt__row rcpt__row--head"><span>QTY</span><span>DESCRIPTION</span><span>AMT</span></div>
      {BILL.items.map((i) => (
        <div key={i.name} className="rcpt__row"><span>{i.q}x</span><span>{i.name}</span><span>{money(i.amt)}</span></div>
      ))}
      <hr className="rcpt__perf" />
      <div className="rcpt__sum"><span>SUBTOTAL</span><span>{money(subtotal)}</span></div>
      <div className="rcpt__sum"><span>TAX / GST</span><span>{money(BILL.tax)}</span></div>
      <hr className="rcpt__perf rcpt__perf--double" />
      <div className="rcpt__total"><span>TOTAL</span><strong>{money(total)}</strong></div>
      <hr className="rcpt__perf" />
      <p className="rcpt__label">SPLIT SETTLEMENT</p>
      {BILL.shares.map((s) => (
        <div key={s.name} className="rcpt__share">
          <span>{s.name}</span>
          <em className={s.cleared ? "" : "is-due"}>{s.badge}</em>
          <span>{money(each)}</span>
        </div>
      ))}
      {qr && (
        <>
          <hr className="rcpt__perf" />
          <div className="rcpt__qr" aria-hidden="true" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="rcpt__sub">UPI QR · SCAN TO PAY IN THE APP</p>
        </>
      )}
      <svg className="rcpt__bars" viewBox="0 0 236 36" preserveAspectRatio="none" aria-hidden="true">
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={0} width={b.w} height={36} />
        ))}
      </svg>
      <p className="rcpt__sub">THANK YOU · PRIVATE VERIFIED RECEIPT</p>
    </div>
  );
}

/* ------------------------------------------------------------ the ceremonies */

type Kind = "receipt" | "coin" | "stamp" | "seal" | "tag" | "scan";
type Spec = { label: string; verb: string; icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>; ms: number; cue: Cue; impact: number; buzz: number; where: string };

const SPECS: Record<Kind, Spec> = {
  receipt: { label: "Receipt", verb: "Print the bill", icon: Receipt, ms: 1850, cue: "print", impact: 0.86, buzz: 18, where: "Expenses · split a bill" },
  coin: { label: "Ledger", verb: "Log an expense", icon: Wallet, ms: 760, cue: "coin", impact: 0.42, buzz: 14, where: "Expenses · every entry" },
  stamp: { label: "Passport", verb: "Stamp a trip", icon: Stamp, ms: 780, cue: "stamp", impact: 0.36, buzz: 28, where: "Travel · a new trip" },
  seal: { label: "Vault", verb: "Seal a note", icon: Lock, ms: 740, cue: "seal", impact: 0.44, buzz: 30, where: "Journal · the private vault" },
  tag: { label: "Atelier", verb: "Tag a find", icon: ShoppingBag, ms: 760, cue: "seal", impact: 0.3, buzz: 8, where: "Wardrobe and Shopping" },
  scan: { label: "Scanner", verb: "Scan a bill", icon: ScanLine, ms: 980, cue: "scan", impact: 0.78, buzz: 10, where: "Expenses · on-device bill scan" },
};
const ORDER: Kind[] = ["receipt", "coin", "stamp", "seal", "tag", "scan"];

/** The receipt printer: stepped paper feed, crimson print-head line, the cutter's bounce. */
function ReceiptStage({ t, ed, qr, send }: { t: number; ed: boolean; qr?: string; send: number }) {
  const printing = t < 0.999;
  const feedRaw = clamp(t / 0.86);
  // The app's stepper micro-pauses: 12 small hesitations as each line is burned.
  const stepped = feedRaw < 1 ? clamp(feedRaw + Math.sin(feedRaw * 12 * Math.PI * 2) * 0.006, 0.03, 1) : 1;
  const tear = seg(t, 0.86, 1);
  const bounce = tear > 0 && tear < 1 ? Math.sin(tear * Math.PI) * 6 : 0;
  const launch = outCubic(clamp(send / 0.72));
  const check = outBack(seg(send, 0.62, 1));
  return (
    <div className={`rcpt${ed ? " rcpt--ed" : ""}`}>
      <div className="rcpt__head">
        <span className={`rcpt__led${printing ? " is-on" : ""}`} aria-hidden="true" />
        <span className="rcpt__status t-num">{printing && t > 0 ? `THERMAL PRINT · ${Math.round(stepped * 100)}%` : "80MM THERMAL RECEIPT READY"}</span>
        <span className="rcpt__slot" aria-hidden="true">
          {printing && t > 0 && <i className="rcpt__laser" />}
        </span>
      </div>
      <div className={`rcpt__feed${!printing && send === 0 ? " is-done" : ""}`} tabIndex={!printing ? 0 : -1} aria-label="Printed receipt">
        <div
          className="rcpt__sheet"
          style={{
            transform: `translate3d(${launch * 140}px, calc(${(stepped - 1) * 100}% + ${bounce - launch * 220}px), 0) rotate(${-launch * 14}deg) scale(${1 - launch * 0.55})`,
            opacity: 1 - launch,
          }}
        >
          <Paper qr={qr} />
          <span className="rcpt__shade" aria-hidden="true" />
        </div>
      </div>
      {send > 0 && (
        <div className="dispatch" aria-hidden="true">
          <svg viewBox="0 0 120 120" className="dispatch__orbit" style={{ opacity: 1 - launch * 0.6 }}>
            <circle cx="60" cy="60" r={30 + launch * 22} pathLength={1} style={{ strokeDashoffset: 1 - launch }} />
          </svg>
          <span className="dispatch__check" style={{ transform: `scale(${check})`, opacity: clamp(check) }}>
            <svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" pathLength={1} style={{ strokeDashoffset: 1 - clamp(check) }} /></svg>
          </span>
          <span className="dispatch__rule" style={{ transform: `scaleX(${outCubic(clamp(send / 0.82))})` }} />
        </div>
      )}
    </div>
  );
}

function CoinStage({ t, ed }: { t: number; ed: boolean }) {
  const drop = bounceOut(clamp(t / 0.65));
  const spin = (1 - clamp(t / 0.65)) * Math.PI * 3;
  const ring = seg(t, 0.35, 1);
  return (
    <div className={`cer cer--coin${ed ? " cer--ed" : ""}`}>
      <div className="coin">
        {ring > 0 && <span className="coin__ring" style={{ transform: `scale(${1 + ring * 0.65})`, opacity: (1 - ring) * 0.55 }} />}
        <span className="coin__face" style={{ transform: `translateY(${(1 - drop) * -64}px) rotateY(${spin}rad)` }}>
          <b>₹</b>
          <i style={{ opacity: Math.abs(Math.cos(spin)) * 0.6 }} />
        </span>
        <span className="coin__slot" style={{ transform: `scaleX(${0.6 + drop * 0.4})` }} />
      </div>
      <p className="cer__badge">LOGGED</p>
      <p className="cer__amount t-num">{money(Math.round(total * outCubic(seg(t, 0.2, 0.9))))}</p>
      <p className="cer__title">{BILL.title}</p>
      <p className="cer__sub">Recorded cleanly to your ledger</p>
      {ed && <span className="cer__rule" style={{ transform: `scaleX(${outCubic(t)})` }} />}
    </div>
  );
}

const SPLATS = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);

function StampStage({ t, ed }: { t: number; ed: boolean }) {
  const impact = inCubic(clamp(t / 0.36));
  const scale = 2.1 - impact * 1.1;
  const bloom = seg(t, 0.32, 1);
  // The paper takes the blow: a small sink and recoil as the stamp lands.
  const sink = t > 0.34 && t < 0.6 ? Math.sin(seg(t, 0.34, 0.6) * Math.PI) * 3 : 0;
  return (
    <div className={`cer cer--stamp${ed ? " cer--ed" : ""}`}>
      <div className="stampz" style={{ transform: `translateY(${sink}px)` }}>
        <svg className="stampz__ink" viewBox="0 0 200 110" aria-hidden="true">
          {bloom > 0 &&
            SPLATS.map((a, i) => {
              const d = 36 + bloom * 46 + ((i * 7) % 5);
              return <circle key={i} cx={100 + Math.cos(a) * d} cy={55 + Math.sin(a) * d * 0.65} r={(1 - bloom) * 3.5 + 1} opacity={(1 - bloom) * 0.55} />;
            })}
        </svg>
        <div className="stampz__mark" style={{ transform: `rotate(-6.3deg) scale(${scale})`, opacity: clamp(0.25 + impact * 0.75) }}>
          <span className="stampz__kicker">NOTtEodo · APPROVED</span>
          <span className="stampz__dest">GOA · DEC 2026</span>
          <span className="stampz__grain" aria-hidden="true" />
        </div>
      </div>
      <p className="cer__sub">Itinerary stamped cleanly</p>
      {ed && <span className="cer__rule" style={{ transform: `scaleX(${outCubic(t)})` }} />}
    </div>
  );
}

function SealStage({ t, ed }: { t: number; ed: boolean }) {
  const wax = outCubic(clamp(t / 0.55));
  const press = outBack(seg(t, 0.25, 0.8));
  // The brass signet comes down, presses at ~0.44 and lifts away again.
  const down = t < 0.44 ? outCubic(t / 0.44) : 1 - outCubic(seg(t, 0.5, 0.95));
  const squash = t > 0.4 && t < 0.62 ? Math.sin(seg(t, 0.4, 0.62) * Math.PI) : 0;
  return (
    <div className={`cer cer--seal${ed ? " cer--ed" : ""}`}>
      <div className="sealz">
        {!ed && (
          <span className="sealz__signet" style={{ transform: `translate(-50%, ${-96 + down * 70}px)`, opacity: clamp(down * 1.4) }} aria-hidden="true">
            <i />
          </span>
        )}
        <span className="sealz__wax" style={{ transform: `scale(${(0.35 + wax * 0.65) * (1 + squash * 0.06)}, ${(0.35 + wax * 0.65) * (1 - squash * 0.05)})` }}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <path d="M50 3c9 0 13 6 21 8s16 2 20 10-1 14 2 22 7 14 3 22-12 8-17 14-7 16-17 17-15-6-23-7-17 3-23-4-2-15-6-22S-3 50 3 42s9-9 12-16 4-15 13-18 13-5 22-5z" />
          </svg>
        </span>
        <span className="sealz__press" style={{ transform: `scale(${1.5 - press * 0.5})`, opacity: clamp(press) }}>
          <b>N</b>
        </span>
      </div>
      <p className="cer__badge">SEALED</p>
      <p className="cer__title">Thursday, a private page</p>
      <p className="cer__sub">Secured inside your private archive</p>
      {ed && <span className="cer__rule" style={{ transform: `scaleX(${outCubic(t)})` }} />}
    </div>
  );
}

function TagStage({ t, ed }: { t: number; ed: boolean }) {
  const swing = Math.sin(t * Math.PI * 4) * Math.exp(-t * 2.5) * 0.24;
  const drop = (1 - outBack(clamp(t / 0.45))) * -18;
  return (
    <div className={`cer cer--tag${ed ? " cer--ed" : ""}`}>
      <div className="tagz" style={{ transform: `translateY(${drop}px) rotate(${swing}rad)` }}>
        <span className="tagz__string" />
        <span className="tagz__card">
          <span className="tagz__eye" aria-hidden="true" />
          <ShoppingBag size={22} aria-hidden />
          <b>CURATED</b>
          <small>Linen overshirt · Ivory</small>
        </span>
      </div>
      <p className="cer__title">Linen overshirt</p>
      <p className="cer__sub">Added cleanly to your collection</p>
      {ed && <span className="cer__rule" style={{ transform: `scaleX(${outCubic(t)})` }} />}
    </div>
  );
}

function ScanStage({ t, ed }: { t: number; ed: boolean }) {
  // The beam sweeps down the bill and back; each line lights as the beam crosses it.
  const sweep = t < 0.78 ? 0.5 - Math.cos(seg(t, 0.05, 0.78) * Math.PI * 2) * 0.5 : 0;
  const pass = seg(t, 0.05, 0.42);
  const found = outBack(seg(t, 0.76, 1));
  const lines = ["VEG THALI x2  640.00", "FILTER COFFEE  120.00", "GULAB JAMUN x2  160.00", "GST 5%  46.00", "TOTAL  966.00"];
  return (
    <div className={`cer cer--scan${ed ? " cer--ed" : ""}`}>
      <div className="scanz">
        <span className="scanz__corner" data-c="tl" />
        <span className="scanz__corner" data-c="tr" />
        <span className="scanz__corner" data-c="bl" />
        <span className="scanz__corner" data-c="br" />
        <div className="scanz__bill">
          {lines.map((l, i) => (
            <p key={l} className={pass * lines.length > i ? "is-read" : ""}>{l}</p>
          ))}
        </div>
        {t < 0.8 && <span className="scanz__beam" style={{ top: `${8 + sweep * 84}%` }} />}
      </div>
      <div className="scanz__found" style={{ transform: `translateY(${(1 - found) * 10}px)`, opacity: clamp(found) }}>
        <span className="chip">{money(total)}</span>
        <span className="chip">Food &amp; dining</span>
        <span className="chip">5 lines read</span>
      </div>
      <p className="cer__sub">Read on your phone. The photo never leaves it.</p>
      {ed && <span className="cer__rule" style={{ transform: `scaleX(${outCubic(t)})` }} />}
    </div>
  );
}

/* ------------------------------------------------------------ the stage */

/** Six of the app's ceremonies on one stage. Pick one and it plays; Cards or Editorial follows the site. */
export function Ceremonies({ qr }: { qr?: string }) {
  const ed = useView() === "editorial";
  const [kind, setKind] = useState<Kind>("receipt");
  const [t, run, setT] = useTimeline(0);
  const [send, runSend, setSend] = useTimeline(0);
  const beat = useBeat();
  const [busy, setBusy] = useState(false);

  // The receipt waits in the printer until asked (t and send start at 0, also on the server).
  const perform = useCallback(
    async (k: Kind) => {
      const s = SPECS[k];
      setBusy(true);
      setSend(0);
      beat.reset();
      play(s.cue, { duration: s.ms });
      if (k === "receipt") haptic(8);
      await run(s.ms, (v) =>
        beat.at("impact", v, s.impact, () => {
          haptic(s.buzz);
          if (k === "scan") play("tick");
        }),
      );
      setBusy(false);
    },
    [run, setSend, beat],
  );

  const share = useCallback(async () => {
    setBusy(true);
    play("send");
    haptic(10);
    await runSend(620);
    setBusy(false);
  }, [runSend]);

  const spec = SPECS[kind];
  const printed = kind === "receipt" && t >= 1;
  return (
    <div className={`ceremony${ed ? " ceremony--ed" : ""}`}>
      <div className="ceremony__tabs" role="tablist" aria-label="Ceremonies">
        {ORDER.map((k) => {
          const Icon = SPECS[k].icon;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              disabled={busy}
              onClick={() => {
                if (k === kind) return void perform(k);
                setKind(k);
                setSend(0);
                if (k === "receipt") setT(0);
                else void perform(k);
              }}
            >
              <Icon size={15} aria-hidden />
              <span>{SPECS[k].label}</span>
            </button>
          );
        })}
      </div>
      <div className="ceremony__stage" role="tabpanel" aria-live="polite" aria-label={spec.where}>
        <p className="ceremony__where t-label">{spec.where}</p>
        {kind === "receipt" && <ReceiptStage t={t} ed={ed} qr={qr} send={send} />}
        {kind === "coin" && <CoinStage t={t} ed={ed} />}
        {kind === "stamp" && <StampStage t={t} ed={ed} />}
        {kind === "seal" && <SealStage t={t} ed={ed} />}
        {kind === "tag" && <TagStage t={t} ed={ed} />}
        {kind === "scan" && <ScanStage t={t} ed={ed} />}
      </div>
      <div className="ceremony__actions">
        {kind === "receipt" && printed && send === 0 ? (
          <>
            <button type="button" className="btn" disabled={busy} onClick={share}>Share the bill</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => perform("receipt")}>Print again</button>
          </>
        ) : (
          <button type="button" className="btn" disabled={busy} onClick={() => (kind === "receipt" ? (setSend(0), perform("receipt")) : perform(kind))}>
            {kind === "receipt" && send >= 1 ? "Print another" : spec.verb}
          </button>
        )}
        <span className="t-label ceremony__hint">{ed ? "Editorial: ink on paper" : "Cards: objects you can feel"}</span>
      </div>
    </div>
  );
}

export const curves = { outCubic, inCubic, outBack, elasticOut, bounceOut, seg, clamp };
