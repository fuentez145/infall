import { focus } from './focus';

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const t = clamp01(n); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How hard the hole pulls on each headline as you leave it, from a nudge to everything. */
const PULL: Record<string, number> = { hero: 0.12, disk: 0.3, 'bright-side': 0.42, arch: 0.55, 'last-orbit': 0.7, ring: 0.82, time: 0.92, horizon: 1 };
/** How far below its resting place, in screens, a stop's copy starts to show, and over what distance. */
const ARRIVE: Record<string, [number, number]> = { horizon: [0.01, 0.12], inside: [0, 0.09] };
/** Past the horizon the pull is over: these headlines drift out from the hole instead. The number is how far. */
const DRIFT: Record<string, number> = { inside: 0.35, end: 0.1 };

/** rank runs from 0, nearest the hole, to 1. x and y are the resting centre on screen. */
type Letter = { el: HTMLElement; x: number; y: number; rank: number };

/** Leaving: stretched towards the hole, reddened, and swallowed. t runs 0 to 1. */
function fallIn(l: Letter, t: number, g: number) {
  const fallen = t ** 2.4 * mix(0.05, 1, g), turn = -1.1 * g * fallen, c = Math.cos(turn), s = Math.sin(turn);
  const dx = (l.x - focus.x) * (1 - fallen), dy = (l.y - focus.y) * (1 - fallen);
  const x = dx * c - dy * s, y = dx * s + dy * c, a = Math.atan2(y, x);
  const long = 1 + 2.4 * g * t ** 1.4, size = (1 - fallen) ** 0.6;
  l.el.style.transform = `translate(${(focus.x + x - l.x).toFixed(1)}px,${(focus.y + y - l.y).toFixed(1)}px) rotate(${a.toFixed(3)}rad) scale(${(long * size).toFixed(3)},${(size / Math.sqrt(long)).toFixed(3)}) rotate(${(-a).toFixed(3)}rad)`;
  const red = smooth(t * 1.2) * g, from = mix(0.3, 0.72, g);
  l.el.style.color = `rgb(${Math.round(mix(251, 255, red))} ${Math.round(mix(238, 104, red))} ${Math.round(mix(241, 76, red))})`;
  l.el.style.opacity = (1 - smooth((t - from) / (1 - from))).toFixed(3);
}

/**
 * Arriving: bent around the hole the way it bends light, more the closer the letter is, then straightening. q runs 1 to 0.
 * Beside the hole, way picks the direction that swings up, clear of the paragraph. Below it (way 0) the line wraps around the hole, so no letter leaves a narrow screen.
 */
function bendIn(l: Letter, q: number, g: number, drift: number | undefined, way: number) {
  const dx = l.x - focus.x, dy = l.y - focus.y, far = Math.hypot(dx, dy) || 1;
  const near = Math.min(1.3, (0.42 * Math.min(innerWidth, innerHeight)) / far), bend = drift === undefined ? mix(0.4, 1, g) : 0;
  const turn = way * 0.75 * bend * near * q ** 1.6, out = drift === undefined ? 1 + 0.16 * bend * q * q : 1 - drift * q * q;
  const c = Math.cos(turn), s = Math.sin(turn);
  let x = (dx * c - dy * s) * out, y = (dx * s + dy * c) * out;
  if (!way && drift === undefined) { const arc = dx / Math.max(1, dy), b = bend * q ** 0.8; x = mix(dx, dy * Math.sin(arc), b); y = mix(dy, dy * Math.cos(arc), b); }
  const a = Math.atan2(y, x);
  l.el.style.transform = `translate(${(x - dx).toFixed(1)}px,${(y - dy).toFixed(1)}px) rotate(${(a + turn * 0.5).toFixed(3)}rad) scale(1,${(1 + 1.1 * bend * near * q).toFixed(3)}) rotate(${(-a).toFixed(3)}rad)`;
  l.el.style.color = '';
  l.el.style.opacity = (1 - smooth((q - 0.25) / 0.65)).toFixed(3);
}

/**
 * Moves each stop's copy with the picture. Headlines come in bent and leave by falling into the hole, letter by letter;
 * paragraphs only fade and lean, so they stay readable. Scroll drives all of it, so it also runs backwards.
 */
export function fallingText() {
  const root = document.documentElement, reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // The same test as globals.css: copy below the picture, or beside it.
  const below = matchMedia('(max-width: 819px) and (min-height: 601px), (max-aspect-ratio: 1/1)');
  const all = [...document.querySelectorAll<HTMLElement>('[data-stop]')];
  const stops = all.map((el, k) => {
    const copy = el.querySelector<HTMLElement>('.copy')!, id = el.dataset.stop!;
    return {
      el, k, id, copy, pin: el.querySelector<HTMLElement>('.pin')!, last: k === all.length - 1, pull: PULL[id] as number | undefined,
      letters: [...copy.querySelectorAll<HTMLElement>('.letter')].map((l): Letter => ({ el: l, x: 0, y: 0, rank: 0 })),
      blocks: [...copy.children].filter((b) => !/^H[12]$/.test(b.tagName)) as HTMLElement[],
      measured: false, bent: false, touched: false,
    };
  });
  type Stop = (typeof stops)[number];

  const straighten = (s: Stop) => { if (s.bent) for (const l of s.letters) l.el.style.cssText = ''; s.bent = false; };
  /** Off screen everything is plain text again, for print, reader modes and page search. */
  const release = (s: Stop) => {
    if (!s.touched) return;
    straighten(s);
    s.copy.style.cssText = '';
    for (const b of s.blocks) b.style.cssText = '';
    s.touched = false;
  };
  const measure = (s: Stop) => {
    straighten(s); s.copy.style.transform = '';
    const p = s.pin.getBoundingClientRect(), right = s.el.classList.contains('right');
    for (const l of s.letters) { const r = l.el.getBoundingClientRect(); l.x = r.x + r.width / 2 - p.x; l.y = r.y + r.height / 2 - p.y; }
    const key = (l: Letter) => (below.matches ? l.y + l.x * 0.15 : (right ? l.x : -l.x) + l.y * 0.2);
    const keys = s.letters.map(key), lo = Math.min(...keys), hi = Math.max(...keys);
    s.letters.forEach((l, i) => { l.rank = (keys[i] - lo) / Math.max(1, hi - lo); });
    s.measured = true;
  };

  function place() {
    const h = innerHeight, gl = root.dataset.gl === 'on' && focus.u >= 0;
    for (const s of stops) {
      const r = s.el.getBoundingClientRect(), rawOut = (h - r.bottom) / h, rawIn = r.top / h;
      const pinned = getComputedStyle(s.pin).position === 'sticky';
      // On phones the picker scrolls instead of being pinned, but the disk still lights up behind it as it leaves.
      if (reduced.matches || rawOut >= 1 || rawIn >= 1 || !(pinned || (gl && s.id === 'inside'))) { release(s); continue; }

      // Follow the picture, which eases after the scroll position, so text and hole always agree. In screens, like the raw values.
      const dwell = Math.max(0, r.height - h) / h, p = focus.u - 2 * s.k;
      let out = rawOut, in_ = rawIn;
      if (gl) {
        in_ = p < 0 ? -p : -Math.min(1, p) * dwell;
        if (!s.last) out = s.k === 0 ? (focus.u - 1) * (1 + dwell) - dwell : p - 1;
      }
      if (s.k === 0) in_ = -1;

      const [late, over] = ARRIVE[s.id] ?? [0.02, 0.18], settle = s.id in DRIFT ? 0 : Math.min(0.1, dwell * 0.4);
      const q = clamp01((in_ + settle) / (late + over + settle)), t = s.pull === undefined ? 0 : clamp01((out - 0.03) / 0.52);
      // The last stop leaves for the footer rather than another view, so it stays readable for longer.
      const o = 1 - clamp01(Math.max((out - (s.last ? 0.5 : 0.03)) / 0.17, (in_ - late) / over));
      // Paragraphs wait until their headline has nearly settled.
      const text = s.pull === undefined || s.k === 0 ? o : 1 - clamp01(Math.max((out - 0.03) / 0.17, (in_ + settle * 0.6) / (over * 0.6)));
      const gone = s.pull === undefined ? o === 0 : t === 1 || q === 1;
      if (q === 0 && t === 0 && o === 1 && rawOut <= 0 && rawIn <= 0) { release(s); continue; }

      s.touched = true;
      if (pinned && !s.measured) measure(s);
      // Hold the copy where it rests while its section slides past, so nothing runs under the header.
      const hold = !pinned || (s.last && rawOut > 0) ? 0 : rawOut > 0 ? rawOut * h : rawIn > 0 ? -rawIn * h : 0;
      s.copy.style.transform = hold ? `translateY(${hold.toFixed(1)}px)` : '';
      s.copy.style.opacity = gone ? '0' : s.pull === undefined && o < 1 ? o.toFixed(3) : '';
      s.copy.style.pointerEvents = gone ? 'none' : '';
      if (s.pull !== undefined) {
        const lean = clamp01((out - 0.03) / 0.17) * s.pull * 46, dx = focus.x - innerWidth / 2, dy = focus.y - h / 2, d = Math.hypot(dx, dy) || 1;
        for (const b of s.blocks) {
          b.style.opacity = text === 1 ? '' : text.toFixed(3);
          b.style.transform = lean ? `translate(${((dx / d) * lean).toFixed(1)}px,${((dy / d) * lean).toFixed(1)}px)` : '';
        }
      }
      if (!pinned || gone || (q === 0 && t === 0)) { straighten(s); continue; }
      s.bent = true;
      for (const l of s.letters) {
        if (t > 0) fallIn(l, clamp01(t * 1.6 - l.rank * 0.6), s.pull!);
        else bendIn(l, clamp01(q * 1.4 - l.rank * 0.4), s.pull ?? 0, DRIFT[s.id], below.matches ? 0 : s.el.classList.contains('right') ? -1 : 1);
      }
    }
  }

  let frame = 0;
  const queue = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; place(); }); };
  const remeasure = () => { for (const s of stops) s.measured = false; queue(); };
  place();
  focus.followers.add(place);
  document.fonts.ready.then(remeasure);
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', remeasure);
  reduced.addEventListener('change', queue);
  return () => {
    focus.followers.delete(place);
    cancelAnimationFrame(frame);
    removeEventListener('scroll', queue); removeEventListener('resize', remeasure); reduced.removeEventListener('change', queue);
  };
}
