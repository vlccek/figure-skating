import type {
  FootworkAnimation,
  JointCoordinate,
  JointName,
  MocapClip,
  MocapKeyEvents,
  MotionFrame,
} from '@/types'

import {
  interpolateBodyPose,
  interpolateFootPose,
  type InterpolatedBodyPose,
  type InterpolatedFootPose,
} from './footworkMath'
import { ALL_JOINT_NAMES, DEFAULT_SKELETON_BONES } from './mocapParser'

/**
 * Lifts a metric 2D footwork animation (with a body track) into a full 18-joint 3D
 * `MocapClip`, so every trick gets a 3D skater consistent with its top-down tracing.
 *
 * Mapping: plan `(x, y)` in cm → 3D `(X, Z)` in metres, `Y` up.
 * - Hips sit at the body track's height with soft skating knees; the whole body leans
 *   into curves (lean = atan(v²/(r·g))), faded out for spins and tight pivots.
 * - Knees are solved with two-bone IK and point over the toes, limited to what a hip
 *   can turn out (no knock-knees, no knees bending backwards).
 * - Arms take a relaxed skating carriage, gather in for spins and rotating jumps, and
 *   trail the rotation a little; the head looks slightly into the direction of travel.
 * - A short centred moving average removes any remaining frame-to-frame jitter.
 */

const FPS = 60
const THIGH = 0.44
const SHIN = 0.43
const HIP_HALF = 0.095
const SHOULDER_HALF = 0.18
const ANKLE_HEIGHT = 0.1
const D2R = Math.PI / 180
const G = 9.81
/** Soft skating knees: hips sit this much lower than the 2D body track's standing height. */
const KNEE_SOFTEN_M = 0.035
/** Maximal turn-out of the knee away from the hips' forward direction (degrees). */
const MAX_KNEE_TURNOUT_DEG = 70
const MAX_LEAN = 28 * D2R
const UPPER_BODY: readonly JointName[] = [
  'pelvis',
  'spine',
  'neck',
  'head',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
]

type Vec = [number, number, number]

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
const len = (a: Vec): number => Math.hypot(a[0], a[1], a[2])
const norm = (a: Vec): Vec => {
  const l = len(a)
  return l > 1e-9 ? scale(a, 1 / l) : [0, 1, 0]
}
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const lerpV = (a: Vec, b: Vec, u: number): Vec => add(a, scale(sub(b, a), u))
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
const smooth01 = (v: number): number => {
  const u = clamp(v, 0, 1)
  return u * u * (3 - 2 * u)
}

/** Horizontal unit vector for a plan heading in degrees (0 = +X, 90 = +Z). */
function heading(deg: number): Vec {
  return [Math.cos(deg * D2R), 0, Math.sin(deg * D2R)]
}

/** Signed smallest difference `b − a` of two angles in degrees, in (−180, 180]. */
function angleDiff(a: number, b: number): number {
  let d = (b - a) % 360
  if (d > 180) d -= 360
  if (d <= -180) d += 360
  return d
}

/** Below this plan distance (m) from the skating blade, a free foot is lifted clear of the boot. */
const FREE_FOOT_CLEARANCE = 0.22
/** Extra ankle height (m) of a free foot right next to the skating boot. */
const FREE_FOOT_CLEAR_LIFT = 0.13

/** Plan-view (X–Z) distance from `p` to the segment `a`–`b`. */
function distToSegmentXZ(p: Vec, a: Vec, b: Vec): number {
  const ax = b[0] - a[0]
  const az = b[2] - a[2]
  const len2 = ax * ax + az * az
  const t = len2 > 0 ? clamp(((p[0] - a[0]) * ax + (p[2] - a[2]) * az) / len2, 0, 1) : 0
  return Math.hypot(p[0] - (a[0] + ax * t), p[2] - (a[2] + az * t))
}

/** Two-bone IK: knee position for a leg from `hip` to `ankle`, bending toward `bendDir`. */
function solveKnee(hip: Vec, ankle: Vec, bendDir: Vec): { knee: Vec; ankle: Vec } {
  let d = sub(ankle, hip)
  let dist = len(d)
  const maxReach = (THIGH + SHIN) * 0.999
  if (dist > maxReach) {
    ankle = add(hip, scale(norm(d), maxReach))
    d = sub(ankle, hip)
    dist = maxReach
  }
  const axis = norm(d)
  const a = (THIGH * THIGH - SHIN * SHIN + dist * dist) / (2 * dist)
  const h = Math.sqrt(Math.max(0, THIGH * THIGH - a * a))
  let perp = sub(bendDir, scale(axis, dot(bendDir, axis)))
  if (len(perp) < 1e-6) perp = sub([0, 0, 1], scale(axis, axis[2]))
  const knee = add(add(hip, scale(axis, a)), scale(norm(perp), h))
  return { knee, ankle }
}

/** Ankle and toe of a skate; on the toe pick the heel is raised. */
function footJoints(pose: InterpolatedFootPose, unit: number): { ankle: Vec; toe: Vec } {
  const fwd = heading(pose.angleDeg)
  const ground: Vec = [pose.x * unit, 0, pose.y * unit]
  const lift = pose.onIce ? 0 : Math.max(0, pose.lift) * 0.01
  if (pose.edge === 'toepick') {
    const toe = add(ground, scale(fwd, 0.12))
    const ankle = add(add(ground, scale(fwd, -0.02)), [0, 0.19, 0])
    return { ankle, toe }
  }
  // A lifted foot points its toe slightly down.
  const toeDrop = pose.onIce ? 0 : Math.min(0.05, lift * 0.25)
  const ankle = add(add(ground, scale(fwd, -0.03)), [0, ANKLE_HEIGHT + lift, 0])
  const toe = add(add(ground, scale(fwd, 0.15)), [0, Math.max(0, lift + 0.01 - toeDrop), 0])
  return { ankle, toe }
}

interface Kinematics {
  /** Horizontal velocity of the hips (m/s). */
  vel: Vec
  speed: number
  /** Lean angle (rad); positive = toward the travel-left (anticlockwise curve on the ice). */
  lean: number
  /** Hip yaw rate (deg/s); negative = anticlockwise on the ice. */
  yawRate: number
}

function bodyAt(body: FootworkAnimation['body'], t: number): InterpolatedBodyPose {
  return interpolateBodyPose(body, clamp(t, 0, 1))!
}

/** Velocity, centripetal lean and spin rate of the hips at `t` (finite differences). */
function kinematics(anim: FootworkAnimation, unit: number, t: number): Kinematics {
  const dur = anim.durationSec
  const h = 0.06 / dur
  const p0 = bodyAt(anim.body, t - h)
  const p1 = bodyAt(anim.body, t)
  const p2 = bodyAt(anim.body, t + h)
  const dt = h * dur
  const v1: Vec = [((p1.x - p0.x) * unit) / dt, 0, ((p1.y - p0.y) * unit) / dt]
  const v2: Vec = [((p2.x - p1.x) * unit) / dt, 0, ((p2.y - p1.y) * unit) / dt]
  const vel = scale(add(v1, v2), 0.5)
  const speed = len(vel)
  const acc = scale(sub(v2, v1), 1 / dt)
  // Plan (x, y) is screen-like (y down), so a positive cross product is a clockwise curve.
  const cross = vel[0] * acc[2] - vel[2] * acc[0]
  const lateral = speed > 0.05 ? -cross / speed : 0
  const radius = Math.abs(lateral) > 1e-3 ? (speed * speed) / Math.abs(lateral) : Infinity
  // Spins and pivots: the hips orbit a tiny circle; a skater does not lean there.
  const fade = smooth01((radius - 0.5) / 1.0) * smooth01((speed - 0.6) / 1.2)
  const lean = clamp(Math.atan2(lateral, G), -MAX_LEAN, MAX_LEAN) * fade
  // Body hip angles are unwrapped (continuous), so a plain difference is the rate.
  const yawRate = (p2.hipDeg - p0.hipDeg) / (2 * dt)
  return { vel, speed, lean, yawRate }
}

/** Rotates `p` by `angle` about the horizontal unit axis `axisDir` through `pivot` (Rodrigues). */
function tiltAbout(p: Vec, pivot: Vec, axisDir: Vec, angle: number): Vec {
  if (Math.abs(angle) < 1e-6) return p
  const k = norm(axisDir)
  const v = sub(p, pivot)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const kxv: Vec = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]]
  return add(pivot, add(add(scale(v, c), scale(kxv, s)), scale(k, dot(k, v) * (1 - c))))
}

function toJoint(v: Vec): JointCoordinate {
  return {
    x: Math.round(v[0] * 1000) / 1000,
    y: Math.round(v[1] * 1000) / 1000,
    z: Math.round(v[2] * 1000) / 1000,
  }
}

/** Centred moving average over ±`radius` frames; blades on the ice keep their exact height. */
function smoothFrames(frames: Array<Record<JointName, Vec>>, grounded: Array<[boolean, boolean]>, radius: number): void {
  if (frames.length < 3) return
  const copy = frames.map((f) => {
    const c = {} as Record<JointName, Vec>
    for (const j of ALL_JOINT_NAMES) c[j] = [f[j][0], f[j][1], f[j][2]]
    return c
  })
  for (let i = 0; i < frames.length; i += 1) {
    const lo = Math.max(0, i - radius)
    const hi = Math.min(frames.length - 1, i + radius)
    const frame = frames[i]!
    for (const j of ALL_JOINT_NAMES) {
      const acc: Vec = [0, 0, 0]
      for (let k = lo; k <= hi; k += 1) {
        const v = copy[k]![j]
        acc[0] += v[0]
        acc[1] += v[1]
        acc[2] += v[2]
      }
      const n = hi - lo + 1
      frame[j] = [acc[0] / n, acc[1] / n, acc[2] / n]
    }
    const [leftDown, rightDown] = grounded[i]!
    if (leftDown) {
      frame.left_toe[1] = copy[i]!.left_toe[1]
      frame.left_ankle[1] = copy[i]!.left_ankle[1]
    }
    if (rightDown) {
      frame.right_toe[1] = copy[i]!.right_toe[1]
      frame.right_ankle[1] = copy[i]!.right_ankle[1]
    }
  }
}

/** Builds a generated 3D clip from a metric footwork animation; `null` when it has no body track. */
export function footworkToMocapClip(animation: FootworkAnimation): MocapClip | null {
  const body = animation.body
  if (!body || body.length === 0 || animation.unitCm === undefined) return null
  const unit = animation.unitCm / 100
  const frameCount = Math.max(2, Math.round(animation.durationSec * FPS) + 1)
  const raw: Array<Record<JointName, Vec>> = []
  const grounded: Array<[boolean, boolean]> = []

  let takeoffFrame: number | undefined
  let landingFrame: number | undefined
  let apexFrame: number | undefined
  let apexHeight = -Infinity
  let wasAirborne = false
  let armLag = 0
  let gatherSmoothed = 0
  let leanSmoothed = 0
  let supportOffset: Vec = [0, 0, 0]

  for (let i = 0; i < frameCount; i += 1) {
    const t = i / (frameCount - 1)
    const b = bodyAt(body, t)
    const left = interpolateFootPose(animation.leftFoot, t)
    const right = interpolateFootPose(animation.rightFoot, t)
    const kin = kinematics(animation, unit, t)
    const airborne = !left.onIce && !right.onIce
    const spinRate = Math.abs(kin.yawRate)
    // 0 = open skating arms, 1 = arms gathered in (fast spins, rotating jumps); eased over time.
    const gatherTarget = Math.max(airborne && spinRate > 150 ? 1 : 0, smooth01((spinRate - 220) / 380))
    gatherSmoothed += (gatherTarget - gatherSmoothed) * 0.12
    const gather = gatherSmoothed
    // Arms trail the rotation a little (degrees, eased).
    armLag += (clamp(-kin.yawRate * 0.05, -25, 25) - armLag) * 0.12

    const standing = (b.hipHeight ?? 95) * 0.01
    const hipHeight = airborne ? standing : standing - KNEE_SOFTEN_M
    const hipRight = heading(b.hipDeg + 90)
    const shFwd = heading(b.shoulderDeg)
    const shRight = heading(b.shoulderDeg + 90)

    // --- Upper body (before the lean) ---
    const pelvis0: Vec = [b.x * unit, hipHeight, b.y * unit]
    const bend = clamp(0.92 - hipHeight, 0, 0.6)
    // The trunk inclines forward as the knees bend, to stay balanced over the blades.
    const trunkFwd = scale(shFwd, 0.04 + bend * 0.45)
    const spine = add(add(pelvis0, [0, 0.27 - bend * 0.05, 0]), scale(trunkFwd, 0.45))
    const neck = add(add(pelvis0, [0, 0.53 - bend * 0.14, 0]), trunkFwd)
    const travelDir = kin.speed > 0.4 ? norm(kin.vel) : shFwd
    const lookDir = norm(add(scale(shFwd, 0.75), scale(travelDir, 0.25)))
    const head = add(add(neck, [0, 0.16, 0]), scale(lookDir, 0.025))

    const joints = {} as Record<JointName, Vec>
    joints.pelvis = pelvis0
    joints.spine = spine
    joints.neck = neck
    joints.head = head

    const sit = smooth01((bend - 0.25) / 0.2)
    for (const [side, sign] of [['left', -1], ['right', 1]] as const) {
      const shoulder = add(add(neck, [0, -0.04, 0]), scale(shRight, sign * SHOULDER_HALF))
      // Relaxed skating carriage: out to the side, a little forward, below shoulder height,
      // soft elbows; turned by the lag so the arms trail the rotation.
      const out = norm(add(heading(b.shoulderDeg + sign * 90 + armLag), scale(shFwd, 0.35)))
      const openElbow = add(add(shoulder, scale(out, 0.24)), [0, -0.13, 0])
      const openWrist = add(add(openElbow, scale(out, 0.22)), add(scale(shFwd, 0.06), [0, -0.07, 0]))
      // Gathered: elbows down by the ribs, hands together in front of the chest.
      const tuckElbow = add(add(add(shoulder, scale(shFwd, 0.12)), scale(shRight, sign * 0.07)), [0, -0.22, 0])
      const tuckWrist = add(add(add(neck, scale(shFwd, 0.2)), scale(shRight, sign * 0.03)), [0, -0.26, 0])
      // Deep sit: arms reach forward for balance.
      const sitElbow = add(add(shoulder, scale(shFwd, 0.25)), [0, -0.1, 0])
      const sitWrist = add(add(add(shoulder, scale(shFwd, 0.5)), scale(shRight, sign * 0.04)), [0, -0.12, 0])
      let elbow = lerpV(openElbow, tuckElbow, gather)
      let wrist = lerpV(openWrist, tuckWrist, gather)
      elbow = lerpV(elbow, sitElbow, sit * (1 - gather))
      wrist = lerpV(wrist, sitWrist, sit * (1 - gather))
      joints[`${side}_shoulder`] = shoulder
      joints[`${side}_elbow`] = elbow
      joints[`${side}_wrist`] = wrist
    }

    // --- Lean into the curve: tilt the body about the blades' contact point ---
    // Pivot of the lean: the blades in contact, weighted by how much weight each carries.
    // Kept relative to the hips and eased over time, so lifting a foot never jerks the body.
    let wSum = 0
    let ox = 0
    let oz = 0
    for (const f of [left, right]) {
      if (!f.onIce) continue
      const w = Math.max(0.05, f.weight)
      wSum += w
      ox += w * (f.x * unit - pelvis0[0])
      oz += w * (f.y * unit - pelvis0[2])
    }
    const targetOffset: Vec = wSum > 0 ? [ox / wSum, 0, oz / wSum] : [0, 0, 0]
    supportOffset = lerpV(supportOffset, targetOffset, i === 0 ? 1 : 0.2)
    const support: Vec = [pelvis0[0] + supportOffset[0], 0, pelvis0[2] + supportOffset[2]]
    const travelAxis: Vec = kin.speed > 0.05 ? norm(kin.vel) : heading(b.hipDeg)
    // With Y up and plan y → Z, rotating about the travel axis by +angle tips the top to the
    // travel-right, so a lean toward the curve's centre (travel-left for lean > 0) is −lean.
    // Eased so take-offs and landings do not snap the body upright.
    leanSmoothed += ((airborne ? 0 : -kin.lean) - leanSmoothed) * (i === 0 ? 1 : 0.15)
    const leanAngle = leanSmoothed
    for (const j of UPPER_BODY) joints[j] = tiltAbout(joints[j], support, travelAxis, leanAngle)
    const pelvis = joints.pelvis

    // --- Legs ---
    const feet = { left: footJoints(left, unit), right: footJoints(right, unit) }
    // A free foot tucked close to the skating boot (behind the heel, at the ankle) is carried
    // higher in 3D, so the two boots never pass through each other.
    for (const [air, ice, airPose] of [
      [feet.left, feet.right, left],
      [feet.right, feet.left, right],
    ] as const) {
      if (airPose.onIce || !(airPose === left ? right.onIce : left.onIce)) continue
      const d = Math.min(
        distToSegmentXZ(air.ankle, ice.ankle, ice.toe),
        distToSegmentXZ(air.toe, ice.ankle, ice.toe),
      )
      const extra = FREE_FOOT_CLEAR_LIFT * smooth01((FREE_FOOT_CLEARANCE - d) / FREE_FOOT_CLEARANCE)
      if (extra <= 0) continue
      const minAnkle = ice.ankle[1] + extra
      if (air.ankle[1] < minAnkle) {
        const dy = minAnkle - air.ankle[1]
        air.ankle = add(air.ankle, [0, dy, 0])
        air.toe = add(air.toe, [0, dy, 0])
      }
    }
    for (const [side, sign] of [['left', -1], ['right', 1]] as const) {
      const foot = side === 'left' ? left : right
      const hip = tiltAbout(add(add(pelvis0, scale(hipRight, sign * HIP_HALF)), [0, -0.04, 0]), support, travelAxis, leanAngle)
      const f = feet[side]
      // Knee over the toes, but a hip only turns out so far.
      const turnout = clamp(angleDiff(b.hipDeg, foot.angleDeg), -MAX_KNEE_TURNOUT_DEG, MAX_KNEE_TURNOUT_DEG)
      const kneeDir = norm(add(heading(b.hipDeg + turnout), [0, 0.15, 0]))
      const leg = solveKnee(hip, f.ankle, kneeDir)
      joints[`${side}_hip`] = hip
      joints[`${side}_knee`] = leg.knee
      joints[`${side}_ankle`] = leg.ankle
      const toe = add(leg.ankle, sub(f.toe, f.ankle))
      joints[`${side}_toe`] = [toe[0], Math.max(0, toe[1]), toe[2]]
    }

    grounded.push([left.onIce, right.onIce])
    if (airborne && !wasAirborne) takeoffFrame = i
    if (!airborne && wasAirborne) landingFrame = i
    if (airborne && pelvis[1] > apexHeight) {
      apexHeight = pelvis[1]
      apexFrame = i
    }
    wasAirborne = airborne
    raw.push(joints)
  }

  smoothFrames(raw, grounded, 2)

  const frames: MotionFrame[] = raw.map((joints, i) => {
    const out = {} as Record<JointName, JointCoordinate>
    for (const j of ALL_JOINT_NAMES) out[j] = toJoint(joints[j])
    return { frameIndex: i, timestampSec: Math.round((i / FPS) * 10000) / 10000, joints: out }
  })

  const keyEvents: MocapKeyEvents = {}
  if (takeoffFrame !== undefined) keyEvents.takeoffFrame = takeoffFrame
  if (apexFrame !== undefined) keyEvents.apexFrame = apexFrame
  if (landingFrame !== undefined) keyEvents.landingFrame = landingFrame

  return {
    id: `${animation.trickId}-generated`,
    trickId: animation.trickId,
    source: 'generated',
    fps: FPS,
    coordinateSystem: 'y-up',
    bones: [...DEFAULT_SKELETON_BONES],
    frames,
    ...(Object.keys(keyEvents).length > 0 ? { keyEvents } : {}),
  }
}
