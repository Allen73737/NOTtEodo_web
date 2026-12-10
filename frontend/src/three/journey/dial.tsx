"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { journey, scrollState } from "@/components/film/FilmProvider";
import { colors } from "@/content/generated/tokens";
import { useTheme } from "@/lib/prefs";
import { play } from "@/lib/sound";
import { band, clamp01, ease, live, lpOf } from "./live";

const TAU = Math.PI * 2;
/** The phone's width and depth (see objects.tsx), for where the dial sits on its screen. */
const PW = 1.2;
const PD = 0.1;

const home = new THREE.Vector3();
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();
const dialOnPhone = new THREE.Vector3(0, 0.38, PD / 2 + 0.015);
const dialWorld = new THREE.Vector3();
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const v = new THREE.Vector3();
const s3 = new THREE.Vector3();

function cssFont(name: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

type DialInk = { face: string; edge: string; ring: string; ink: string; soft: string; accent: string; dark: boolean };

/**
 * The dial is printed the way a watchmaker's dial is: a sunburst-brushed plate with a rose-engine
 * guilloché centre, a railroad minute track with oxblood quarters, Breguet numerals, the signature,
 * and a snailed small-seconds register at six. Drawn once per theme into one canvas, which is also
 * the bump map, so the guilloché and the printed lacquer catch the lamp as you move.
 */
function drawDial(cv: HTMLCanvasElement, k: DialInk) {
  const S = cv.width;
  const c = S / 2;
  const R = S / 2;
  const x = cv.getContext("2d")!;
  const display = cssFont("--font-display", "'Bodoni Moda', Didot, Georgia, serif");
  const mono = cssFont("--font-mono", "ui-monospace, monospace");
  x.clearRect(0, 0, S, S);

  // Plate: lighter at the centre, darker toward the flange.
  const plate = x.createRadialGradient(c, c * 0.92, 0, c, c, R);
  plate.addColorStop(0, k.face);
  plate.addColorStop(0.75, k.face);
  plate.addColorStop(1, k.edge);
  x.fillStyle = plate;
  x.fillRect(0, 0, S, S);

  // Sunburst brushing over the whole plate.
  x.save();
  x.translate(c, c);
  x.lineWidth = 1;
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * TAU;
    x.strokeStyle = i % 2 ? (k.dark ? "rgba(255,255,255,0.025)" : "rgba(255,255,255,0.09)") : k.dark ? "rgba(0,0,0,0.22)" : "rgba(0,0,0,0.035)";
    x.beginPath();
    x.moveTo(Math.cos(a) * R * 0.08, Math.sin(a) * R * 0.08);
    x.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    x.stroke();
  }
  x.restore();

  // Rose-engine guilloché in the centre: circles turned about a ring make the rosette.
  x.save();
  x.beginPath();
  x.arc(c, c, R * 0.6, 0, TAU);
  x.clip();
  x.lineWidth = 1.3;
  x.strokeStyle = k.dark ? "rgba(255,255,255,0.075)" : "rgba(0,0,0,0.10)";
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * TAU;
    x.beginPath();
    x.arc(c + Math.cos(a) * R * 0.27, c + Math.sin(a) * R * 0.27, R * 0.31, 0, TAU);
    x.stroke();
  }
  x.restore();

  // The chapter ring: a matte annulus a shade apart from the plate.
  x.save();
  x.beginPath();
  x.arc(c, c, R * 0.975, 0, TAU);
  x.arc(c, c, R * 0.655, 0, TAU, true);
  x.fillStyle = k.ring;
  x.fill("evenodd");
  x.restore();

  // Railroad minute track.
  x.save();
  x.translate(c, c);
  x.strokeStyle = k.ink;
  x.lineWidth = 2;
  for (const r of [0.885, 0.945]) {
    x.beginPath();
    x.arc(0, 0, R * r, 0, TAU);
    x.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU - Math.PI / 2;
    const major = i % 5 === 0;
    const quarter = i % 15 === 0;
    x.strokeStyle = quarter ? k.accent : k.ink;
    x.lineWidth = major ? 7 : 2.2;
    const r0 = major ? 0.855 : 0.885;
    x.beginPath();
    x.moveTo(Math.cos(a) * R * r0, Math.sin(a) * R * r0);
    x.lineTo(Math.cos(a) * R * 0.945, Math.sin(a) * R * 0.945);
    x.stroke();
  }
  // Minute numerals, tiny, outside the track every five minutes.
  x.fillStyle = k.soft;
  x.font = `500 ${Math.round(R * 0.034)}px ${mono}`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  for (let i = 5; i <= 60; i += 5) {
    const a = (i / 60) * TAU - Math.PI / 2;
    x.fillText(String(i).padStart(2, "0"), Math.cos(a) * R * 0.962, Math.sin(a) * R * 0.962 + 1);
  }
  x.restore();

  // Breguet numerals at 12, 3 and 9 (six is the seconds register; the rest are applied batons).
  x.fillStyle = k.ink;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `italic 500 ${Math.round(R * 0.15)}px ${display}`;
  x.fillText("12", c, c - R * 0.745);
  x.fillText("3", c + R * 0.755, c + R * 0.01);
  x.fillText("9", c - R * 0.755, c + R * 0.01);

  // Signature.
  x.font = `500 ${Math.round(R * 0.082)}px ${display}`;
  x.fillText("NOTtEodo", c, c - R * 0.3);
  x.fillStyle = k.accent;
  x.font = `600 ${Math.round(R * 0.032)}px ${mono}`;
  const spaced = (t: string, y: number) => {
    x.save();
    x.letterSpacing = `${Math.round(R * 0.012)}px`;
    x.fillText(t, c, y);
    x.restore();
  };
  spaced("FOCUS · CHRONOMÈTRE", c - R * 0.205);
  x.fillStyle = k.soft;
  spaced("25′ · DEEP WORK", c + R * 0.2);

  // Small seconds at six: recessed, snailed, with its own track.
  const sx = c;
  const sy = c + R * 0.42;
  const sr = R * 0.175;
  const well = x.createRadialGradient(sx, sy - sr * 0.3, 0, sx, sy, sr);
  well.addColorStop(0, k.ring);
  well.addColorStop(1, k.edge);
  x.fillStyle = well;
  x.beginPath();
  x.arc(sx, sy, sr, 0, TAU);
  x.fill();
  x.lineWidth = 1;
  for (let r = 3; r < sr; r += 3.2) {
    x.strokeStyle = (r / 3.2) % 2 < 1 ? (k.dark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.35)") : "rgba(0,0,0,0.06)";
    x.beginPath();
    x.arc(sx, sy, r, 0, TAU);
    x.stroke();
  }
  x.strokeStyle = k.ink;
  x.lineWidth = 2;
  x.beginPath();
  x.arc(sx, sy, sr * 0.93, 0, TAU);
  x.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU - Math.PI / 2;
    const major = i % 15 === 0;
    x.lineWidth = major ? 3.5 : 1.2;
    x.strokeStyle = major ? k.accent : k.ink;
    const r0 = major ? 0.72 : 0.82;
    x.beginPath();
    x.moveTo(sx + Math.cos(a) * sr * r0, sy + Math.sin(a) * sr * r0);
    x.lineTo(sx + Math.cos(a) * sr * 0.93, sy + Math.sin(a) * sr * 0.93);
    x.stroke();
  }
  x.fillStyle = k.soft;
  x.font = `500 ${Math.round(R * 0.03)}px ${mono}`;
  x.fillText("60", sx, sy - sr * 0.52);
  x.fillText("30", sx, sy + sr * 0.52);

  // A soft shadow cast by the flange onto the plate's rim.
  const lip = x.createRadialGradient(c, c, R * 0.9, c, c, R);
  lip.addColorStop(0, "rgba(0,0,0,0)");
  lip.addColorStop(1, k.dark ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.18)");
  x.fillStyle = lip;
  x.fillRect(0, 0, S, S);
}

/** A Breguet hand: tapered shaft, the eccentric "moon" pomme, a fine tip and a counterweight. */
function breguetHand(len: number, w: number, at: number, r: number, tail: number) {
  const shaft = new THREE.Shape();
  shaft.moveTo(-w * 0.55, -tail * 0.55);
  shaft.lineTo(-w * 0.32, at - r * 0.9);
  shaft.lineTo(w * 0.32, at - r * 0.9);
  shaft.lineTo(w * 0.55, -tail * 0.55);
  shaft.closePath();
  const ring = new THREE.Shape();
  ring.absarc(0, at, r, 0, TAU, false);
  const hole = new THREE.Path();
  // The eye sits off-centre toward the tip: the crescent that makes it a Breguet hand.
  hole.absarc(0, at + r * 0.16, r * 0.58, 0, TAU, true);
  ring.holes.push(hole);
  const tip = new THREE.Shape();
  tip.moveTo(-w * 0.3, at + r * 0.92);
  tip.lineTo(0, len);
  tip.lineTo(w * 0.3, at + r * 0.92);
  tip.closePath();
  const weight = new THREE.Shape();
  weight.absarc(0, -tail, w * 1.15, 0, TAU, false);
  const collar = new THREE.Shape();
  collar.absarc(0, 0, w * 1.5, 0, TAU, false);
  const g = new THREE.ExtrudeGeometry([shaft, ring, tip, weight, collar], {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 2,
    curveSegments: 24,
  });
  g.computeVertexNormals();
  return g;
}

/** A plain needle with a disc counterweight, for the small seconds. */
function needle(len: number, w: number, tail: number) {
  const s = new THREE.Shape();
  s.moveTo(-w, -tail);
  s.lineTo(0, len);
  s.lineTo(w, -tail);
  s.closePath();
  const d = new THREE.Shape();
  d.absarc(0, 0, w * 2.6, 0, TAU, false);
  const g = new THREE.ExtrudeGeometry([s, d], { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 16 });
  g.computeVertexNormals();
  return g;
}

/** Revolves a profile (radius, height) about the dial's axis (z), the way a case is turned on a lathe. */
function turned(points: [number, number][], segments = 128) {
  const g = new THREE.LatheGeometry(
    points.map(([r, h]) => new THREE.Vector2(r, h)),
    segments,
  );
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** The case, flange (rehaut), domed crystal, crown, bow and the applied batons. */
function buildWatch() {
  // Outside in, from the case back to the bezel's inner lip, then down to the dial.
  const caseGeo = turned([
    [0.0, -0.12],
    [0.85, -0.12],
    [1.04, -0.105],
    [1.115, -0.07],
    [1.14, -0.02],
    [1.14, 0.025],
    [1.125, 0.055],
    [1.09, 0.08],
    [1.045, 0.092],
    [1.012, 0.085],
    [1.0, 0.06],
    [1.0, 0.0],
  ]);
  const flange = turned([
    [0.975, 0.0],
    [0.985, 0.012],
    [1.0, 0.05],
  ]);
  const dome: [number, number][] = [];
  for (let i = 0; i <= 18; i++) {
    const r = (i / 18) * 1.004;
    dome.push([r, 0.098 + 0.05 * (1 - (r / 1.004) ** 2)]);
  }
  const crystal = turned(dome.reverse(), 96);
  // Knurled crown: a ribbed cylinder.
  const crown = new THREE.CylinderGeometry(0.1, 0.1, 0.13, 72, 1);
  const p = crown.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i);
    const pz = p.getZ(i);
    const a = Math.atan2(pz, px);
    const k = 1 + 0.07 * Math.sign(Math.sin(a * 18));
    if (Math.hypot(px, pz) > 0.05) {
      p.setX(i, px * k);
      p.setZ(i, pz * k);
    }
  }
  crown.computeVertexNormals();
  // Applied batons: faceted, polished, tapered toward the centre.
  const bs = new THREE.Shape();
  bs.moveTo(-0.022, 0);
  bs.lineTo(-0.014, -0.12);
  bs.lineTo(0.014, -0.12);
  bs.lineTo(0.022, 0);
  bs.closePath();
  const baton = new THREE.ExtrudeGeometry(bs, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
  baton.computeVertexNormals();
  return { caseGeo, flange, crystal, crown, baton };
}

/** Hour positions that carry an applied baton (12, 3 and 9 are numerals; 6 is the seconds). */
const BATONS = [1, 2, 4, 5, 7, 8, 10, 11];

/**
 * The Watchmaker Focus Dial, as an object you could hold: a turned case with a stepped bezel, a
 * knurled crown and bow at twelve, a domed crystal that throws a glare, applied batons, Breguet
 * hands that cast a soft shadow on the dial, a ticking small seconds and an oxblood session arc
 * that fills as the act plays. It lifts out of the dial on the phone's Focus screen and settles
 * back into it.
 */
export function Movement() {
  const dark = useTheme() === "dark";
  const c = dark ? colors.dark : colors.light;
  const root = useRef<THREE.Group>(null);
  const hourHand = useRef<THREE.Group>(null);
  const minHand = useRef<THREE.Group>(null);
  const secHand = useRef<THREE.Group>(null);
  const hourShadow = useRef<THREE.Mesh>(null);
  const minShadow = useRef<THREE.Mesh>(null);
  const arc = useRef<THREE.Mesh>(null);
  const arcMat = useRef<THREE.MeshStandardMaterial>(null);
  const batons = useRef<THREE.InstancedMesh>(null);
  const beat = useRef({ t: 0, lastBeat: -1 });

  const geo = useMemo(
    () => ({
      ...buildWatch(),
      face: new THREE.CircleGeometry(0.98, 128),
      hour: breguetHand(0.52, 0.026, 0.36, 0.062, 0.12),
      minute: breguetHand(0.82, 0.022, 0.6, 0.056, 0.15),
      second: needle(0.15, 0.0065, 0.045),
      // A ring drawn from twelve, clockwise; the session fills it by draw range.
      arc: new THREE.RingGeometry(0.952, 0.968, 240, 1, Math.PI / 2, TAU),
      cap: new THREE.SphereGeometry(0.034, 32, 16, 0, TAU, 0, Math.PI / 2),
      bow: new THREE.TorusGeometry(0.16, 0.026, 20, 72),
      stem: new THREE.CylinderGeometry(0.045, 0.05, 0.08, 32),
    }),
    [],
  );
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  const tex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1024;
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => {
    if (!tex) return;
    const ink: DialInk = dark
      ? { face: c["ink-container"], edge: "#000000", ring: c.sheet, ink: c.text, soft: c["text-soft"], accent: c.accent, dark }
      : { face: c["surface-lowest"], edge: c.surface, ring: c.canvas, ink: c.ink, soft: c["text-soft"], accent: c.accent, dark };
    const draw = () => {
      drawDial(tex.image as HTMLCanvasElement, ink);
      tex.needsUpdate = true;
    };
    draw();
    // Redraw once the display face has loaded, so the numerals are Bodoni and not a fallback.
    let alive = true;
    void document.fonts?.ready.then(() => alive && draw());
    return () => {
      alive = false;
    };
  }, [tex, dark, c]);
  useEffect(() => () => tex?.dispose(), [tex]);

  // The batons' places never change: set them once.
  useEffect(() => {
    const b = batons.current;
    if (!b) return;
    BATONS.forEach((h, i) => {
      const a = (h / 12) * TAU;
      v.set(Math.sin(a) * 0.82, Math.cos(a) * 0.82, 0.001);
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a);
      m4.compose(v, q, s3.set(1, 1, 1));
      b.setMatrixAt(i, m4);
    });
    b.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((s, dt) => {
    if (live.sleeping) return;
    const el = root.current;
    if (!el) return;
    const k = ease(live.fx.gears);
    el.visible = k > 0.005;
    if (!el.visible) return;
    const p = lpOf("focus");
    const t = s.clock.elapsedTime;

    // From the dial on the phone's screen to its place beside the phone, on an arc toward you.
    dialWorld.copy(dialOnPhone).multiplyScalar(live.body.size).applyQuaternion(live.body.quat).add(live.body.pos);
    home.set(live.portrait ? 0 : 0.4 * live.half, live.portrait ? 0.62 : 0.04, live.portrait ? 0.1 : 0.15);
    const want = q.setFromEuler(
      euler.set(0.2 - journey.pointer.y * 0.18 + Math.sin(t * 0.8) * 0.02, -0.34 + journey.pointer.x * 0.26 + Math.sin(t * 0.5) * 0.03, 0.03 + band(p, 0, 0.7) * 0.06),
    );
    const d = 1 - Math.pow(1 - clamp01(k), 2.4);
    at.lerpVectors(dialWorld, home, d);
    at.z += Math.sin(Math.PI * d) * 0.5 * live.body.size;
    at.y += Math.sin(t * 1.3) * 0.025 * d;
    turn.copy(live.body.quat).slerp(want, d);
    const onPhone = ((0.54 * PW) / 2) * live.body.size;
    el.position.copy(at);
    el.quaternion.copy(turn);
    el.scale.setScalar(THREE.MathUtils.lerp(onPhone, live.portrait ? 0.62 : 0.9, d));
    if (k > 0.001 && k < 0.999) live.portalNext = Math.max(live.portalNext, Math.sin(Math.PI * Math.min(1, k * 1.5)));

    // The escapement: six beats a second, each a quick step with a tiny recoil, faster as you scroll.
    const b = beat.current;
    b.t += dt * (1 + Math.min(4, Math.abs(scrollState.velocity) * 0.06));
    const beats = b.t * 6;
    const n = Math.floor(beats);
    const f = beats - n;
    const step = n + Math.min(1, f * 7) - Math.sin(Math.min(1, f * 7) * Math.PI) * 0.12 * (1 - f);
    if (secHand.current) secHand.current.rotation.z = -((step / 360) * TAU);

    // Minute and hour hands read the session: 25 minutes across the act, then the hour follows.
    const minutes = 25 * band(p, 0.05, 0.9) + b.t / 60;
    const minA = -(minutes / 60) * TAU;
    const hourA = -((10 + minutes / 60) / 12) * TAU;
    if (minHand.current) minHand.current.rotation.z = minA;
    if (hourHand.current) hourHand.current.rotation.z = hourA;
    // Their shadows fall down and to the right, the way the lamp sits up and to the left.
    if (minShadow.current) minShadow.current.rotation.z = minA;
    if (hourShadow.current) hourShadow.current.rotation.z = hourA;

    // The session arc fills with the act and breathes slowly while it runs.
    if (arc.current) {
      const fill = clamp01(0.04 + band(p, 0.05, 0.9) * 0.96);
      arc.current.geometry.setDrawRange(0, Math.floor(fill * 240) * 6);
    }
    if (arcMat.current) arcMat.current.emissiveIntensity = 0.55 + Math.sin(t * 1.6) * 0.25;
  });

  const metal = dark ? c.linen : c.bronze;
  const handColor = dark ? c.text : c.ink;
  return (
    <group
      ref={root}
      visible={false}
      onPointerOver={() => live.fx.gears > 0.3 && (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
      onClick={() => live.fx.gears > 0.3 && play("tick")}
    >
      {/* the turned case, polished, with a brushed flank */}
      <mesh geometry={geo.caseGeo}>
        <meshPhysicalMaterial color={metal} metalness={1} roughness={0.2} clearcoat={0.6} clearcoatRoughness={0.08} anisotropy={0.5} envMapIntensity={1.5} />
      </mesh>
      {/* crown, stem and bow at twelve */}
      <group position={[0, 1.14, 0]}>
        <mesh geometry={geo.stem} position={[0, 0.03, 0]}>
          <meshStandardMaterial color={metal} metalness={1} roughness={0.25} />
        </mesh>
        <mesh geometry={geo.crown} position={[0, 0.12, 0]}>
          <meshStandardMaterial color={metal} metalness={1} roughness={0.32} />
        </mesh>
        <mesh geometry={geo.bow} position={[0, 0.33, 0]}>
          <meshStandardMaterial color={metal} metalness={1} roughness={0.18} />
        </mesh>
      </group>
      {/* the flange that steps down from the bezel to the dial */}
      <mesh geometry={geo.flange}>
        <meshStandardMaterial color={dark ? c.sheet : c.canvas} roughness={0.6} metalness={0.1} side={THREE.DoubleSide} />
      </mesh>
      {/* the printed, guilloché dial */}
      <mesh geometry={geo.face} position={[0, 0, 0.0005]}>
        <meshStandardMaterial map={tex} bumpMap={tex} bumpScale={0.6} metalness={dark ? 0.35 : 0.25} roughness={0.42} envMapIntensity={0.9} />
      </mesh>
      <instancedMesh ref={batons} args={[geo.baton, undefined, BATONS.length]}>
        <meshStandardMaterial color={metal} metalness={0.85} roughness={0.3} envMapIntensity={1.4} emissive={metal} emissiveIntensity={0.08} />
      </instancedMesh>
      <mesh ref={arc} geometry={geo.arc} position={[0, 0, 0.003]} scale={[-1, 1, 1]}>
        <meshStandardMaterial ref={arcMat} color={c.accent} emissive={c.accent} emissiveIntensity={0.6} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      {/* hand shadows: the same hands in soft dark, just under them and offset from the lamp */}
      <group position={[0.012, -0.016, 0.004]}>
        <mesh ref={hourShadow} geometry={geo.hour} scale={[1, 1, 0.01]}>
          <meshBasicMaterial color="#000000" transparent opacity={dark ? 0.5 : 0.2} depthWrite={false} />
        </mesh>
        <mesh ref={minShadow} geometry={geo.minute} scale={[1, 1, 0.01]}>
          <meshBasicMaterial color="#000000" transparent opacity={dark ? 0.5 : 0.18} depthWrite={false} />
        </mesh>
      </group>
      {/* the small seconds */}
      <group ref={secHand} position={[0, -0.42, 0.012]}>
        <mesh geometry={geo.second}>
          <meshStandardMaterial color={c.accent} metalness={0.6} roughness={0.25} />
        </mesh>
      </group>
      <group ref={hourHand} position={[0, 0, 0.022]}>
        <mesh geometry={geo.hour}>
          <meshStandardMaterial color={handColor} metalness={0.9} roughness={0.16} envMapIntensity={1.8} />
        </mesh>
      </group>
      <group ref={minHand} position={[0, 0, 0.042]}>
        <mesh geometry={geo.minute}>
          <meshStandardMaterial color={handColor} metalness={0.9} roughness={0.16} envMapIntensity={1.8} />
        </mesh>
      </group>
      {/* the cannon pinion cap with a ruby jewel */}
      <mesh geometry={geo.cap} position={[0, 0, 0.058]} rotation={[Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color={metal} metalness={1} roughness={0.1} />
      </mesh>
      <mesh position={[0, 0, 0.0935]}>
        <circleGeometry args={[0.012, 24]} />
        <meshStandardMaterial color={c.accent} emissive={c.accent} emissiveIntensity={0.4} roughness={0.05} />
      </mesh>
      {/* the domed crystal: only its reflections are added, so the dial shows through untinted
          (and no transmission pass is needed, which would re-render the whole scene) */}
      <mesh geometry={geo.crystal} renderOrder={2}>
        <meshStandardMaterial color="#000000" metalness={0} roughness={0.04} envMapIntensity={2.4} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}
