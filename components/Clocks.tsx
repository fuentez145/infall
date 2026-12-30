'use client';

import { useEffect, useRef } from 'react';
import { focus } from '@/lib/focus';
import { hoursAway, sayHours } from '@/lib/physics';

const HEIGHT = 1.5, STOP = 6; // horizon radii, and this stop's place in lib/hole-scene.ts

function Dial({ name, hours }: { name: string; hours: number }) {
  return (
    <div className="dial">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => <path key={n} d={n % 3 ? 'M50 8V13' : 'M50 8V17'} transform={`rotate(${n * 30} 50 50)`} />)}
        <path className="hour" d="M50 50V29" transform={`rotate(${hours * 30} 50 50)`} />
        <path className="minute" d="M50 50V16" transform={`rotate(${hours * 360} 50 50)`} />
      </svg>
      <span>{name}<b>{sayHours(hours)}</b></span>
    </div>
  );
}

/** Two clocks that run while you scroll through the stop: yours, and one far away. Without 3D or motion they show the finished hour. */
export default function Clocks() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dials = [...box.current!.querySelectorAll('.dial')].map((d, i) => ({ rate: i ? hoursAway(HEIGHT) : 1, hour: d.querySelector('.hour')!, minute: d.querySelector('.minute')!, text: d.querySelector('b')! }));
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let shown = 1;
    const run = () => {
      const p = still.matches ? 1 : Math.min(1, Math.max(0, (focus.u - 2 * STOP) / 0.85));
      if (p === shown) return;
      shown = p;
      for (const d of dials) {
        d.hour.setAttribute('transform', `rotate(${(p * d.rate * 30).toFixed(1)} 50 50)`);
        d.minute.setAttribute('transform', `rotate(${(p * d.rate * 360).toFixed(1)} 50 50)`);
        d.text.textContent = sayHours(p * d.rate);
      }
    };
    focus.followers.add(run);
    return () => { focus.followers.delete(run); };
  }, []);
  return <div className="clocks" ref={box} aria-hidden="true"><Dial name="You" hours={1} /><Dial name="Far away" hours={hoursAway(HEIGHT)} /></div>;
}
