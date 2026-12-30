'use client';

import { useEffect, useRef } from 'react';
import type { HoleHandle } from '@/lib/hole-scene';
import { hoursAway, sayHours } from '@/lib/physics';

/** Fixed 3D backdrop. The page reads fine without it: if WebGL fails or is lost, a still image takes its place. */
export default function Hole() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const gauge = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const root = document.documentElement;
    let dead = false, shown = '';
    let made: HoleHandle | undefined;
    // Called after every drawn frame. The still stays up until the first one, so loading never flashes black.
    const say = (d: number, inside: boolean) => {
      if (root.dataset.gl !== 'on') root.dataset.gl = 'on';
      const text = inside ? 'inside' : `${d.toFixed(d < 1.1 ? 3 : d < 2 ? 2 : 1)}×`;
      if (text === shown || !gauge.current) return;
      shown = text;
      gauge.current.toggleAttribute('data-inside', inside);
      if (inside) return;
      const [far, hours] = gauge.current.querySelectorAll('b');
      far.textContent = text;
      hours.textContent = sayHours(hoursAway(d));
    };
    const start = async () => {
      try {
        const { createHole } = await import('@/lib/hole-scene');
        if (dead) return;
        made = createHole(el, say);
      } catch {
        root.dataset.gl = 'off';
      }
    };
    // The browser can take the GPU away at any time. Show the still, then rebuild if it comes back.
    const lost = (e: Event) => { e.preventDefault(); root.dataset.gl = 'lost'; };
    const restored = () => { made?.dispose(); made = undefined; void start(); };
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', restored);
    void start();
    return () => {
      dead = true;
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', restored);
      made?.dispose();
    };
  }, []);

  return (
    <>
      <div className="stage" aria-hidden="true"><canvas ref={canvas} /></div>
      <p className="gauge" ref={gauge} aria-hidden="true">
        <span className="out"><i>Distance: </i><b>15.2×</b> the hole&rsquo;s radius<i className="clock">1 hour here is <b>1 h 2 min</b> far away</i></span>
        <span className="in">Inside the horizon</span>
      </p>
    </>
  );
}
