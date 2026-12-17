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
  type InterpolatedFootPose,
} from './footworkMath'
import { DEFAULT_SKELETON_BONES } from './mocapParser'

/**
 * Lifts a metric 2D footwork animation (with a body track) into a full 18-joint 3D
 * `MocapClip`, so every trick gets a 3D skater consistent with its top-down tracing.
 *
 * Mapping: plan `(x, y)` in cm → 3D `(X, Z)` in metres, `Y` up. Hips sit at the body
 * track's height, knees are solved with two-bone IK towards each ankle, the blade
 * lies along the skate heading (toe pick pitched into the ice when picking), the
 * torso turns with the shoulders and the arms gather in while airborne or spinning fast.
 */

const FPS = 60
const THIGH = 0.44
const SHIN = 0.43
const HIP_HALF = 0.1
const SHOULDER_HALF = 0.19
const ANKLE_HEIGHT = 0.1
const D2R = Math.PI / 180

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

/** Horizontal unit vector for a plan heading in degrees (0 = +X, 90 = +Z). */
function heading(deg: number): Vec {
  return [Math.cos(deg * D2R), 0, Math.sin(deg * D2R)]
}

/** Skater's right for a plan facing (matches the 2D convention: right = heading + 90°). */
function rightOf(deg: number): Vec {
  return heading(deg + 90)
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
  // Distance from hip along the axis to the knee's projection, and the knee's offset from it.
  const a = (THIGH * THIGH - SHIN * SHIN + dist * dist) / (2 * dist)
  const h = Math.sqrt(Math.max(0, THIGH * THIGH - a * a))
  let perp = sub(bendDir, scale(axis, dot(bendDir, axis)))
  if (len(perp) < 1e-6) perp = sub([0, 0, 1], scale(axis, axis[2]))
  const knee = add(add(hip, scale(axis, a)), scale(norm(perp), h))
  return { knee, ankle }
}

function toJoint(v: Vec): JointCoordinate {
  return { x: Math.round(v[0] * 1000) / 1000, y: Math.round(v[1] * 1000) / 1000, z: Math.round(v[2] * 1000) / 1000 }
}

function footJoints(pose: InterpolatedFootPose, unit: number): { ankle: Vec; toe: Vec; fwd: Vec } {
  const fwd = heading(pose.angleDeg)
  const ground: Vec = [pose.x * unit, 0, pose.y * unit]
  const lift = pose.onIce ? 0 : Math.max(0, pose.lift) * 0.01
  if (pose.edge === 'toepick') {
    // Heel up, the pick in the ice ahead of the ankle.
    const toe = add(ground, scale(fwd, 0.12))
    const ankle = add(add(ground, scale(fwd, -0.04)), [0, 0.2, 0])
    return { ankle, toe, fwd }
  }
  const ankle = add(add(ground, scale(fwd, -0.03)), [0, ANKLE_HEIGHT + lift, 0])
  const toe = add(add(ground, scale(fwd, 0.15)), [0, Math.max(0, lift - 0.02) + (pose.onIce ? 0 : 0.03), 0])
  return { ankle, toe, fwd }
}

/** Builds a generated 3D clip from a metric footwork animation; `null` when it has no body track. */
export function footworkToMocapClip(animation: FootworkAnimation): MocapClip | null {
  const body = animation.body
  if (!body || body.length === 0 || animation.unitCm === undefined) return null
  const unit = animation.unitCm / 100
  const frameCount = Math.max(2, Math.round(animation.durationSec * FPS) + 1)
  const frames: MotionFrame[] = []
  const dtNorm = 1 / (frameCount - 1)

  let takeoffFrame: number | undefined
  let landingFrame: number | undefined
  let apexFrame: number | undefined
  let apexHeight = -Infinity
  let wasAirborne = false

  for (let i = 0; i < frameCount; i += 1) {
    const t = i / (frameCount - 1)
    const b = interpolateBodyPose(body, t)!
    const left = interpolateFootPose(animation.leftFoot, t)
    const right = interpolateFootPose(animation.rightFoot, t)
    const prev = interpolateBodyPose(body, Math.max(0, t - dtNorm))!
    const next = interpolateBodyPose(body, Math.min(1, t + dtNorm))!
    const yawRate = Math.abs(next.hipDeg - prev.hipDeg) / (2 * dtNorm * animation.durationSec)
    const airborne = !left.onIce && !right.onIce
    const tuck = airborne ? 1 : Math.min(1, Math.max(0, (yawRate - 200) / 500))

    const hipHeight = (b.hipHeight ?? 95) * 0.01
    const pelvis: Vec = [b.x * unit, hipHeight, b.y * unit]
    const hipFwd = heading(b.hipDeg)
    const hipRight = rightOf(b.hipDeg)
    const shFwd = heading(b.shoulderDeg)
    const shRight = rightOf(b.shoulderDeg)

    // Lean the trunk a little forward when the knees bend (balance over the blades).
    const bend = Math.max(0, 0.95 - hipHeight)
    const lean = scale(shFwd, 0.05 + bend * 0.35)
    const spine = add(add(pelvis, [0, 0.28, 0]), scale(lean, 0.5))
    const neck = add(add(pelvis, [0, 0.55 - bend * 0.15, 0]), lean)
    const head = add(neck, [0, 0.17, 0])

    const joints = {} as Record<JointName, JointCoordinate>
    joints.pelvis = toJoint(pelvis)
    joints.spine = toJoint(spine)
    joints.neck = toJoint(neck)
    joints.head = toJoint(add(head, scale(shFwd, 0.02)))

    for (const [side, sign] of [['left', -1], ['right', 1]] as const) {
      const foot = side === 'left' ? left : right
      const hip = add(add(pelvis, scale(hipRight, sign * HIP_HALF)), [0, -0.03, 0])
      const f = footJoints(foot, unit)
      const bendDir = norm(add(add(f.fwd, scale(hipFwd, 0.6)), scale(hipRight, sign * 0.15)))
      const leg = solveKnee(hip, f.ankle, bendDir)
      joints[`${side}_hip`] = toJoint(hip)
      joints[`${side}_knee`] = toJoint(leg.knee)
      joints[`${side}_ankle`] = toJoint(leg.ankle)
      const toe = add(leg.ankle, sub(f.toe, f.ankle))
      joints[`${side}_toe`] = toJoint([toe[0], Math.max(0, toe[1]), toe[2]])

      const shoulder = add(add(neck, [0, -0.05, 0]), scale(shRight, sign * SHOULDER_HALF))
      // Open skating arms (out to the side, a little forward and down) blended into a tuck.
      const openElbow = add(add(add(shoulder, scale(shRight, sign * 0.2)), scale(shFwd, 0.08)), [0, -0.16, 0])
      const openWrist = add(add(add(openElbow, scale(shRight, sign * 0.2)), scale(shFwd, 0.1)), [0, -0.04, 0])
      const tuckElbow = add(add(add(shoulder, scale(shFwd, 0.16)), scale(shRight, sign * 0.06)), [0, -0.2, 0])
      const tuckWrist = add(add(neck, scale(shFwd, 0.2)), [0, -0.3, 0])
      joints[`${side}_shoulder`] = toJoint(shoulder)
      joints[`${side}_elbow`] = toJoint(lerpV(openElbow, tuckElbow, tuck))
      joints[`${side}_wrist`] = toJoint(lerpV(openWrist, tuckWrist, tuck))
    }

    if (airborne && !wasAirborne) takeoffFrame = i
    if (!airborne && wasAirborne) landingFrame = i
    if (airborne && hipHeight > apexHeight) {
      apexHeight = hipHeight
      apexFrame = i
    }
    wasAirborne = airborne

    frames.push({ frameIndex: i, timestampSec: Math.round((i / FPS) * 10000) / 10000, joints })
  }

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
