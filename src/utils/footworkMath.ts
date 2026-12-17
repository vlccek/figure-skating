import type {
  BladeEdge,
  BodyKeyframe,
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
  /** Blade height above the ice (0 when on the ice or unknown). */
  lift: number
  /** True while the blade skids sideways. */
  skid: boolean
}

/** Interpolated top-down pose of the skater's body. */
export interface InterpolatedBodyPose {
  x: number
  y: number
  hipDeg: number
  shoulderDeg: number
  hipHeight: number | null
}

/** Continuous SVG polyline segment with uniform ice-contact, edge and skid style. */
export interface TraceSegment {
  pathD: string
  edge: BladeEdge
  onIce: boolean
  skid: boolean
  /** Normalised time of the segment's first point. */
  startT: number
  /** Normalised time of the segment's last point. */
  endT: number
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

function getSortedKeyframes<K extends { t: number }>(keyframes: readonly K[]): readonly K[] {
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

function poseFromKeyframe(kf: FootKeyframe, t: number): InterpolatedFootPose {
  return {
    t,
    x: kf.x,
    y: kf.y,
    angleDeg: kf.angleDeg,
    edge: kf.edge,
    direction: kf.direction,
    onIce: kf.onIce,
    weight: clamp01(kf.weight),
    lift: kf.lift ?? 0,
    skid: kf.skid ?? false,
  }
}

/** Index of the last keyframe with `kf.t <= t` (binary search on sorted keyframes). */
function lowerIndex(sorted: readonly { t: number }[], t: number): number {
  let lo = 0
  let hi = sorted.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (sorted[mid]!.t <= t) lo = mid
    else hi = mid - 1
  }
  return lo
}

/**
 * Linearly interpolates a skate's `(x, y, weight, lift)` and `angleDeg` at normalized
 * time `t` (clamped to `[0, 1]`). Discrete state (edge, direction, contact, skid) is
 * taken from the keyframe at or before `t`.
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
      lift: 0,
      skid: false,
    }
  }

  const sorted = getSortedKeyframes(keyframes)
  const first = sorted[0]!
  if (sorted.length === 1 || clampedT <= first.t) return poseFromKeyframe(first, clampedT)
  const last = sorted[sorted.length - 1]!
  if (clampedT >= last.t) return poseFromKeyframe(last, clampedT)

  const i = lowerIndex(sorted, clampedT)
  const a = sorted[i]!
  const b = sorted[Math.min(i + 1, sorted.length - 1)]!
  if (clampedT === a.t || a === b) return poseFromKeyframe(a, clampedT)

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
    lift: (a.lift ?? 0) + ((b.lift ?? 0) - (a.lift ?? 0)) * u,
    skid: a.skid ?? false,
  }
}

/** Interpolates the optional body track at `t`; returns `null` when there is none. */
export function interpolateBodyPose(
  body: readonly BodyKeyframe[] | undefined,
  t: number,
): InterpolatedBodyPose | null {
  if (!body || body.length === 0) return null
  const clampedT = clamp01(t)
  const sorted = getSortedKeyframes(body)
  const i = lowerIndex(sorted, clampedT)
  const a = sorted[i]!
  const b = sorted[Math.min(i + 1, sorted.length - 1)]!
  const span = b.t - a.t
  const u = span > 0 ? Math.min(Math.max((clampedT - a.t) / span, 0), 1) : 0
  const lerp = (p: number, q: number): number => p + (q - p) * u
  const height =
    a.hipHeight !== undefined && b.hipHeight !== undefined ? lerp(a.hipHeight, b.hipHeight) : (a.hipHeight ?? null)
  return {
    x: lerp(a.x, b.x),
    y: lerp(a.y, b.y),
    hipDeg: lerp(a.hipDeg, b.hipDeg),
    shoulderDeg: lerp(a.shoulderDeg, b.shoulderDeg),
    hipHeight: height,
  }
}

/**
 * Builds SVG `M ... L ...` trace segments up to `upToT`, splitting whenever
 * `(onIce, edge, skid)` changes and ending at the interpolated point at `upToT`.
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
  let activeSkid = false
  let activeStartT = 0
  let activeEndT = 0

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
        skid: activeSkid,
        startT: activeStartT,
        endT: activeEndT,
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

    if (activeEdge !== a.edge || activeOnIce !== a.onIce || activeSkid !== (a.skid ?? false)) {
      flushSegment()
      activeEdge = a.edge
      activeOnIce = a.onIce
      activeSkid = a.skid ?? false
      activeStartT = a.t
      activePoints = [{ x: a.x, y: a.y }]
    }

    activePoints.push({ x: endX, y: endY })
    activeEndT = reachesEnd ? b.t : clampedT

    if (!reachesEnd) break
  }

  flushSegment()
  return segments
}

/**
 * Collects the toepick strikes reached at or before `upToT`. Consecutive `toepick`
 * keyframes within `mergeDistance` of the current strike belong to the same strike, so
 * dense data yields one star per strike while sparse keyframes far apart stay separate.
 */
export function collectToepickPoints(
  keyframes: readonly FootKeyframe[],
  upToT: number,
  mergeDistance = 12,
): ToepickPoint[] {
  const clampedT = clamp01(upToT)
  const sorted = getSortedKeyframes(keyframes)
  const points: ToepickPoint[] = []
  let current: ToepickPoint | null = null
  for (const kf of sorted) {
    if (kf.t > clampedT) break
    if (kf.edge !== 'toepick') {
      current = null
      continue
    }
    if (current && Math.hypot(kf.x - current.x, kf.y - current.y) <= mergeDistance) continue
    current = { t: kf.t, x: kf.x, y: kf.y }
    points.push(current)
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
 * `leftFoot` and `rightFoot` (and mirrors the optional body track) so CW and CCW
 * skaters can study both directions.
 */
export function mirrorFootworkAnimation(animation: FootworkAnimation): FootworkAnimation {
  const { width } = animation.viewBox
  return {
    ...animation,
    leftFoot: animation.rightFoot.map((kf) => mirrorKeyframe(kf, width)),
    rightFoot: animation.leftFoot.map((kf) => mirrorKeyframe(kf, width)),
    phases: animation.phases.map((phase) => ({ ...phase })),
    ...(animation.body
      ? {
          body: animation.body.map((b) => ({
            ...b,
            x: roundCoord(width - b.x),
            hipDeg: roundCoord(180 - b.hipDeg),
            shoulderDeg: roundCoord(180 - b.shoulderDeg),
          })),
        }
      : {}),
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

/**
 * While both skates are off the ice, returns how far the hips have rotated (degrees,
 * signed: negative = anticlockwise on the ice) since the last moment a blade touched
 * the ice; returns `null` when at least one foot is on the ice or no body track exists.
 */
export function airborneRotationDeg(animation: FootworkAnimation, t: number): number | null {
  const body = animation.body
  if (!body || body.length === 0) return null
  const clampedT = clamp01(t)
  const grounded = (time: number): boolean =>
    interpolateFootPose(animation.leftFoot, time).onIce || interpolateFootPose(animation.rightFoot, time).onIce
  if (grounded(clampedT)) return null
  // Walk back over every foot keyframe time; the air stretch starts at the first
  // keyframe after the last grounded one.
  const times = [...new Set([...animation.leftFoot, ...animation.rightFoot].map((k) => k.t))]
    .filter((time) => time <= clampedT)
    .sort((a, b) => b - a)
  let takeoffT = 0
  let candidate = clampedT
  for (const time of times) {
    if (grounded(time)) {
      takeoffT = candidate
      break
    }
    candidate = time
  }
  const now = interpolateBodyPose(body, clampedT)
  const then = interpolateBodyPose(body, takeoffT)
  if (!now || !then) return null
  return now.hipDeg - then.hipDeg
}

/** Index of the phase active at `t` (or -1). */
export function findActivePhaseIndex(phases: readonly FootworkPhase[], t: number): number {
  const active = findActivePhase(phases, t)
  return active ? phases.indexOf(active) : -1
}

/** Width of the follow-camera window in centimetres. */
export const FOLLOW_CAMERA_WIDTH_CM = 460

/**
 * True when the animation is metric (`unitCm`) and its pattern is clearly larger than
 * the follow-camera window, so following the skater adds detail.
 */
export function canFollowAnimation(animation: FootworkAnimation): boolean {
  const unitCm = animation.unitCm
  if (unitCm === undefined || unitCm <= 0) return false
  const longest = Math.max(animation.viewBox.width, animation.viewBox.height) * unitCm
  return longest > FOLLOW_CAMERA_WIDTH_CM * 1.25
}
