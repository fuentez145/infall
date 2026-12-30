/** How far into a stop, in screens, the headline has straightened and the view is lined up. */
const LINED_UP = 0.12;
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ']);

/**
 * Scroll snapping, the gentle kind: stop between two views and the page glides on to the one you were heading for.
 * Inside a stop nothing pulls, so its event can be scrubbed freely. CSS scroll-snap is not used because it would pull
 * a single notch of a mouse wheel straight back. Only real input arms it, so links, page search and scripts are left alone.
 */
export function settleScroll() {
  const off = matchMedia('(prefers-reduced-motion: reduce), (max-height: 600px)');
  const stops = [...document.querySelectorAll<HTMLElement>('[data-stop]')];
  let timer = 0, frame = 0, armed = false, held = false, way = 0, seen = scrollY;

  /** Where to glide to from here, or null when the page already rests inside a stop or in the footer. */
  function target() {
    const h = innerHeight, y = scrollY;
    for (let k = 0; k < stops.length - 1; k++) {
      const a = stops[k].getBoundingClientRect(), b = stops[k + 1].getBoundingClientRect();
      const from = Math.max(a.top, a.bottom - h) + y, pinned = getComputedStyle(stops[k + 1].querySelector('.pin')!).position === 'sticky';
      // Going further into a view that is not pinned would push its headline under the header.
      const to = b.top + y + (pinned ? Math.min(LINED_UP * h, Math.max(0, b.height - h)) : 0);
      if (y > from + 2 && y < to - 2) return way < 0 ? from : to;
    }
    return null;
  }

  function cancel() { cancelAnimationFrame(frame); frame = 0; }
  function glide(to: number) {
    const from = scrollY, ms = 450 + (1000 * Math.abs(to - from)) / innerHeight;
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / ms);
      scrollTo({ top: from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2), behavior: 'instant' });
      frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  }
  function rest() {
    if (!armed || held || frame) return;
    armed = false;
    if (off.matches || (visualViewport?.scale ?? 1) > 1.01 || document.documentElement.dataset.gl === 'off') return;
    const to = target();
    if (to !== null) glide(Math.round(to));
  }
  const wait = () => { clearTimeout(timer); timer = window.setTimeout(rest, 150); };

  const onScroll = () => {
    if (scrollY !== seen) way = Math.sign(scrollY - seen);
    seen = scrollY;
    if (!frame) wait();
  };
  const onInput = () => { cancel(); armed = true; };
  const onKey = (e: KeyboardEvent) => { cancel(); if (SCROLL_KEYS.has(e.key)) armed = true; };
  const onTouch = (e: TouchEvent) => { cancel(); held = e.touches.length > 0; if (e.type === 'touchmove') armed = true; if (!held) wait(); };

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('wheel', onInput, { passive: true });
  addEventListener('keydown', onKey);
  addEventListener('pointerdown', cancel, { passive: true });
  for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) addEventListener(t, onTouch, { passive: true });
  return () => {
    cancel(); clearTimeout(timer);
    removeEventListener('scroll', onScroll); removeEventListener('wheel', onInput); removeEventListener('keydown', onKey); removeEventListener('pointerdown', cancel);
    for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) removeEventListener(t, onTouch);
  };
}
