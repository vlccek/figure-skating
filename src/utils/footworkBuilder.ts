import type {
  BladeEdge,
  BodyKeyframe,
  FootKeyframe,
  FootSide,
  FootworkAnimation,
  FootworkPhase,
  SkateDirection,
} from '@/types'

/**
 * Declarative skating-move builder.
 *
 * A move is authored the way a coach describes it: the HIP travels along a path made of
 * straight lines, constant-radius arcs (edges), tight spin circles and holds; the body
 * turns relative to that path; and each foot is placed relative to the hips. The builder
 * samples that description densely and DERIVES what a learner needs to read — each
 * blade's direction of travel, its edge (from the curvature of the blade's own tracing),
 * skids and weight — so the tracing and the labels cannot disagree.
 *
 * Coordinates are centimetres in screen space: +X right, +Y down, headings in degrees
 * measured clockwise on screen (0° = +X, 90° = +Y). Viewed from above, a NEGATIVE turn
 * is a turn to the left (anticlockwise on the ice).
 */

/** One piece of the hip's path. `time` is this segment's relative share of the clock. */
export type PathSegment =
  | { kind: 'line'; len: number; time: number }
  /** Constant-radius arc; `turn` in degrees, negative = to the left (anticlockwise). */
  | { kind: 'arc'; radius: number; turn: number; time: number }
  /** Centred spin: the hip orbits a tiny circle (`radius`, default 8 cm) `turns` times; negative = anticlockwise. */
  | { kind: 'spin'; turns: number; radius?: number; time: number }
  /** Standing still (the end of a stop). */
  | { kind: 'hold'; time: number }

/** Body key: yaw of hips and shoulders relative to the path heading, hip rise in cm. */
export interface BodyKey {
  t: number
  /** Hip facing relative to direction of travel (0 = facing forward, 180 = skating backward). */
  hipYaw?: number
  /** Shoulder facing relative to direction of travel. */
  shoulderYaw?: number
  /** Hip height change in cm relative to an upright stance (negative = knees bent, positive = airborne). */
  rise?: number
}

/** How a foot touches the ice. */
export type FootContact = 'blade' | 'skid' | 'pick' | 'air'

/** Optional explicit edge; `auto` derives it from the tracing's curvature. */
export type EdgeHint = 'O' | 'I' | 'F' | 'auto'

/**
 * Foot key relative to the hips. In the default `path` frame `a` is centimetres ahead of
 * the hips along the direction of travel, `n` centimetres to the right of the travel line
 * and `yaw` the toe's angle from the direction of travel (180 = toe pointing back, i.e.
 * skating backwards). In the `body` frame the same numbers are measured from the way the
 * hips FACE instead — use it for the free leg and for feet in the air, which rotate with
 * the body. Switching frames between keys blends smoothly. Omitted fields carry over from
 * the previous key.
 */
export interface FootKey {
  t: number
  frame?: 'path' | 'body'
  a?: number
  n?: number
  yaw?: number
  /** Blade height above the ice in cm. */
  lift?: number
  contact?: FootContact
  edge?: EdgeHint
  /** Explicit weight share 0..1; omitted = derived from the contacts. */
  weight?: number
  /** Pin the foot to the ice from this key until the next one (toe pick, planted blade). */
  pin?: boolean
}

/** Full authoring description of one trick's animation. */
export interface MoveSpec {
  trickId: string
  title: string
  source: FootworkAnimation['source']
  notes?: string
  durationSec: number
  loop?: boolean
  /** Initial heading of travel in degrees (default 0). */
  startHeading?: number
  path: PathSegment[]
  body: BodyKey[]
  left: FootKey[]
  right: FootKey[]
  phases: FootworkPhase[]
  /** `auto` rotates the result so the move reads left-to-right; `none` keeps it as authored. */
  orient?: 'auto' | 'none'
  /**
   * Optional lateral sway of the hips along the path: carried-forward keys, `n` centimetres to
   * the right of the path at time `t`. The hips (and so the whole body) slide sideways over the
   * skates while the feet keep being authored along the path — how a skater shifts the weight
   * from skate to skate in two-foot moves such as the grapevine.
   */
  sway?: Array<{ t: number; n: number }>
}

const D2R = Math.PI / 180
const R2D = 180 / Math.PI
const STANDING_HIP_CM = 95
const VIEW_PAD_CM = 60
const MIN_SPEED_CM_S = 6
const FLAT_RADIUS_CM = 1500

interface Pt {
  x: number
  y: number
}

interface PathPose extends Pt {
  heading: number
}

const round1 = (v: number): number => Math.round(v * 10) / 10
const round4 = (v: number): number => Math.round(v * 10000) / 10000

// ---------------------------------------------------------------------------
// Monotone cubic (PCHIP) interpolation of authored key channels
// ---------------------------------------------------------------------------

/**
 * Builds a monotone piecewise-cubic interpolant (Fritsch–Carlson) through `(ts, vs)`.
 * Monotone data never overshoots, so a yaw going 0 → 180 → 180 settles without a wobble.
 */
export function pchip(ts: readonly number[], vs: readonly number[]): (t: number) => number {
  const n = ts.length
  if (n === 0) return () => 0
  if (n === 1) return () => vs[0]!
  const h: number[] = []
  const delta: number[] = []
  for (let k = 0; k < n - 1; k += 1) {
    const dt = ts[k + 1]! - ts[k]!
    h.push(dt)
    delta.push(dt > 0 ? (vs[k + 1]! - vs[k]!) / dt : 0)
  }
  const d: number[] = new Array<number>(n).fill(0)
  d[0] = delta[0]!
  d[n - 1] = delta[n - 2]!
  for (let k = 1; k < n - 1; k += 1) {
    const a = delta[k - 1]!
    const b = delta[k]!
    if (a === 0 || b === 0 || Math.sign(a) !== Math.sign(b)) d[k] = 0
    else {
      const w1 = 2 * h[k]! + h[k - 1]!
      const w2 = h[k]! + 2 * h[k - 1]!
      d[k] = (w1 + w2) / (w1 / a + w2 / b)
    }
  }
  // Flat end tangents keep keyed holds (first/last key) still.
  if (n > 2) {
    if (Math.sign(d[0]!) !== Math.sign(delta[0]!)) d[0] = 0
    if (Math.sign(d[n - 1]!) !== Math.sign(delta[n - 2]!)) d[n - 1] = 0
  }
  return (t: number): number => {
    if (t <= ts[0]!) return vs[0]!
    if (t >= ts[n - 1]!) return vs[n - 1]!
    let k = 0
    while (k < n - 2 && t > ts[k + 1]!) k += 1
    const dt = h[k]!
    if (dt <= 0) return vs[k + 1]!
    const s = (t - ts[k]!) / dt
    const s2 = s * s
    const s3 = s2 * s
    return (
      (2 * s3 - 3 * s2 + 1) * vs[k]! +
      (s3 - 2 * s2 + s) * dt * d[k]! +
      (-2 * s3 + 3 * s2) * vs[k + 1]! +
      (s3 - s2) * dt * d[k + 1]!
    )
  }
}

/** Collects one numeric channel from carried-forward keys into an interpolant. */
function channel<K extends { t: number }>(
  keys: readonly K[],
  pick: (k: K) => number | undefined,
  fallback: number,
): (t: number) => number {
  const ts: number[] = []
  const vs: number[] = []
  let last = fallback
  for (const k of keys) {
    const v = pick(k)
    if (v !== undefined) last = v
    if (ts.length > 0 && Math.abs(ts[ts.length - 1]! - k.t) < 1e-9) vs[vs.length - 1] = last
    else {
      ts.push(k.t)
      vs.push(last)
    }
  }
  return pchip(ts, vs)
}

/** Step (left-continuous) lookup of a carried-forward discrete field. */
function stepField<K extends { t: number }, V>(
  keys: readonly K[],
  pick: (k: K) => V | undefined,
  fallback: V,
): (t: number) => V {
  const ts: number[] = []
  const vs: V[] = []
  let last = fallback
  for (const k of keys) {
    const v = pick(k)
    if (v !== undefined) last = v
    ts.push(k.t)
    vs.push(last)
  }
  return (t: number): V => {
    let value = fallback
    for (let i = 0; i < ts.length; i += 1) {
      if (ts[i]! <= t + 1e-9) value = vs[i]!
      else break
    }
    return value
  }
}

// ---------------------------------------------------------------------------
// Hip path
// ---------------------------------------------------------------------------

interface BuiltSegment {
  seg: PathSegment
  t0: number
  t1: number
  len: number
  curvature: number
  start: PathPose
  v0: number
  v1: number
}

function segmentLength(seg: PathSegment): number {
  switch (seg.kind) {
    case 'line':
      return Math.max(0, seg.len)
    case 'arc':
      return Math.abs(seg.turn * D2R) * seg.radius
    case 'spin':
      return Math.abs(seg.turns * 2 * Math.PI) * (seg.radius ?? 8)
    case 'hold':
      return 0
  }
}

function segmentCurvature(seg: PathSegment): number {
  switch (seg.kind) {
    case 'arc':
      return seg.radius > 0 ? Math.sign(seg.turn) / seg.radius : 0
    case 'spin':
      return Math.sign(seg.turns) / (seg.radius ?? 8)
    default:
      return 0
  }
}

function advance(start: PathPose, curvature: number, s: number): PathPose {
  const th0 = start.heading * D2R
  if (Math.abs(curvature) < 1e-9) {
    return { x: start.x + Math.cos(th0) * s, y: start.y + Math.sin(th0) * s, heading: start.heading }
  }
  const th = th0 + curvature * s
  return {
    x: start.x + (Math.sin(th) - Math.sin(th0)) / curvature,
    y: start.y - (Math.cos(th) - Math.cos(th0)) / curvature,
    heading: th * R2D,
  }
}

/** Lays the path segments out end to end and assigns smooth boundary speeds. */
function buildPath(spec: MoveSpec): BuiltSegment[] {
  const totalTime = spec.path.reduce((acc, seg) => acc + Math.max(0, seg.time), 0) || 1
  const built: BuiltSegment[] = []
  let cursor: PathPose = { x: 0, y: 0, heading: spec.startHeading ?? 0 }
  let t = 0
  for (const seg of spec.path) {
    const len = segmentLength(seg)
    const curvature = segmentCurvature(seg)
    const dt = Math.max(0, seg.time) / totalTime
    built.push({ seg, t0: t, t1: t + dt, len, curvature, start: cursor, v0: 0, v1: 0 })
    cursor = advance(cursor, curvature, len)
    t += dt
  }
  const mean = built.map((b) => (b.t1 > b.t0 ? b.len / (b.t1 - b.t0) : 0))
  // Harmonic mean at each joint: slows into holds and spins, keeps steady runs steady.
  const joint = (a: number, b: number): number => (a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0)
  for (let i = 0; i < built.length; i += 1) {
    const m = mean[i]!
    const prev = i > 0 ? mean[i - 1]! : m
    const next = i < built.length - 1 ? mean[i + 1]! : m
    const b = built[i]!
    b.v0 = Math.min(joint(prev, m), 2.1 * m)
    b.v1 = Math.min(joint(m, next), 2.1 * m)
  }
  return built
}

function pathAt(built: readonly BuiltSegment[], t: number): PathPose {
  let b = built[built.length - 1]!
  for (const candidate of built) {
    if (t <= candidate.t1 + 1e-12) {
      b = candidate
      break
    }
  }
  const span = b.t1 - b.t0
  const u = span > 0 ? Math.min(Math.max((t - b.t0) / span, 0), 1) : 1
  // Cubic Hermite distance: s(0)=0, s(1)=len, s'(0)=v0·span, s'(1)=v1·span.
  const u2 = u * u
  const u3 = u2 * u
  const s =
    (u3 - 2 * u2 + u) * b.v0 * span + (-2 * u3 + 3 * u2) * b.len + (u3 - u2) * b.v1 * span
  return advance(b.start, b.curvature, Math.min(Math.max(s, 0), b.len))
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

interface FootSample extends Pt {
  angle: number
  contact: FootContact
  edgeHint: EdgeHint
  lift: number
  weight: number | undefined
}

interface Sample {
  t: number
  hip: PathPose
  hipDeg: number
  shoulderDeg: number
  hipHeight: number
  feet: Record<FootSide, FootSample>
}

function footSampler(keys: readonly FootKey[], side: FootSide) {
  const defaultN = side === 'left' ? -12 : 12
  // NOTE: defaults assume the path frame skating forwards.
  const a = channel(keys, (k) => k.a, 0)
  const n = channel(keys, (k) => k.n, defaultN)
  const yaw = channel(keys, (k) => k.yaw, 0)
  const lift = channel(keys, (k) => k.lift, 0)
  const contact = stepField<FootKey, FootContact>(keys, (k) => k.contact, 'blade')
  const edge = stepField<FootKey, EdgeHint>(keys, (k) => k.edge, 'auto')
  const weightKeys = keys.filter((k) => k.weight !== undefined)
  const weight = weightKeys.length > 0 ? channel(weightKeys, (k) => k.weight, 0.5) : null
  const bodyLock = channel(keys, (k) => (k.frame === undefined ? undefined : k.frame === 'body' ? 1 : 0), 0)
  const pins: Array<{ from: number; to: number }> = []
  keys.forEach((k, i) => {
    if (k.pin) pins.push({ from: k.t, to: keys[i + 1]?.t ?? 1 })
  })
  return { a, n, yaw, lift, contact, edge, weight, pins, bodyLock }
}

function placeFoot(hip: PathPose, frameDeg: number, a: number, n: number): Pt {
  const f = frameDeg * D2R
  return {
    x: hip.x + Math.cos(f) * a - Math.sin(f) * n,
    y: hip.y + Math.sin(f) * a + Math.cos(f) * n,
  }
}

function unwrapTo(prev: number, next: number): number {
  let d = next - prev
  while (d > 180) d -= 360
  while (d < -180) d += 360
  return prev + d
}

/** Signed edge sense of a travel direction change: +1 anticlockwise on the ice, −1 clockwise. */
function senseFromTurn(dHeadingRad: number): number {
  return dHeadingRad > 0 ? -1 : 1
}

function edgeFromSense(side: FootSide, direction: SkateDirection, sense: number): BladeEdge {
  const footSign = side === 'left' ? 1 : -1
  const dirSign = direction === 'backward' ? -1 : 1
  return sense === footSign * dirSign ? 'outside' : 'inside'
}

function hintToEdge(hint: EdgeHint): BladeEdge | null {
  if (hint === 'O') return 'outside'
  if (hint === 'I') return 'inside'
  if (hint === 'F') return 'flat'
  return null
}

/** Replaces short flickers in a discrete sequence (window majority vote). */
function smoothLabels<T>(values: T[], radius: number, eligible: (i: number) => boolean): T[] {
  const out = values.slice()
  for (let i = 0; i < values.length; i += 1) {
    if (!eligible(i)) continue
    const counts = new Map<T, number>()
    for (let j = Math.max(0, i - radius); j <= Math.min(values.length - 1, i + radius); j += 1) {
      if (!eligible(j)) continue
      counts.set(values[j]!, (counts.get(values[j]!) ?? 0) + 1)
    }
    let best: T = values[i] as T
    let bestCount = -1
    for (const [v, c] of counts) {
      if (c > bestCount || (c === bestCount && v === values[i])) {
        best = v
        bestCount = c
      }
    }
    out[i] = best
  }
  return out
}

function deriveFootTrack(samples: readonly Sample[], side: FootSide, durationSec: number): FootKeyframe[] {
  const count = samples.length
  const feet = samples.map((s) => s.feet[side])
  const dtSec = count > 1 ? durationSec / (count - 1) : durationSec

  const velocity = feet.map((_, i) => {
    const a = feet[Math.max(0, i - 1)]!
    const b = feet[Math.min(count - 1, i + 1)]!
    const span = (Math.min(count - 1, i + 1) - Math.max(0, i - 1)) * dtSec
    return { x: (b.x - a.x) / span, y: (b.y - a.y) / span }
  })
  const speed = velocity.map((v) => Math.hypot(v.x, v.y))

  // Direction of travel relative to the toe.
  const directions: SkateDirection[] = []
  let lastDir: SkateDirection = 'forward'
  for (let i = 0; i < count; i += 1) {
    const f = feet[i]!
    if (f.contact === 'pick') {
      directions.push('pivot')
      continue
    }
    if (speed[i]! >= MIN_SPEED_CM_S) {
      const toe = { x: Math.cos(f.angle * D2R), y: Math.sin(f.angle * D2R) }
      const dot = (toe.x * velocity[i]!.x + toe.y * velocity[i]!.y) / speed[i]!
      // A blade crossways to its travel (a skid) keeps its previous label.
      if (Math.abs(dot) > 0.3) lastDir = dot >= 0 ? 'forward' : 'backward'
    }
    directions.push(lastDir)
  }

  // Edge from the curvature of this blade's own tracing.
  const K = 3
  const rawEdges: BladeEdge[] = feet.map((f, i) => {
    if (f.contact === 'air') return 'air'
    if (f.contact === 'pick') return 'toepick'
    const hinted = hintToEdge(f.edgeHint)
    if (hinted) return hinted
    if (f.contact === 'skid') return 'flat'
    const a = feet[Math.max(0, i - K)]!
    const m = feet[i]!
    const b = feet[Math.min(count - 1, i + K)]!
    const l1 = Math.hypot(m.x - a.x, m.y - a.y)
    const l2 = Math.hypot(b.x - m.x, b.y - m.y)
    if (speed[i]! < MIN_SPEED_CM_S || l1 < 0.5 || l2 < 0.5) return 'flat'
    const h1 = Math.atan2(m.y - a.y, m.x - a.x)
    const h2 = Math.atan2(b.y - m.y, b.x - m.x)
    let dh = h2 - h1
    while (dh > Math.PI) dh -= 2 * Math.PI
    while (dh < -Math.PI) dh += 2 * Math.PI
    const radius = Math.abs(dh) > 1e-6 ? (l1 + l2) / 2 / Math.abs(dh) : Infinity
    if (radius > FLAT_RADIUS_CM) return 'flat'
    return edgeFromSense(side, directions[i]!, senseFromTurn(dh))
  })
  const edges = smoothLabels(rawEdges, 4, (i) => feet[i]!.contact === 'blade' && feet[i]!.edgeHint === 'auto')

  return feet.map((f, i) => {
    const kf: FootKeyframe = {
      t: round4(samples[i]!.t),
      x: round1(f.x),
      y: round1(f.y),
      angleDeg: round1(f.angle),
      edge: edges[i]!,
      direction: directions[i]!,
      onIce: f.contact !== 'air',
      weight: 0,
    }
    if (f.lift > 0.5) kf.lift = round1(f.lift)
    if (f.contact === 'skid') kf.skid = true
    return kf
  })
}

function defaultWeights(l: FootSample, r: FootSample): [number, number] {
  const load = (c: FootContact): number => (c === 'blade' || c === 'skid' ? 1 : c === 'pick' ? 0.45 : 0)
  const wl = load(l.contact)
  const wr = load(r.contact)
  const total = wl + wr
  return total > 0 ? [wl / total, wr / total] : [0, 0]
}

function smoothSeries(values: number[], radius: number): number[] {
  return values.map((_, i) => {
    let acc = 0
    let n = 0
    for (let j = Math.max(0, i - radius); j <= Math.min(values.length - 1, i + radius); j += 1) {
      acc += values[j]!
      n += 1
    }
    return acc / n
  })
}

/** How long a released pinned foot takes to glide back onto its key track. */
const PIN_RELEASE_SEC = 0.25

/**
 * Builds a dense, fully derived `FootworkAnimation` (coordinates in centimetres,
 * `unitCm = 1`) from a declarative `MoveSpec`.
 */
export function buildFootworkAnimation(spec: MoveSpec): FootworkAnimation {
  const built = buildPath(spec)
  const hipYaw = channel(spec.body, (k) => k.hipYaw, 0)
  const shoulderYaw = channel(spec.body, (k) => k.shoulderYaw, 0)
  const rise = channel(spec.body, (k) => k.rise, 0)
  const feetSpec = { left: footSampler(spec.left, 'left'), right: footSampler(spec.right, 'right') }
  const sway = spec.sway && spec.sway.length > 0 ? channel(spec.sway, (k) => k.n, 0) : null

  const count = Math.max(160, Math.round(spec.durationSec * 60))
  const samples: Sample[] = []
  const pinAnchor: Record<FootSide, { pin: { from: number; to: number }; at: Pt } | null> = {
    left: null,
    right: null,
  }
  const release: Record<FootSide, { offset: Pt; from: number; to: number } | null> = {
    left: null,
    right: null,
  }
  const lastAngle: Record<FootSide, number | null> = { left: null, right: null }
  let lastHip: number | null = null
  let lastShoulder: number | null = null

  for (let i = 0; i <= count; i += 1) {
    const t = i / count
    const hip = pathAt(built, t)
    if (sway) {
      // Sideways offset of the hips, perpendicular to the path; the feet's frame stays the path.
      const offset = sway(t)
      const h = hip.heading * D2R
      hip.x += -Math.sin(h) * offset
      hip.y += Math.cos(h) * offset
    }
    const hipDegRaw = hip.heading + hipYaw(t)
    const shDegRaw = hip.heading + shoulderYaw(t)
    const hipDeg: number = lastHip === null ? hipDegRaw : unwrapTo(lastHip, hipDegRaw)
    const shoulderDeg: number = lastShoulder === null ? shDegRaw : unwrapTo(lastShoulder, shDegRaw)
    lastHip = hipDeg
    lastShoulder = shoulderDeg

    const feet = {} as Record<FootSide, FootSample>
    for (const side of ['left', 'right'] as const) {
      const fs = feetSpec[side]
      const lock = Math.min(1, Math.max(0, fs.bodyLock(t)))
      const frameDeg = hip.heading + lock * hipYaw(t)
      let pos = placeFoot(hip, frameDeg, fs.a(t), fs.n(t))
      const activePin = fs.pins.find((p) => t >= p.from - 1e-9 && t < p.to - 1e-9) ?? null
      if (activePin) {
        if (!pinAnchor[side] || pinAnchor[side]!.pin !== activePin) {
          pinAnchor[side] = { pin: activePin, at: pos }
        }
        pos = pinAnchor[side]!.at
      } else if (pinAnchor[side]) {
        // The pin just ended: ease the foot from where it was held back onto its key track.
        const held = pinAnchor[side]!.at
        const nextKey = spec[side === 'left' ? 'left' : 'right'].find((k) => k.t > t + 1e-9)
        release[side] = {
          offset: { x: held.x - pos.x, y: held.y - pos.y },
          from: t,
          // ~0.25 s to rejoin the key track, or sooner if the next key comes first.
          to: Math.min(1, t + Math.max(0.02, Math.min((nextKey?.t ?? 1) - t, PIN_RELEASE_SEC / spec.durationSec))),
        }
        pinAnchor[side] = null
      }
      const rel = release[side]
      if (rel && !activePin) {
        const u = Math.min(1, (t - rel.from) / (rel.to - rel.from))
        const k = 1 - u * u * (3 - 2 * u)
        pos = { x: pos.x + rel.offset.x * k, y: pos.y + rel.offset.y * k }
        if (u >= 1) release[side] = null
      }
      const angleRaw = frameDeg + fs.yaw(t)
      const angle = lastAngle[side] === null ? angleRaw : unwrapTo(lastAngle[side]!, angleRaw)
      lastAngle[side] = angle
      const contact = fs.contact(t)
      feet[side] = {
        ...pos,
        angle,
        contact,
        edgeHint: fs.edge(t),
        lift: contact === 'air' ? Math.max(4, fs.lift(t)) : 0,
        weight: fs.weight ? fs.weight(t) : undefined,
      }
    }
    samples.push({ t, hip, hipDeg, shoulderDeg, hipHeight: STANDING_HIP_CM + rise(t), feet })
  }

  // Orientation: rotate so the principal axis runs left → right.
  let rotation = 0
  if ((spec.orient ?? 'auto') === 'auto') {
    const pts: Pt[] = samples.flatMap((s) => [s.hip, s.feet.left, s.feet.right])
    const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length
    const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length
    let sxx = 0
    let syy = 0
    let sxy = 0
    for (const p of pts) {
      sxx += (p.x - cx) ** 2
      syy += (p.y - cy) ** 2
      sxy += (p.x - cx) * (p.y - cy)
    }
    const spread = Math.hypot(sxx - syy, 2 * sxy)
    if (spread > 1e-6 * (sxx + syy)) {
      rotation = -0.5 * Math.atan2(2 * sxy, sxx - syy)
      const first = samples[0]!.hip
      const last = samples[samples.length - 1]!.hip
      const along = (last.x - first.x) * Math.cos(rotation) - (last.y - first.y) * Math.sin(rotation)
      if (along < -1) rotation += Math.PI
    }
  }
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)
  const rot = (p: Pt): Pt => ({ x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos })
  const rotDeg = rotation * R2D
  for (const s of samples) {
    const h = rot(s.hip)
    s.hip = { ...h, heading: s.hip.heading + rotDeg }
    s.hipDeg += rotDeg
    s.shoulderDeg += rotDeg
    for (const side of ['left', 'right'] as const) {
      const f = s.feet[side]
      s.feet[side] = { ...f, ...rot(f), angle: f.angle + rotDeg }
    }
  }

  // Fit the view box.
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of samples) {
    for (const p of [s.hip, s.feet.left, s.feet.right]) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
  }
  const width = Math.ceil(maxX - minX + 2 * VIEW_PAD_CM)
  const height = Math.ceil(maxY - minY + 2 * VIEW_PAD_CM)
  const ox = VIEW_PAD_CM - minX
  const oy = VIEW_PAD_CM - minY
  for (const s of samples) {
    s.hip = { ...s.hip, x: s.hip.x + ox, y: s.hip.y + oy }
    for (const side of ['left', 'right'] as const) {
      s.feet[side] = { ...s.feet[side], x: s.feet[side].x + ox, y: s.feet[side].y + oy }
    }
  }

  const leftFoot = deriveFootTrack(samples, 'left', spec.durationSec)
  const rightFoot = deriveFootTrack(samples, 'right', spec.durationSec)

  // Weights: explicit where authored, otherwise from the contacts; smoothed so the
  // transfer is visible as a shift rather than a flick.
  const rawL: number[] = []
  const rawR: number[] = []
  for (const s of samples) {
    const [dl, dr] = defaultWeights(s.feet.left, s.feet.right)
    const el = s.feet.left.weight
    const er = s.feet.right.weight
    if (el !== undefined && er !== undefined) {
      rawL.push(el)
      rawR.push(er)
    } else if (el !== undefined) {
      rawL.push(el)
      rawR.push(s.feet.right.contact === 'air' ? 0 : 1 - el)
    } else if (er !== undefined) {
      rawR.push(er)
      rawL.push(s.feet.left.contact === 'air' ? 0 : 1 - er)
    } else {
      rawL.push(dl)
      rawR.push(dr)
    }
  }
  const smoothL = smoothSeries(rawL, 4)
  const smoothR = smoothSeries(rawR, 4)
  leftFoot.forEach((kf, i) => {
    kf.weight = kf.onIce ? Math.round(Math.min(1, Math.max(0, smoothL[i]!)) * 100) / 100 : 0
  })
  rightFoot.forEach((kf, i) => {
    kf.weight = kf.onIce ? Math.round(Math.min(1, Math.max(0, smoothR[i]!)) * 100) / 100 : 0
  })

  const body: BodyKeyframe[] = samples.map((s) => ({
    t: round4(s.t),
    x: round1(s.hip.x),
    y: round1(s.hip.y),
    hipDeg: round1(s.hipDeg),
    shoulderDeg: round1(s.shoulderDeg),
    hipHeight: round1(s.hipHeight),
  }))

  const animation: FootworkAnimation = {
    trickId: spec.trickId,
    title: spec.title,
    source: spec.source,
    viewBox: { width, height },
    durationSec: spec.durationSec,
    loop: spec.loop ?? true,
    leftFoot,
    rightFoot,
    phases: spec.phases.map((p) => ({ ...p })),
    body,
    unitCm: 1,
  }
  if (spec.notes) animation.notes = spec.notes
  return animation
}
