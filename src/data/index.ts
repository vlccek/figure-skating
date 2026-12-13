import type { Trick } from '@/types';

import rawTricks from './tricks.json';

/**
 * Full curriculum loaded from `tricks.json`.
 * Structural integrity (unique ids, DAG prerequisites, valid video ranges,
 * valid mocap data) is enforced by `src/data/__tests__/tricks.spec.ts`.
 */
export const tricks: Trick[] = rawTricks as unknown as Trick[];

/** Quick lookup map of all tricks by their stable `id`. */
export const tricksById: Record<string, Trick> = tricks.reduce<Record<string, Trick>>(
  (map, trick) => {
    map[trick.id] = trick;
    return map;
  },
  {},
);

/** Safe lookup of a trick by id; returns `undefined` for unknown ids. */
export function getTrickById(id: string): Trick | undefined {
  return tricksById[id];
}
