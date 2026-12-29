"use client";

import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { journey } from "@/components/film/FilmProvider";
import { colors } from "@/content/generated/tokens";
import { useTheme } from "@/lib/prefs";
import { uploadQueue } from "./assets";
import { live, place } from "./live";
import { Movement } from "./dial";
import { PlacePin } from "./place";
import { Bars, Chips, Dust, Halo, Monogram3D, Motes, Orbit, PHONE_H, Phone, Receipt3D, Seal } from "./objects";
import { FX, sample, storyHour, sunAt, type Pose } from "./timeline";

const TAU = Math.PI * 2;

/**
 * The scene's objects, in the order they mount and update (the phone first, then what comes out of
 * it). Building their geometry in one commit froze a phone for seconds, so they mount one by one.
 */
const OBJECTS = [Monogram3D, Halo, Phone, Chips, Orbit, Movement, PlacePin, Bars, Seal, Receipt3D, Motes];

/** The opening title covers the whole screen until it starts to leave. */
const covered = () => {
  const c = document.documentElement.classList;
  return c.contains("intro-on") && !c.contains("intro-leaving");
};
const watchCover = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
};

/**
 * The one 3D stage behind the whole homepage. It stays fixed while the story scrolls past, and
 * its objects travel with the reader: the ribbon N becomes the phone, the phone moves from side
 * to side opposite the copy, and each act brings its own object in and out.
 */
export default function Journey() {
  const [source, setSource] = useState<HTMLElement | null>(null);
  // Pixel density follows the frame rate: sharp while it holds 60 fps, softer the moment it drops,
  // so a busy phone or laptop keeps scrolling smoothly instead of stuttering at full resolution.
  // Client only (loaded with ssr: false), so the window is there to read.
  // Integrated graphics (most laptops) get a lower ceiling: they are fill-rate bound, and the
  // difference between 1.25 and 1.75 is hard to see on a moving scene but costs twice the pixels.
  // Phones are 3x screens showing small text on the phone's own screen: below 1.5x the browser
  // stretches the canvas two or three times and the screenshots go soft, so they never fall under
  // 1.5x and climb to 2x while the frame rate holds.
  const [phone] = useState(() => innerWidth < 760);
  const [ceil] = useState(() => Math.min(devicePixelRatio, phone ? 2 : integratedGpu() ? 1.25 : 1.75));
  const [floor] = useState(() => Math.min(devicePixelRatio, phone ? 1.5 : 1));
  const [dpr, setDpr] = useState(() => Math.min(ceil, 1.5));
  const hidden = useSyncExternalStore(watchCover, covered, () => false);
  useEffect(() => setSource(document.body), []);
  if (!source) return null;
  return (
    <Canvas
      className="journey"
      eventSource={source}
      eventPrefix="client"
      dpr={dpr}
      camera={{ position: [0, 0, 6], fov: 35, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", stencil: false, depth: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        // Reading each shader's error log makes the page wait for the graphics driver.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          document.documentElement.dataset.film = "lite";
        });
        document.documentElement.classList.add("journey-ready");
      }}
      aria-hidden="true"
    >
      {/* Behind the title frames are held back on purpose, so the rate is only judged once it leaves. */}
      {!hidden && (
        <PerformanceMonitor
          flipflops={3}
          onIncline={() => setDpr(ceil)}
          onDecline={() => setDpr(floor)}
          onFallback={() => setDpr(floor)}
        />
      )}
      <Sleeper />
      <Director />
      <Rig />
      <Dust />
      <Objects />
    </Canvas>
  );
}

/** Mounts the objects one at a time, letting the page breathe between them, then warms the GPU. */
function Objects() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= OBJECTS.length) return;
    const id = setTimeout(() => setN(n + 1), 50);
    return () => clearTimeout(id);
  }, [n]);
  return (
    <>
      {OBJECTS.slice(0, n).map((Obj, i) => (
        <Suspense key={i} fallback={null}>
          <Obj />
        </Suspense>
      ))}
      {n >= OBJECTS.length && <Warmup />}
    </>
  );
}

/**
 * Stops the render loop outright while nothing can be seen: the tab is hidden or the reader has
 * scrolled past the story. A stopped loop costs no GPU time at all, where an early return in
 * useFrame still draws the whole scene every frame. Behind the opening title it draws a few frames
 * a second: enough to load the GPU and be ready, without taking the processor from the title.
 */
function Sleeper() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let raf = 0;
    let loop = "always";
    let drawn = 0;
    const check = () => {
      const next = document.hidden || journey.out >= 1 ? "never" : covered() ? "demand" : "always";
      if (next !== loop) {
        loop = next;
        live.sleeping = next === "never";
        setFrameloop(next);
      }
      const now = performance.now();
      if (next === "demand" && now - drawn > 150) {
        drawn = now;
        invalidate();
      }
    };
    const tick = () => {
      check();
      raf = requestAnimationFrame(tick);
    };
    const onVis = check;
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      setFrameloop("always");
    };
  }, [setFrameloop, invalidate]);
  return null;
}

/** Whether the GPU is an integrated one (Intel, or a low-power adapter). */
function integratedGpu() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return /intel|uhd|iris|mali|adreno|powervr|swiftshader|llvmpipe|apple gpu/i.test(name);
  } catch {
    return false;
  }
}

/**
 * Does the GPU's one-off work before the story needs it, a little at a time. Each object the
 * story has not shown yet has its shaders compiled on its own, a few hundred milliseconds apart
 * (with the scene's lights, so the programs are the ones it will draw with), so no act stalls on
 * them when it first appears, and the load never stalls on all of them at once (drivers without
 * parallel compilation do it in one blocking burst otherwise). Then every texture is uploaded,
 * one per frame.
 */
function Warmup() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const done = useRef(false);
  useEffect(() => {
    let alive = true;
    const warmed = new WeakSet<THREE.Object3D>();
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const warm = async () => {
      for (const obj of [...scene.children]) {
        if (!alive) return;
        if (warmed.has(obj)) continue;
        warmed.add(obj);
        const hidden: THREE.Object3D[] = [];
        obj.traverse((o) => {
          if (!o.visible) (hidden.push(o), (o.visible = true));
        });
        if (hidden.length === 0) continue;
        try {
          gl.compile(obj, camera, scene);
        } finally {
          for (const o of hidden) o.visible = false;
        }
        // Let the GPU finish this one and draw a few frames before the next.
        await wait(document.hidden ? 1000 : 320);
      }
      const seen = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) seen.add(v);
        }
      });
      uploadQueue.push(...[...seen].filter((t) => !uploadQueue.includes(t)));
      done.current = true;
    };
    // After the first frames are up; again later for anything that mounted behind Suspense.
    const ids = [setTimeout(() => void warm(), 1200), setTimeout(() => void warm(), 6000)];
    return () => {
      alive = false;
      ids.forEach(clearTimeout);
    };
  }, [gl, scene, camera]);
  useFrame(() => {
    if (!done.current) return;
    const t = uploadQueue.shift();
    if (t?.image) gl.initTexture(t);
  });
  return null;
}

function dampPose(cur: Pose, to: Pose, lambda: number, dt: number) {
  for (let i = 0; i < 3; i++) {
    cur.p[i] = THREE.MathUtils.damp(cur.p[i]!, to.p[i]!, lambda, dt);
    cur.r[i] = THREE.MathUtils.damp(cur.r[i]!, to.r[i]!, lambda * 0.8, dt);
  }
  cur.s = THREE.MathUtils.damp(cur.s, to.s, lambda, dt);
  cur.v = THREE.MathUtils.damp(cur.v, to.v, lambda, dt);
}

/**
 * Runs first each frame (then the Phone, then everything that comes out of it): samples the
 * timeline at the reader's position and eases toward it.
 */
function Director() {
  useFrame((state, delta) => {
    if ((typeof document !== "undefined" && document.hidden) || journey.out >= 1) {
      live.sleeping = true;
      return;
    }
    live.sleeping = false;
    const dt = Math.min(delta, 1 / 20);
    const vp = state.viewport.getCurrentViewport(state.camera, [0, 0, 0]);
    live.portrait = vp.aspect < 0.9;
    live.half = vp.width / 2;
    const target = sample(journey.acts, journey.t, journey.hold);
    if (!live.started) {
      // First frame: jump to the pose instead of flying in from the origin.
      Object.assign(live.phone, structuredClone(target.phone));
      Object.assign(live.mono, structuredClone(target.mono));
      live.started = true;
    }
    dampPose(live.phone, target.phone, 3.6, dt);
    dampPose(live.mono, target.mono, 3.6, dt);
    for (const k of FX) live.fx[k] = THREE.MathUtils.damp(live.fx[k], target.fx[k], 4, dt);
    live.merge = THREE.MathUtils.damp(live.merge, target.merge, 6, dt);
    // What passed through the screen last frame lights it this frame.
    live.portal = live.portalNext;
    live.portalNext = 0;
    live.screen = target.screen;
    live.act = target.act;
    live.screenIndex = target.screenIndex;
    place(live.phone.p, live.phoneWorld, vp.height);
    // Portrait: the phone has the screen above the copy band to itself. There is no room beside
    // it, so when an act's object takes the stage (the watch, the wax seal) the phone shrinks and
    // withdraws behind it, the object having come out of it, instead of poking out beneath.
    live.phoneScale = live.phone.s * (live.portrait ? 0.72 : 1);
    if (live.portrait) {
      const yield_ = Math.max(live.fx.gears, live.fx.seal, live.fx.pin);
      live.phoneScale *= 1 - 0.62 * yield_;
      // The pin's paper map is translucent, so the phone goes all the way back behind it.
      live.phoneScale *= 1 - 0.9 * live.fx.pin;
      live.phoneWorld.y = THREE.MathUtils.lerp(live.phoneWorld.y, 0.62, yield_);
      live.phoneWorld.z -= 0.9 * yield_;
      // Every part: the phone steps back behind the picker wheel its cards come out onto.
      live.phoneScale *= 1 - 0.22 * live.fx.orbit;
      live.phoneWorld.z -= 0.7 * live.fx.orbit;
    }

    // Drag spin settles to the nearest whole turn when released.
    if (!journey.dragging) journey.spin = THREE.MathUtils.damp(journey.spin, Math.round(journey.spin / TAU) * TAU, 2.4, dt);

    // The hand-off: the studio phone's box on screen, as a point on the z = 0 plane and the scale
    // at which the phone's height there matches it. Scrubbed by the scroll, eased at both ends.
    const d = journey.dock;
    const dk = d.t <= 0 || d.h <= 0 ? 0 : d.t * d.t * (3 - 2 * d.t);
    live.dock.k = dk;
    if (dk > 0) {
      const W = state.size.width || innerWidth;
      const H = state.size.height || innerHeight;
      live.dock.pos.set(((d.x + d.w / 2) / W - 0.5) * vp.width, (0.5 - (d.y + d.h / 2) / H) * vp.height, 0);
      live.dock.scale = ((d.h / H) * vp.height) / PHONE_H;
    }

    // A breath of camera parallax (stilled as the phone lands, so it lands exactly).
    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, journey.pointer.x * 0.18 * (1 - dk), 2, dt);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, -journey.pointer.y * 0.12 * (1 - dk), 2, dt);
    state.camera.lookAt(0, 0, 0);
  }, -2);
  return null;
}

/**
 * The sun keeps the story's time. As you scroll through the day it rises low and warm on the
 * left, stands high and white at noon, sets warm on the right, and gives way to a dim moon from
 * above at night; at the finale it rises again. The phone's metal and glass read the hour.
 */
function SunLight({ dark, noon, low, moon }: { dark: boolean; noon: string; low: string; moon: string }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const tones = useMemo(() => ({ noon: new THREE.Color(noon), low: new THREE.Color(low), moon: new THREE.Color(moon), mix: new THREE.Color() }), [noon, low, moon]);
  const hour = useRef(6);
  useFrame((_, delta) => {
    const l = ref.current;
    if (!l || live.sleeping) return;
    const dt = Math.min(delta, 1 / 20);
    hour.current = THREE.MathUtils.damp(hour.current, storyHour(journey.acts, journey.t), 2.5, dt);
    // Day: 05:30 → 19:30 maps to the sun's arc; outside it, the moon.
    const { day, up, isDay } = sunAt(hour.current);
    if (isDay) {
      const ang = day * Math.PI;
      l.position.set(-Math.cos(ang) * 6, 0.6 + up * 5, 4.5);
      tones.mix.copy(tones.low).lerp(tones.noon, Math.min(1, up * 1.4));
      l.intensity = (dark ? 0.9 : 2.3) * (0.55 + 0.45 * up);
    } else {
      l.position.set(-2.5, 5, 3.5);
      tones.mix.copy(tones.moon).lerp(tones.low, 0.25);
      l.intensity = dark ? 0.55 : 1.2;
    }
    l.color.lerp(tones.mix, 1 - Math.exp(-dt * 3));
  });
  return <directionalLight ref={ref} position={[-3, 4, 5]} intensity={dark ? 0.9 : 2.2} color={noon} />;
}

/**
 * A jeweller's lamp held by the reader: a small warm light just in front of the stage that
 * follows the pointer (or the phone's tilt), so glints slide along the brushed band, across the
 * lenses and over the polished N as you move. It drifts a little behind the pointer, like a hand.
 */
function PointerLamp({ dark, color }: { dark: boolean; color: string }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame((_, delta) => {
    const l = ref.current;
    if (!l || live.sleeping) return;
    const dt = Math.min(delta, 1 / 20);
    l.position.x = THREE.MathUtils.damp(l.position.x, journey.pointer.x * 4.2, 3, dt);
    l.position.y = THREE.MathUtils.damp(l.position.y, -journey.pointer.y * 2.8 + 0.6, 3, dt);
  });
  return <pointLight ref={ref} position={[0, 0.6, 3.2]} intensity={dark ? 9 : 5} color={color} distance={9} decay={2} />;
}

/** Ivory: a daylight atelier. OLED: a void with an oxblood rim light. */
function Rig() {
  const dark = useTheme() === "dark";
  const c = dark ? colors.dark : colors.light;
  return (
    <>
      <ambientLight intensity={dark ? 0.08 : 0.6} color={c.linen} />
      <SunLight dark={dark} noon={dark ? c.text : c.canvas} low={dark ? c.blush : c.rosewood} moon={c.linen} />
      <pointLight position={[3.5, 1.5, -2.5]} intensity={dark ? 45 : 8} color={dark ? c.blush : c.rosewood} distance={14} />
      <pointLight position={[-3, -2, 3]} intensity={dark ? 4 : 2} color={c.linen} distance={10} />
      <PointerLamp dark={dark} color={dark ? c.blush : c.linen} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={dark ? 0.7 : 2.6} color={dark ? c.text : c.canvas} position={[-4, 4, 3]} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={dark ? 0.4 : 1.2} color={c.linen} position={[4, -2, 4]} scale={[4, 2, 1]} />
        <Lightformer form="ring" intensity={dark ? 3 : 0.8} color={dark ? c.blush : c.rosewood} position={[4, 0, -3]} scale={2} />
      </Environment>
    </>
  );
}
