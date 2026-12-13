import type { Trick } from '@/types';

import rawFsiksTricks from './fsiks-tricks.json';
import rawCoreTricks from './tricks.json';

/**
 * Full curriculum combining the 29 core tricks (`tricks.json`) and
 * 12 FSIKS Tricktionary freestyle tricks (`fsiks-tricks.json`).
 * Structural integrity (unique ids, DAG prerequisites, valid footwork &
 * mocap files) is enforced by `src/data/__tests__/tricks.spec.ts`.
 */
export const tricks: Trick[] = [
  ...(rawCoreTricks as unknown as Trick[]),
  ...(rawFsiksTricks as unknown as Trick[]),
];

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
