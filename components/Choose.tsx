'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Headline from '@/components/Headline';
import { pick, usePicked } from '@/lib/pick';
import { EARTH_TO_SUN, EARTH_WIDTH, heightLeft, longestSeconds, NEPTUNE_ORBIT_WIDTH, sayTime, sayWidth, SUN_WIDTH, widthKm } from '@/lib/physics';
import { holes, type Hole } from '@/lib/story';

/** The black hole drawn to scale beside something familiar. */
function Scale({ hole }: { hole: Hole }) {
  const km = widthKm(hole.suns);
  if (hole.id === 'gaia-bh3') {
    const r = 64, dot = (r * km) / EARTH_WIDTH;
    return (
      <>
        <circle className="known" cx="160" cy="75" r={r} />
        <text x="160" y="46" textAnchor="middle">Earth</text>
        <circle className="speck" cx="160" cy="84" r={dot} />
        <path className="lead" d="M165 84H244" />
        <text x="249" y="88">{hole.name}</text>
      </>
    );
  }
  if (hole.id === 'sagittarius-a') {
    const span = 280;
    return (
      <>
        <path className="known" d="M20 70H300" />
        <circle className="speck" cx="20" cy="70" r={(span * SUN_WIDTH) / EARTH_TO_SUN / 2} />
        <path className="known" d="M300 64V76" />
        <text x="14" y="96">Sun</text>
        <text x="306" y="96" textAnchor="end">Earth</text>
        <circle className="hole" cx="160" cy="70" r={(span * km) / EARTH_TO_SUN / 2} />
        <text x="160" y="116" textAnchor="middle">{hole.name}</text>
      </>
    );
  }
  const r = 70;
  return (
    <>
      <circle className="hole" cx="160" cy="75" r={r} />
      <circle className="known" cx="160" cy="62" r={(r * NEPTUNE_ORBIT_WIDTH) / km} />
      <text x="160" y="100" textAnchor="middle">Neptune’s orbit</text>
      <text x="238" y="30">{hole.name}</text>
    </>
  );
}

/** What the countdown shows: a clock for hours, tenths for seconds, and the full fraction for a blink. */
function sayLeft(total: number, left: number) {
  if (total < 1) return left ? total.toFixed(4) : '0';
  if (total < 120) return left.toFixed(1);
  const s = Math.floor(left), two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/** Your remaining time, running down at its true speed. */
function Countdown({ total, state, over }: { total: number; state: State; over: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const time = box.current!.querySelector('strong')!, dot = box.current!.querySelector('.you')!;
    const show = (left: number) => {
      const text = sayLeft(total, left);
      if (time.textContent !== text) time.textContent = text;
      dot.setAttribute('cx', (12 + 296 * (1 - heightLeft(1 - left / total))).toFixed(1));
    };
    if (state !== 'falling') { if (state === 'ready') show(total); return; }
    let frame = 0, start = 0;
    const tick = (now: number) => {
      start ||= now;
      const left = Math.max(0, total - (now - start) / 1000);
      show(left);
      if (left > 0) frame = requestAnimationFrame(tick); else over();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total, state, over]);
  const unit = total < 120 ? 'seconds' : 'hours, minutes, seconds';
  return (
    <div ref={box} data-state={state}>
      <strong aria-hidden="true">{sayLeft(total, total)}</strong>
      <span className="unit" aria-hidden="true">{unit}</span>
      <svg viewBox="0 0 320 44" aria-hidden="true">
        <path className="known" d="M12 14H308" /><path className="known" d="M12 8V20" />
        <circle className="speck" cx="308" cy="14" r="3" /><circle className="you" cx="12" cy="14" r="7" />
        <text x="4" y="40">Horizon</text><text x="316" y="40" textAnchor="end">Centre</text>
      </svg>
      <p role="status">{state === 'ready' ? 'See how long that is in real time.' : state === 'falling' ? 'Falling, in real time.' : 'That was all of it, in real time.'}</p>
    </div>
  );
}

type State = 'ready' | 'falling' | 'over';

/** Pick a real black hole and fall: the time you would have left runs down for real. */
export default function Choose() {
  const id = usePicked(), it = holes.find((h) => h.id === id)!;
  const [run, setRun] = useState<{ state: State; n: number }>({ state: 'ready', n: 0 });
  const start = () => setRun((r) => ({ state: 'falling', n: r.n + 1 }));
  const over = useCallback(() => setRun((r) => ({ ...r, state: 'over' })), []);
  return (
    <div className="copy choose">
      <div className="ask">
        <h2><Headline>How long would you last?</Headline></h2>
        <p>Once you cross the horizon, this is the longest you could have left. Pick one to start falling.</p>
      </div>
      <div className="pick">
        <fieldset>
          <legend className="sr">Pick a real black hole</legend>
          {holes.map((h) => (
            <label key={h.id}>
              <input type="radio" name="hole" value={h.id} checked={h.id === id} onChange={() => { pick(h.id); start(); }} />
              <span className="row">
                <span><b>{h.name}</b><small>{h.about}</small></span>
                <strong>{sayTime(longestSeconds(h.suns))}</strong>
              </span>
            </label>
          ))}
        </fieldset>
        <p className="fate" aria-live="polite" aria-atomic="true">{it.fate}</p>
      </div>
      <div className="run">
        <Countdown key={`${id}-${run.n}`} total={longestSeconds(it.suns)} state={run.state} over={over} />
        <button type="button" onClick={() => (run.state === 'falling' ? setRun((r) => ({ state: 'ready', n: r.n + 1 })) : start())}>
          {run.state === 'falling' ? 'Stop' : run.state === 'over' ? 'Fall once more' : `Fall into ${it.name}`}
        </button>
      </div>
      <figure>
        <svg viewBox="0 0 320 150" aria-hidden="true"><Scale hole={it} /></svg>
        <figcaption><b>{sayWidth(widthKm(it.suns))} wide.</b> {it.across} {it.where}</figcaption>
      </figure>
    </div>
  );
}
