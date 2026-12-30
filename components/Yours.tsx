'use client';

import { longestSeconds, sayTime } from '@/lib/physics';
import { usePicked } from '@/lib/pick';
import { holes } from '@/lib/story';

/** The ending, in terms of the black hole the visitor picked. */
export default function Yours() {
  const id = usePicked(), it = holes.find((h) => h.id === id)!;
  return <p>Inside {it.name}, you would have had {sayTime(longestSeconds(it.suns))} at most.</p>;
}
