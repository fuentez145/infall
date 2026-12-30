/** Runs inside the page: animation frames advance only when a script asks, so slow rendering cannot change the result. */
export function steppedClock() {
  let now = 0, id = 0; const q = new Map();
  window.requestAnimationFrame = (f) => { q.set(++id, f); return id; };
  window.cancelAnimationFrame = (i) => q.delete(i);
  // Settling needs the maths, not the pixels: drop draw calls until the frame that is captured.
  let mute = false;
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const real = WebGL2RenderingContext.prototype[f];
    WebGL2RenderingContext.prototype[f] = function (...a) { if (!mute) real.apply(this, a); };
  }
  // Reduced motion draws only when the stop changes, so it must never be muted.
  window.__settle = (ms, n) => { mute = !matchMedia('(prefers-reduced-motion: reduce)').matches; window.__step(ms, n); mute = false; window.__step(1, 1); };
  window.__step = (ms, n = 1) => { for (let i = 0; i < n; i++) { now += ms; const run = [...q.values()]; q.clear(); run.forEach((f) => f(now)); } };
}
