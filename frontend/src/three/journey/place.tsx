"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { journey } from "@/components/film/FilmProvider";
import { colors } from "@/content/generated/tokens";
import { useTheme } from "@/lib/prefs";
import { band, clamp01, ease, emerge, live, lpOf } from "./live";

const TAU = Math.PI * 2;
const home = new THREE.Vector3();
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();

/** The classic map pin, turned on a lathe: a round head that narrows to a point. 1 unit tall. */
function pinGeometry() {
  const tip = new THREE.Vector2(0, -0.6);
  const c = new THREE.Vector2(0, 0.18);
  const r = 0.32;
  const d = c.y - tip.y;
  const beta = Math.asin(r / d);
  const pts: THREE.Vector2[] = [tip.clone()];
  // Up the cone to where it meets the head, then round over the top.
  const tangent = new THREE.Vector2(c.x + r * Math.cos(beta), c.y - r * Math.sin(beta));
  for (let i = 1; i <= 6; i++) pts.push(tip.clone().lerp(tangent, i / 6));
  for (let i = 1; i <= 24; i++) {
    const a = -beta + (i / 24) * (Math.PI / 2 + beta);
    pts.push(new THREE.Vector2(Math.max(0.0001, r * Math.cos(a)), c.y + r * Math.sin(a)));
  }
  const g = new THREE.LatheGeometry(pts, 96);
  g.computeVertexNormals();
  return g;
}

/** A small paper map: streets, a river and a park, faded out at the edge. Drawn once per theme. */
function drawMap(cv: HTMLCanvasElement, k: { paper: string; line: string; river: string; park: string; dark: boolean }) {
  const S = cv.width;
  const x = cv.getContext("2d")!;
  x.clearRect(0, 0, S, S);
  x.save();
  x.beginPath();
  x.arc(S / 2, S / 2, S / 2, 0, TAU);
  x.clip();
  x.fillStyle = k.paper;
  x.fillRect(0, 0, S, S);
  // a park and a river
  x.fillStyle = k.park;
  x.beginPath();
  x.ellipse(S * 0.72, S * 0.28, S * 0.14, S * 0.09, 0.4, 0, TAU);
  x.fill();
  x.strokeStyle = k.river;
  x.lineWidth = S * 0.045;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(-10, S * 0.78);
  x.bezierCurveTo(S * 0.3, S * 0.62, S * 0.55, S * 0.98, S + 10, S * 0.7);
  x.stroke();
  // streets: a loose grid, slightly turned, with two avenues
  x.strokeStyle = k.line;
  x.lineCap = "butt";
  x.save();
  x.translate(S / 2, S / 2);
  x.rotate(0.22);
  for (let i = -6; i <= 6; i++) {
    x.lineWidth = i % 3 === 0 ? 5 : 2;
    x.beginPath();
    x.moveTo(i * S * 0.085, -S);
    x.lineTo(i * S * 0.085, S);
    x.stroke();
    x.beginPath();
    x.moveTo(-S, i * S * 0.085);
    x.lineTo(S, i * S * 0.085);
    x.stroke();
  }
  x.restore();
  x.restore();
  // fade to nothing at the rim, so the tile sits on the page instead of looking cut out
  x.globalCompositeOperation = "destination-in";
  const g = x.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.7, "rgba(0,0,0,0.85)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = "source-over";
}

const RINGS = 3;

/**
 * Places (act "places"): a lacquered oxblood map pin comes out of the phone and drops onto a
 * small paper map, settling with a little bounce, and geofence rings pulse out from it, the
 * way a saved place quietly listens for you to arrive. The ground tilts toward the pointer.
 */
export function PlacePin() {
  const dark = useTheme() === "dark";
  const c = dark ? colors.dark : colors.light;
  const root = useRef<THREE.Group>(null);
  const pin = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const geo = useMemo(
    () => ({
      pin: pinGeometry(),
      cap: new THREE.SphereGeometry(0.13, 48, 24),
      collar: new THREE.TorusGeometry(0.322, 0.018, 16, 96),
      ground: new THREE.CircleGeometry(1.5, 96),
      ring: new THREE.RingGeometry(0.97, 1, 160),
      radius: new THREE.RingGeometry(0.99, 1, 160),
      shadow: new THREE.CircleGeometry(0.5, 48),
    }),
    [],
  );
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  const tex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 512;
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => {
    if (!tex) return;
    drawMap(tex.image as HTMLCanvasElement, dark
      ? { paper: c.sheet, line: c.outline, river: c.noir, park: c["ink-container"], dark }
      : { paper: c["surface-lowest"], line: c.hairline, river: c.linen, park: c.surface, dark });
    tex.needsUpdate = true;
  }, [tex, dark, c]);
  useEffect(() => () => tex?.dispose(), [tex]);

  const shadowTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const x = cv.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,0.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }, []);
  useEffect(() => () => shadowTex?.dispose(), [shadowTex]);

  useFrame((s) => {
    if (live.sleeping) return;
    const el = root.current;
    if (!el) return;
    const k = ease(live.fx.pin);
    el.visible = k > 0.01;
    if (!el.visible) return;
    const p = lpOf("places");
    const t = s.clock.elapsedTime;

    // Where it settles: in front of the phone on desktop, in the phone's place on a phone.
    if (live.portrait) home.set(0, 0.55, 0.1);
    else home.set(0.38 * live.half, -0.35, 0.2);
    turn.setFromEuler(euler.set(0.55 - journey.pointer.y * 0.12, -0.25 + journey.pointer.x * 0.22, 0));
    const g = emerge(home, k, at, turn);
    el.position.copy(at);
    el.quaternion.copy(turn);
    el.scale.setScalar((live.portrait ? 0.44 : 0.85) * g);

    // The drop: high above the map, then down with one soft bounce, as the act begins.
    const fall = band(p, 0.04, 0.3);
    const bounce = Math.sin(clamp01((p - 0.3) / 0.12) * Math.PI) * 0.08 * (p > 0.3 && p < 0.42 ? 1 : 0);
    const h = (1 - fall) * 1.6 + bounce;
    if (pin.current) {
      pin.current.position.y = 0.6 + h;
      // A slow sway, so the inlay keeps facing you; it turns once on the way down.
      pin.current.rotation.y = Math.sin(t * 0.7) * 0.45 + (1 - fall) * TAU;
    }
    if (shadow.current) {
      const sh = 1 / (1 + h * 1.6);
      shadow.current.scale.setScalar(sh);
      (shadow.current.material as THREE.MeshBasicMaterial).opacity = (dark ? 0.7 : 0.45) * sh * k;
    }
    // Geofence pulses once it has landed: three rings, each growing and fading in turn.
    const landed = clamp01((p - 0.28) / 0.1);
    rings.current.forEach((m, i) => {
      if (!m) return;
      const ph = (t * 0.45 + i / RINGS) % 1;
      m.scale.setScalar(0.15 + ph * 1.1);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.75 * landed * k;
    });
  });

  return (
    <group ref={root} visible={false}>
      {/* the map tile and its radius line, lying flat */}
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={geo.ground}>
          <meshStandardMaterial map={tex} transparent roughness={0.9} metalness={0} depthWrite={false} />
        </mesh>
        <mesh geometry={geo.radius} scale={1.05} position={[0, 0, 0.002]}>
          <meshBasicMaterial color={c.accent} transparent opacity={0.35} depthWrite={false} />
        </mesh>
        {Array.from({ length: RINGS }, (_, i) => (
          <mesh key={i} ref={(m) => void (rings.current[i] = m)} geometry={geo.ring} position={[0, 0, 0.004 + i * 0.001]}>
            <meshBasicMaterial color={c.accent} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
        <mesh ref={shadow} geometry={geo.shadow} position={[0, 0, 0.006]}>
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
        </mesh>
      </group>
      {/* the pin: lacquered body, a polished collar, a cream inlay */}
      <group ref={pin} position={[0, 0.6, 0]}>
        <mesh geometry={geo.pin}>
          <meshPhysicalMaterial color={c.accent} roughness={0.22} clearcoat={1} clearcoatRoughness={0.06} sheen={0.4} sheenColor={c.blush} envMapIntensity={1.3} />
        </mesh>
        <mesh geometry={geo.collar} position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <meshStandardMaterial color={dark ? c.linen : c.bronze} metalness={1} roughness={0.2} />
        </mesh>
        <mesh geometry={geo.cap} position={[0, 0.18, 0.24]}>
          <meshPhysicalMaterial color={colors.light.linen} roughness={0.35} clearcoat={0.8} />
        </mesh>
      </group>
    </group>
  );
}
