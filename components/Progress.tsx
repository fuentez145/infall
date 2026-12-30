'use client';

import { useEffect } from 'react';
import { fallingText } from '@/lib/fall';
import { settleScroll } from '@/lib/settle';

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Marks the current section in every [data-spy] link, drives the bar at the top, and starts the falling text and the scroll settling. Works without WebGL. */
export default function Progress() {
  useEffect(() => {
    const stops = [...document.querySelectorAll<HTMLElement>('[data-stop]')], links = [...document.querySelectorAll<HTMLElement>('[data-spy]')];
    let queued = 0, current = '';
    const update = () => {
      queued = 0;
      const line = innerHeight * 0.45, last = stops[stops.length - 1];
      const here = stops.filter((s) => s.getBoundingClientRect().top <= line).pop()?.dataset.stop ?? 'hero';
      document.documentElement.style.setProperty('--progress', String(clamp01(scrollY / Math.max(1, last.getBoundingClientRect().top + scrollY))));
      if (here === current) return;
      current = here;
      links.forEach((l) => {
        if (l.dataset.spy!.split(' ').includes(here)) l.setAttribute('aria-current', 'location');
        else l.removeAttribute('aria-current');
      });
    };
    // The marker runs on a timer so it stays right when frames are slow; the text follows frames so it looks smooth.
    const queue = () => { if (!queued) queued = window.setTimeout(update, 40); };
    update();
    const stop = fallingText(), unsettle = settleScroll();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    return () => { stop(); unsettle(); clearTimeout(queued); removeEventListener('scroll', queue); removeEventListener('resize', queue); };
  }, []);
  return <span className="bar" aria-hidden="true" />;
}
