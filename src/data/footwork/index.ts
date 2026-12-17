import type { FootworkAnimation } from '@/types'
import { buildFootworkAnimation, type MoveSpec } from '@/utils/footworkBuilder'

import { BASICS_MOVES } from './moves/basics'
import { FIGURE_MOVES } from './moves/figure'
import { FREESTYLE_MOVES } from './moves/freestyle'

/** All declarative move specs keyed by `trickId` (authoring guide: `docs/FOOTWORK.md`). */
export const footworkMoveSpecs: Record<string, MoveSpec> = Object.fromEntries(
  [...BASICS_MOVES, ...FIGURE_MOVES, ...FREESTYLE_MOVES].map((spec) => [spec.trickId, spec]),
)

/** Trick ids that have a 2D footwork animation. */
export const footworkTrickIds: readonly string[] = Object.keys(footworkMoveSpecs)

const cache = new Map<string, FootworkAnimation>()

/**
 * Safe lookup for a trick's 2D footwork animation; returns `undefined` if absent.
 * Animations are built from their `MoveSpec` on first access and cached.
 */
export function getFootworkByTrickId(trickId: string): FootworkAnimation | undefined {
  const cached = cache.get(trickId)
  if (cached) return cached
  const spec = footworkMoveSpecs[trickId]
  if (!spec) return undefined
  const built = buildFootworkAnimation(spec)
  cache.set(trickId, built)
  return built
}
