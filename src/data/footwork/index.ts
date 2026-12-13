import type { FootworkAnimation } from '@/types'

import { BASICS_FOOTWORK_ANIMATIONS } from './basics'
import { FIGURE_FOOTWORK_ANIMATIONS } from './figure'
import { FREESTYLE_FOOTWORK_ANIMATIONS } from './freestyle'

/** Unified lookup map of all 2D top-down footwork animations keyed by `trickId`. */
export const footworkAnimationsByTrickId: Record<string, FootworkAnimation> = {
  ...BASICS_FOOTWORK_ANIMATIONS,
  ...FIGURE_FOOTWORK_ANIMATIONS,
  ...FREESTYLE_FOOTWORK_ANIMATIONS,
}

/** Safe lookup for a trick's 2D footwork animation; returns `undefined` if absent. */
export function getFootworkByTrickId(trickId: string): FootworkAnimation | undefined {
  return footworkAnimationsByTrickId[trickId]
}
