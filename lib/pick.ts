import { useSyncExternalStore } from 'react';
import type { Hole } from './story';

/** The black hole the visitor picked. The picker sets it and the ending uses it. */
const FIRST = 'sagittarius-a';
let id: Hole['id'] = FIRST;
const watchers = new Set<() => void>();
export const pick = (next: Hole['id']) => { id = next; watchers.forEach((f) => f()); };
export const usePicked = () => useSyncExternalStore<Hole['id']>((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => id, () => FIRST);
