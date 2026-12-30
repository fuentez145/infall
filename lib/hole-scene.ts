import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { focus } from './focus';
import { finish, fullscreen, hole } from './hole-shader.js';

/**
 * One camera stop. Distances are in horizon radii, so 1 is the horizon itself.
 * d distance, e height angle, a orbit angle, look angle turned away from the hole, x/y where it sits on screen,
 * roll tilt, zoom, glow disk brightness, beam how much speed brightens the near side, left / right / bottom how far to darken that side behind the copy.
 */
type Pose = { d: number; e: number; a: number; look: number; x: number; y: number; roll: number; zoom: number; glow: number; beam: number; left: number; right: number; bottom: number };
const pose = (p: Partial<Pose>): Pose => ({ d: 15, e: 0, a: 0, look: 0, x: 0, y: 0, roll: 0, zoom: 2.05, glow: 1, beam: 0.8, left: 0, right: 0, bottom: 0, ...p });
const SIDE = -Math.PI / 2, BACK = -Math.PI;

const wide: Pose[] = [
  pose({ d: 15.2, e: 0.1424, x: 0.52, y: 0.1, roll: -0.3, zoom: 2.12 }),
  pose({ d: 13, e: 0.72, a: 1, x: 0.74, y: -0.02, roll: -0.2, left: 0.93 }),
  pose({ d: 11, e: 0.17, a: 1.8, x: -0.62, y: 0.04, roll: 0.1, glow: 0.2, beam: 1.2, right: 0.6 }),
  pose({ d: 9, e: 0.045, a: 2.5, x: 0.86, y: -0.17, roll: 0.13, zoom: 1.95, left: 0.96 }),
  pose({ d: 6.5, e: -0.22, a: 3.1, x: -0.86, y: 0.08, roll: 0.4, glow: 0.7, right: 0.93 }),
  pose({ d: 5, e: 0.9, a: 3.7, x: 0.94, roll: 0.3, zoom: 1.25, glow: 0.55, left: 0.96 }),
  pose({ d: 1.5, e: 0.3, a: 3.95, look: SIDE, x: -0.12, roll: 0.35, zoom: 1.0, glow: 0.6, right: 0.6 }),
  pose({ d: 1.1, e: 0.3, a: 4.2, look: BACK, x: 0.84, zoom: 1.0, left: 0.93 }),
  pose({ d: 1.0001, e: 0.3, a: 4.5, look: BACK }),
  pose({ d: 32, e: 0.11, a: 2 * Math.PI + 0.4, x: 0.44, y: 0.2, roll: -0.26, zoom: 2.55 }),
];
/** Phones: the hole sits in the top half and the copy below it. */
const tall: Pose[] = [
  pose({ d: 15.2, e: 0.1424, x: 0.12, y: 0.42, roll: -0.42, zoom: 2.5, bottom: 0.6 }),
  pose({ d: 13, e: 0.72, a: 1, x: 0.1, y: 0.62, roll: -0.2, zoom: 2.3, bottom: 0.85 }),
  pose({ d: 11, e: 0.17, a: 1.8, y: 0.66, roll: 0.1, zoom: 1.9, glow: 0.2, beam: 1.2, bottom: 0.8 }),
  pose({ d: 9, e: 0.045, a: 2.5, y: 0.66, roll: -0.12, zoom: 1.7, bottom: 0.85 }),
  pose({ d: 6.5, e: -0.22, a: 3.1, x: -0.1, y: 0.72, roll: 0.4, zoom: 1.5, glow: 0.75, bottom: 0.75 }),
  pose({ d: 5, e: 0.9, a: 3.7, y: 0.72, roll: 0.3, zoom: 0.98, glow: 0.6, bottom: 0.96 }),
  // Turned so the black lies underneath, where the copy is.
  pose({ d: 1.5, e: 0.3, a: 3.95, look: SIDE, y: 0.3, roll: -1.42, zoom: 0.8, glow: 0.6, bottom: 0.85 }),
  pose({ d: 1.1, e: 0.3, a: 4.2, look: BACK, y: 0.66, zoom: 0.9, bottom: 0.96 }),
  pose({ d: 1.0001, e: 0.3, a: 4.5, look: BACK, y: 0.4 }),
  pose({ d: 32, e: 0.11, a: 2 * Math.PI + 0.4, y: 0.48, roll: -0.3, zoom: 1.8, bottom: 0.6 }),
];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const t = clamp01(n); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const KEYS = Object.keys(wide[0]) as (keyof Pose)[];
const LAST = wide.length - 1, HORIZON = 7, INSIDE = 8;

export type HoleHandle = { dispose(): void };

export function createHole(canvas: HTMLCanvasElement, onDistance: (radii: number, inside: boolean) => void): HoleHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2);

  const U = {
    uRes: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector4() }, uLook: { value: new THREE.Vector2() },
    uUnit: { value: 1 }, uTime: { value: 0 }, uDisk: { value: 1 }, uBeam: { value: 0.8 }, uShift: { value: 0 }, uBend: { value: 1 }, uSky: { value: 1 }, uGas: { value: new THREE.Vector3() }, uRay: { value: new THREE.Vector3() },
  };
  const space = new THREE.Scene(), screen = new THREE.Scene();
  const holeMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: fullscreen, fragmentShader: hole, depthTest: false, depthWrite: false });
  space.add(new THREE.Mesh(quad, holeMat));
  const composer = new EffectComposer(renderer);
  composer.renderToScreen = false;
  composer.addPass(new RenderPass(space, flat));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.03, 0.6, 1);
  composer.addPass(bloom);
  const F = { uHole: { value: null as THREE.Texture | null }, uShade: { value: new THREE.Vector3() }, uEdge: { value: new THREE.Vector2(0.4, 0.6) }, uFade: { value: 1 } };
  const finishMat = new THREE.ShaderMaterial({ uniforms: F, vertexShader: fullscreen, fragmentShader: finish, depthTest: false, depthWrite: false });
  screen.add(new THREE.Mesh(quad, finishMat));

  /* ---------- layout ---------- */
  const sections = [...document.querySelectorAll<HTMLElement>('[data-stop]')];
  let spans: { top: number; dwell: number }[] = [];
  let edges: { l: number; r: number }[] = [];
  let vw = 1, vh = 1, path = wide, scale = 0;
  function layout() {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight;
    // Matches the two layouts in globals.css: copy below the picture, or beside it.
    path = vw / vh <= 1 || (vw < 820 && vh > 600) ? tall : wide;
    // Trace at most about two million pixels; the finished picture is soft enough to scale up.
    if (!scale) scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(2e6 / (vw * vh)));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(vw, vh, false);
    composer.setPixelRatio(scale);
    composer.setSize(vw, vh);
    U.uRes.value.set(Math.floor(vw * scale), Math.floor(vh * scale));
    // Size the view by its tighter side, so a tablet or a squarer window keeps the same composition instead of cropping it.
    U.uUnit.value = scale * (path === tall ? Math.min(vw * 1.3, vh * 0.62) : Math.min(vh, vw * 0.5625));
    // The shade behind the copy starts where the copy really ends, whatever the window size.
    edges = sections.map((s) => { const r = s.querySelector('.copy')!.getBoundingClientRect(); return { l: r.right / vw, r: r.left / vw }; });
    spans = sections.map((s) => ({ top: s.getBoundingClientRect().top + scrollY, dwell: Math.max(0, s.offsetHeight - innerHeight) }));
  }

  /** Stop k holds from 2k to 2k+1 and travels from 2k+1 to 2k+2. */
  function timeline() {
    const y = scrollY;
    for (let k = Math.min(LAST, spans.length - 1); k >= 0; k--) {
      const s = spans[k];
      if (y < s.top && k > 0) continue;
      if (k === LAST) return 2 * LAST + 1;
      if (k === 0) return 1 + clamp01(y / Math.max(1, spans[1].top)); // the opening moves from the first pixel of scroll
      if (y <= s.top + s.dwell) return 2 * k + (s.dwell ? clamp01((y - s.top) / s.dwell) : 1);
      return 2 * k + 1 + clamp01((y - s.top - s.dwell) / Math.max(1, spans[k + 1].top - s.top - s.dwell));
    }
    return 0;
  }

  /* ---------- what happens at each stop ---------- */
  let time = 0;
  /** Scroll drives every event, so it can be run backwards or paused. Reduced motion shows the middle of each one. */
  function act(u: number) {
    const part = (from: number, to: number) => clamp01((u - from) / (to - from)), ease = (from: number, to: number) => smooth(part(from, to));
    // Disk: a bright clump spirals in and falls. Last orbit: another one slips off the inner edge, seen up close.
    const near = u > 5, a = near ? 7.7 : 1.65, b = near ? 9.2 : 3.25;
    U.uGas.value.set(mix(near ? -14 : -19, 1, part(a, b)), near ? 6.07 : 5.4, u > a && u < b ? ease(a, a + 0.2) : 0);
    // Bright side: both halves arrive equal, then speed splits them.
    const split = ease(4.05, 4.45);
    U.uBeam.value = mix(now_.beam, mix(0.15, 1.2, split), ease(3.2, 3.8) * (1 - ease(5, 5.4)));
    U.uShift.value = split * (1 - ease(5, 5.5));
    // Arch: light runs straight, so the disk lies flat. Then gravity lifts the far side over the top.
    const bend = 1 - ease(5.35, 5.85) + ease(6.1, 6.46);
    U.uBend.value = bend; now_.e += 0.12 * (1 - bend);
    // Ring: one ray comes in, circles and leaves.
    U.uRay.value.set(mix(-8.8, 8.8, part(9.7, 10.9)), 13.12, ease(9.7, 9.8) * (1 - ease(11, 11.35)));
    // Horizon: starlight gains energy on the way down to someone hovering, so the shrinking sky brightens.
    U.uSky.value = u < 16 ? 1 + 0.8 * part(11.4, 12) + 1.2 * part(13.4, 14) + 2 * part(14, 15) + 5 * part(15, 15.6) : 1;
    // Time: seen from down here, everything outside runs faster.
    U.uTime.value = time + 14 * ease(11.7, 13.1);
  }

  /* ---------- frame ---------- */
  const now_ = pose({}), pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  function draw(u: number) {
    const k = Math.min(LAST, Math.floor(u / 2)), rest = u - 2 * k;
    const hold = clamp01(rest), f = clamp01(rest - 1), next = Math.min(LAST, k + 1);
    const e = k === 0 ? Math.sin((f * Math.PI) / 2) : smooth(f), A = path[k], B = path[next];
    for (const key of KEYS) now_[key] = mix(A[key], B[key], e);
    // Distance runs on a log scale from the horizon, so the last stretch down is as slow as the first.
    now_.d = 1 + Math.exp(mix(Math.log(A.d - 1), Math.log(B.d - 1), e));
    // Turn around while the view is dark, not while the disk fills the screen.
    if (A.look !== B.look) now_.look = mix(A.look, B.look, smooth((f - 0.3) / 0.55));
    const drift = (n: number) => (n === 0 || n >= HORIZON ? 0 : 0.09);
    const swing = f === 0 ? (hold - 0.5) * 2 * drift(k) : mix(drift(k), -drift(next), e);
    // While the horizon stop is held, sink to 0.35 of its height so the sky visibly closes. It starts low enough to keep the sky off the copy.
    const high = path === tall ? 1 : 0.95;
    const sink = k === HORIZON ? mix(mix(high, 0.35, hold), 1, e) : next === HORIZON ? mix(1, high, e) : 1;
    now_.d = 1 + (now_.d - 1) * sink;
    // Crossing: the sky closes to a point and goes out. Leaving: start close to the hole while it is dark, then pull back until the disk is one long line.
    let fade = 1;
    if (k === HORIZON) fade = 1 - smooth((f - 0.6) / 0.3);
    if (k === INSIDE) {
      fade = smooth((f - 0.2) / 0.35);
      if (f > 0) { Object.assign(now_, B); now_.d = 1 + Math.exp(mix(Math.log(2.2), Math.log(B.d - 1), smooth((f - 0.2) / 0.65))); }
    }
    act(u);
    U.uCam.value.set(now_.d, now_.e - pointer.y * 0.035, now_.a + swing + pointer.x * 0.06);
    U.uView.value.set(now_.x, now_.y, now_.roll, now_.zoom);
    U.uLook.value.set(now_.look, 0);
    U.uDisk.value = now_.glow;
    F.uShade.value.set(now_.left, now_.right, now_.bottom);
    F.uEdge.value.set(mix(edges[k].l, edges[next].l, e), mix(edges[k].r, edges[next].r, e));
    F.uFade.value = fade;
    if (fade > 0) { composer.render(); F.uHole.value = composer.readBuffer.texture; }
    renderer.setRenderTarget(null);
    renderer.render(screen, flat);
    onDistance(now_.d, fade === 0);
    const half = U.uUnit.value / scale / 2;
    focus.x = vw / 2 + now_.x * half; focus.y = vh / 2 - now_.y * half; focus.u = u;
    focus.followers.forEach((f) => f());
  }

  /* ---------- speed: trace fewer pixels when frames are slow, then stop the drifting gas ---------- */
  let slow = 0, frames = 0, calm = false;
  function watchSpeed(dt: number) {
    frames++; if (dt > 1 / 40) slow++;
    if (frames < 24) return;
    if (slow > 14) { if (scale > 0.45) { scale = Math.max(0.45, scale * 0.72); layout(); } else calm = true; }
    frames = slow = 0;
  }

  /*
   * The gas keeps turning for a few seconds after the last scroll or pointer move, then drawing stops.
   * That satisfies WCAG 2.2.2 without a pause button and leaves an idle page costing nothing.
   */
  const REST = 3400, WIND_DOWN = 1400;
  let raf = 0, prev = 0, u = 0, last = -1, stirred = 0, seenY = -1, stir = true, dirty = true;
  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.1, prev ? (now - prev) / 1000 : 0.016);
    prev = now;
    const want = timeline();
    if (reduced.matches) {
      const stop = Math.round((want - 0.5) / 2) * 2 + 0.5;
      if (stop === last && !dirty) return;
      time = 0; pointer.x = pointer.y = 0;
      draw(stop); last = stop; dirty = false;
      return;
    }
    if (last < 0) u = want;
    // A long jump cuts to just before the target and glides in, instead of whipping through every stop.
    if (Math.abs(want - u) > 3.2) {
      u = want - Math.sign(want - u);
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
    }
    u += (want - u) * (1 - Math.exp(-dt * 6));
    if (Math.abs(want - u) < 0.0004) u = want;
    if (stir || scrollY !== seenY) { stirred = now; seenY = scrollY; stir = false; }
    const life = 1 - smooth((now - stirred - REST) / WIND_DOWN);
    if ((life === 0 || calm) && u === want && !dirty) { frames = slow = 0; return; }
    dirty = false;
    if (!calm) time += dt * life;
    const ease = 1 - Math.exp(-dt * 4);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    draw(u); last = u;
    watchSpeed(dt);
  }

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || reduced.matches) return;
    stir = true;
    pointer.tx = (e.clientX / vw) * 2 - 1; pointer.ty = (e.clientY / vh) * 2 - 1;
  };
  const onResize = () => { layout(); dirty = true; };
  const onVisible = () => { cancelAnimationFrame(raf); prev = 0; if (!document.hidden) raf = requestAnimationFrame(tick); };
  const watcher = new ResizeObserver(onResize);
  watcher.observe(document.body);
  addEventListener('resize', onResize);
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', onVisible);
  reduced.addEventListener('change', onResize);

  layout();
  raf = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      watcher.disconnect();
      removeEventListener('resize', onResize);
      removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisible);
      reduced.removeEventListener('change', onResize);
      bloom.dispose(); composer.dispose(); quad.dispose(); holeMat.dispose(); finishMat.dispose(); renderer.dispose();
    },
  };
}
