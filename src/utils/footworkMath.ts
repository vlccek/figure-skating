import type {
  BladeEdge,
  FootKeyframe,
  FootworkAnimation,
  FootworkPhase,
  SkateDirection,
} from '@/types'

/** Interpolated pose of a single skate at normalized time `t` in `[0, 1]`. */
export interface InterpolatedFootPose {
  t: number
  x: number
  y: number
  angleDeg: number
  edge: BladeEdge
  direction: SkateDirection
  onIce: boolean
  weight: number
}

/** Continuous SVG polyline segment with uniform ice-contact and edge style. */
export interface TraceSegment {
  pathD: string
  edge: BladeEdge
  onIce: boolean
}

/** Point on the ice where a toepick strike occurs. */
export interface ToepickPoint {
  t: number
  x: number
  y: number
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100
}

function getSortedKeyframes(keyframes: readonly FootKeyframe[]): readonly FootKeyframe[] {
  for (let i = 1; i < keyframes.length; i += 1) {
    if (keyframes[i]!.t < keyframes[i - 1]!.t) {
      return [...keyframes].sort((a, b) => a.t - b.t)
    }
  }
  return keyframes
}

/**
 * Interpolates between two heading angles in degrees.
 *
 * - For step deltas `<= 180°` or intentional continuous multi-turn rotations
 *   (any endpoint outside `[-180, 180]` or `|b - a| >= 360`), performs direct
 *   linear interpolation `a + (b - a) * u` so multi-turn spins (`0 -> -360 -> -540`)
 *   rotate smoothly without wrapping backwards.
 * - For wrapped single-turn transitions across `±180°` (both endpoints within
 *   `[-180, 180]` and `180 < |b - a| < 360`, e.g. `170 -> -170`), takes the
 *   shortest angular path (`+20°`).
 */
export function interpolateAngle(a: number, b: number, u: number): number {
  const diff = b - a
  if (
    Math.abs(diff) <= 180 ||
    Math.abs(a) > 180 ||
    Math.abs(b) > 180 ||
    Math.abs(diff) >= 360
  ) {
    return a + diff * u
  }

  const shortestDelta = ((((diff + 180) % 360) + 360) % 360) - 180
  return a + shortestDelta * u
}

/**
 * Linearly interpolates a skate's `(x, y, weight)` and `angleDeg` at normalized
 * time `t` (clamped to `[0, 1]`).
 */
export function interpolateFootPose(
  keyframes: readonly FootKeyframe[],
  t: number,
): InterpolatedFootPose {
  const clampedT = clamp01(t)
  if (keyframes.length === 0) {
    return {
      t: clampedT,
      x: 0,
      y: 0,
      angleDeg: 0,
      edge: 'air',
      direction: 'forward',
      onIce: false,
      weight: 0,
    }
  }

  const sorted = getSortedKeyframes(keyframes)
  const first = sorted[0]!
  if (sorted.length === 1 || clampedT <= first.t) {
    return {
      t: clampedT,
      x: first.x,
      y: first.y,
      angleDeg: first.angleDeg,
      edge: first.edge,
      direction: first.direction,
      onIce: first.onIce,
      weight: clamp01(first.weight),
    }
  }

  const last = sorted[sorted.length - 1]!
  if (clampedT >= last.t) {
    return {
      t: clampedT,
      x: last.x,
      y: last.y,
      angleDeg: last.angleDeg,
      edge: last.edge,
      direction: last.direction,
      onIce: last.onIce,
      weight: clamp01(last.weight),
    }
  }

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i]!
    const b = sorted[i + 1]!
    if (clampedT <= b.t) {
      if (clampedT === b.t) {
        return {
          t: clampedT,
          x: b.x,
          y: b.y,
          angleDeg: b.angleDeg,
          edge: b.edge,
          direction: b.direction,
          onIce: b.onIce,
          weight: clamp01(b.weight),
        }
      }

      const span = b.t - a.t
      const u = span > 0 ? (clampedT - a.t) / span : 0
      return {
        t: clampedT,
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        angleDeg: interpolateAngle(a.angleDeg, b.angleDeg, u),
        edge: a.edge,
        direction: a.direction,
        onIce: a.onIce,
        weight: clamp01(a.weight + (b.weight - a.weight) * u),
      }
    }
  }

  return {
    t: clampedT,
    x: last.x,
    y: last.y,
    angleDeg: last.angleDeg,
    edge: last.edge,
    direction: last.direction,
    onIce: last.onIce,
    weight: clamp01(last.weight),
  }
}

/**
 * Builds SVG `M ... L ...` trace segments up to `upToT`, splitting whenever
 * `(onIce, edge)` changes and ending at the interpolated point at `upToT`.
 */
export function buildFootTraceSegments(
  keyframes: readonly FootKeyframe[],
  upToT: number,
): TraceSegment[] {
  const clampedT = clamp01(upToT)
  if (keyframes.length < 2) return []

  const sorted = getSortedKeyframes(keyframes)
  if (clampedT <= sorted[0]!.t) return []

  const segments: TraceSegment[] = []
  let activePoints: Array<{ x: number; y: number }> = []
  let activeEdge: BladeEdge | null = null
  let activeOnIce: boolean | null = null

  const flushSegment = (): void => {
    if (activePoints.length >= 2 && activeEdge !== null && activeOnIce !== null) {
      const commands = activePoints.map((pt, index) => {
        const prefix = index === 0 ? 'M' : 'L'
        return `${prefix} ${roundCoord(pt.x)} ${roundCoord(pt.y)}`
      })
      segments.push({
        pathD: commands.join(' '),
        edge: activeEdge,
        onIce: activeOnIce,
      })
    }
    activePoints = []
    activeEdge = null
    activeOnIce = null
  }

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i]!
    const b = sorted[i + 1]!
    if (clampedT <= a.t) break

    const span = b.t - a.t
    let endX = b.x
    let endY = b.y
    const reachesEnd = clampedT >= b.t
    if (!reachesEnd) {
      const u = span > 0 ? (clampedT - a.t) / span : 0
      endX = a.x + (b.x - a.x) * u
      endY = a.y + (b.y - a.y) * u
    }

    if (activeEdge !== a.edge || activeOnIce !== a.onIce) {
      flushSegment()
      activeEdge = a.edge
      activeOnIce = a.onIce
      activePoints = [{ x: a.x, y: a.y }]
    }

    activePoints.push({ x: endX, y: endY })

    if (!reachesEnd) break
  }

  flushSegment()
  return segments
}

/** Collects all toepick contact points reached at or before `upToT`. */
export function collectToepickPoints(
  keyframes: readonly FootKeyframe[],
  upToT: number,
): ToepickPoint[] {
  const clampedT = clamp01(upToT)
  const sorted = getSortedKeyframes(keyframes)
  const points: ToepickPoint[] = []
  for (const kf of sorted) {
    if (kf.t <= clampedT && kf.edge === 'toepick') {
      points.push({ t: kf.t, x: kf.x, y: kf.y })
    }
  }
  return points
}

function mirrorKeyframe(kf: FootKeyframe, width: number): FootKeyframe {
  return {
    ...kf,
    x: roundCoord(width - kf.x),
    angleDeg: roundCoord(180 - kf.angleDeg),
  }
}

/**
 * Mirrors a 2D footwork animation horizontally across `viewBox.width` and swaps
 * `leftFoot` and `rightFoot` so CW and CCW skaters can study both directions.
 */
export function mirrorFootworkAnimation(animation: FootworkAnimation): FootworkAnimation {
  const { width } = animation.viewBox
  return {
    ...animation,
    leftFoot: animation.rightFoot.map((kf) => mirrorKeyframe(kf, width)),
    rightFoot: animation.leftFoot.map((kf) => mirrorKeyframe(kf, width)),
    phases: animation.phases.map((phase) => ({ ...phase })),
  }
}

/**
 * Finds the active phase containing normalized time `t`.
 * At shared phase boundaries (`phaseA.endT === phaseB.startT`), prefers the
 * newly starting phase (`startT <= t < endT`), falling back to `startT <= t <= endT`
 * so `t = 1` still highlights the final phase.
 */
export function findActivePhase(
  phases: readonly FootworkPhase[],
  t: number,
): FootworkPhase | null {
  if (phases.length === 0) return null
  const clampedT = clamp01(t)

  for (const phase of phases) {
    if (clampedT >= phase.startT && clampedT < phase.endT) {
      return phase
    }
  }

  for (let i = phases.length - 1; i >= 0; i -= 1) {
    const phase = phases[i]!
    if (clampedT >= phase.startT && clampedT <= phase.endT) {
      return phase
    }
  }

  return null
}
