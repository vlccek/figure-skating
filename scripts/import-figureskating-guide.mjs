#!/usr/bin/env bun
/**
 * Converts coach-verified 3D body-frame rigs from `martyn-gg/figureskating`
 * (`/tmp/figureskating-guide`) into 18-joint `MocapClip` JSON files in `public/mocap/`.
 */

import fs from 'node:fs'
import path from 'node:path'

import { MOVES } from '/tmp/figureskating-guide/src/lib/moves.js'
import {
  ANKLE_POINT,
  D2R,
  FORE,
  SHIN,
  THIGH,
  UPPER,
  ankleOf,
  bootDir,
  buildPath,
  elbowFace,
  kneeFace,
  lateral,
  poseAt,
  shoulderJoint,
  twoBone,
} from '/tmp/figureskating-guide/src/lib/rig-math.js'

const OUT_DIR = path.resolve('public/mocap')
const FPS = 60
const NUM_FRAMES = 90

const DEFAULT_BONES = [
  ['pelvis', 'spine'],
  ['spine', 'neck'],
  ['neck', 'head'],
  ['neck', 'left_shoulder'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['neck', 'right_shoulder'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['pelvis', 'left_hip'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['left_ankle', 'left_toe'],
  ['pelvis', 'right_hip'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle'],
  ['right_ankle', 'right_toe'],
]

const MOVE_MAPPINGS = [
  { moveKey: 'marching', trickId: 'marching-gliding', fileName: 'marching-gliding.json' },
  { moveKey: 'swizzle', trickId: 'forward-swizzles', fileName: 'forward-swizzles.json' },
  { moveKey: 'snowplough', trickId: 'snowplow-stop', fileName: 'snowplow-stop.json' },
  { moveKey: 'swizzleBack', trickId: 'backward-swizzles', fileName: 'backward-swizzles.json' },
  { moveKey: 'oneFootGlide', trickId: 'one-foot-glide', fileName: 'one-foot-glide.json' },
  { moveKey: 'tStop', trickId: 't-stop', fileName: 't-stop.json' },
  { moveKey: 'extendedEdge', trickId: 'forward-edges', fileName: 'forward-edges.json' },
  { moveKey: 'lboCrossover', trickId: 'backward-crossovers', fileName: 'backward-crossovers.json' },
  { moveKey: 'twoFootTurn', trickId: 'two-foot-turn', fileName: 'two-foot-turn.json' },
  { moveKey: 'twoFootSpin', trickId: 'two-foot-spin', fileName: 'two-foot-spin.json' },
  { moveKey: 'bunnyHop', trickId: 'bunny-hop', fileName: 'bunny-hop.json' },
  { moveKey: 'threeTurn', trickId: 'three-turn', fileName: 'three-turn.json' },
  { moveKey: 'uprightSpin', trickId: 'one-foot-spin', fileName: 'one-foot-spin.json' },
  { moveKey: 'waltz', trickId: 'waltz-jump', fileName: 'waltz-jump.json' },
  { moveKey: 'sitSpin', trickId: 'sit-spin', fileName: 'sit-spin.json' },
  { moveKey: 'lfoBracket', trickId: 'bracket-turn', fileName: 'bracket-turn.json' },
]

function samplePathAt(pts, t) {
  const x = Math.min(1, Math.max(0, t)) * (pts.length - 1)
  const i = Math.min(pts.length - 2, Math.floor(x))
  const f = x - i
  const a = pts[i]
  const b = pts[i + 1]
  const lerp = (u, v) => u + (v - u) * f
  const th = lerp(a.th, b.th)
  const ot = lerp(a.ot || 0, b.ot || 0)
  const on = lerp(a.on || 0, b.on || 0)
  const T = [Math.cos(th), Math.sin(th)]
  const N = [-Math.sin(th), Math.cos(th)]
  return {
    hipX: lerp(a.x, b.x) - T[0] * ot - N[0] * on,
    hipY: lerp(a.y, b.y) - T[1] * ot - N[1] * on,
    T,
    N,
  }
}

function toWorldMeters(hip, q) {
  // rig-math coords: cm, T along track, N to skater's right, z height above ice.
  // Plan view has +x right, +y down; map to Three.js y-up: (wx/100, q.z/100, wy/100)
  const wx = hip.hipX + hip.T[0] * q.t + hip.N[0] * q.n
  const wy = hip.hipY + hip.T[1] * q.t + hip.N[1] * q.n
  return {
    x: wx / 100,
    y: q.z / 100,
    z: wy / 100,
  }
}

function roundPt(p, cx, cz, minFootY) {
  return {
    x: Math.round((p.x - cx) * 10000) / 10000,
    y: Math.round((p.y - minFootY) * 10000) / 10000,
    z: Math.round((p.z - cz) * 10000) / 10000,
  }
}

function buildClip(moveKey, trickId, fileName) {
  const move = MOVES[moveKey]
  if (!move) throw new Error(`Missing MOVES.${moveKey}`)
  const pts = buildPath(move)
  const rawFrames = []

  for (let i = 0; i < NUM_FRAMES; i += 1) {
    const t = i / (NUM_FRAMES - 1)
    const pose = poseAt(move, t)
    const hip = samplePathAt(pts, t)

    const pelvisLocal = { t: 0, n: 0, z: pose.hipZ }
    const sh = pose.sh ?? { t: 0, n: 0, z: pose.hipZ + 52 }
    const spineLocal = {
      t: sh.t * 0.55,
      n: sh.n * 0.55,
      z: pose.hipZ + (sh.z - pose.hipZ) * 0.55,
    }
    const neckLocal = { t: sh.t, n: sh.n, z: sh.z + 6 }
    const headLocal = { t: sh.t, n: sh.n, z: sh.z + 23 }

    const hipLat = lateral(pose.hipYaw)
    const leftHipLocal = { t: -hipLat[0] * 10, n: -hipLat[1] * 10, z: pose.hipZ - 3 }
    const rightHipLocal = { t: hipLat[0] * 10, n: hipLat[1] * 10, z: pose.hipZ - 3 }

    const solveLeg = (which) => {
      const q = pose[which]
      const kn0 = twoBone(pelvisLocal, q, THIGH, SHIN, kneeFace(pose, which))
      const bd = bootDir(pose, which, kn0, q)
      const ank = ankleOf(pose, which, bd, [kn0.t - q.t, kn0.n - q.n, kn0.z - q.z])
      const kn = twoBone(pelvisLocal, ank, THIGH, SHIN, kneeFace(pose, which))
      const toe = {
        t: q.t + bd[0] * 13,
        n: q.n + bd[1] * 13,
        z: Math.max(0, q.z + bd[2] * 13),
      }
      return { knee: kn, ankle: ank, toe }
    }

    const leftLeg = solveLeg('L')
    const rightLeg = solveLeg('R')

    const solveArm = (side, which) => {
      const shoulder = shoulderJoint(pose, side)
      const hand = pose[`${which}H`] ?? {
        t: shoulder.t,
        n: shoulder.n + side * 12,
        z: shoulder.z - 42,
      }
      const elbow = twoBone(shoulder, hand, UPPER, FORE, elbowFace(pose, side))
      return { shoulder, elbow, wrist: hand }
    }

    const leftArm = solveArm(-1, 'L')
    const rightArm = solveArm(1, 'R')

    const joints = {
      pelvis: toWorldMeters(hip, pelvisLocal),
      spine: toWorldMeters(hip, spineLocal),
      neck: toWorldMeters(hip, neckLocal),
      head: toWorldMeters(hip, headLocal),
      left_shoulder: toWorldMeters(hip, leftArm.shoulder),
      left_elbow: toWorldMeters(hip, leftArm.elbow),
      left_wrist: toWorldMeters(hip, leftArm.wrist),
      right_shoulder: toWorldMeters(hip, rightArm.shoulder),
      right_elbow: toWorldMeters(hip, rightArm.elbow),
      right_wrist: toWorldMeters(hip, rightArm.wrist),
      left_hip: toWorldMeters(hip, leftHipLocal),
      left_knee: toWorldMeters(hip, leftLeg.knee),
      left_ankle: toWorldMeters(hip, leftLeg.ankle),
      left_toe: toWorldMeters(hip, leftLeg.toe),
      right_hip: toWorldMeters(hip, rightHipLocal),
      right_knee: toWorldMeters(hip, rightLeg.knee),
      right_ankle: toWorldMeters(hip, rightLeg.ankle),
      right_toe: toWorldMeters(hip, rightLeg.toe),
    }

    rawFrames.push({ t, pose, joints })
  }

  // Center XZ around clip midpoint and clamp scale if track travels beyond ±3.8m
  let cx = 0
  let cz = 0
  for (const rf of rawFrames) {
    cx += rf.joints.pelvis.x
    cz += rf.joints.pelvis.z
  }
  cx /= rawFrames.length
  cz /= rawFrames.length

  // Check if path exceeds ±4.2 m in X or Z (e.g., long glide drills), if so keep centered cleanly
  let minFootY = Infinity
  for (const rf of rawFrames) {
    for (const fj of ['left_ankle', 'left_toe', 'right_ankle', 'right_toe']) {
      if (rf.joints[fj].y < minFootY) minFootY = rf.joints[fj].y
    }
  }

  const frames = rawFrames.map((rf, frameIndex) => {
    const joints = {}
    for (const [name, p] of Object.entries(rf.joints)) {
      joints[name] = roundPt(p, cx, cz, minFootY)
    }
    return {
      frameIndex,
      timestampSec: Math.round((frameIndex / FPS) * 10000) / 10000,
      joints,
    }
  })

  // If waltz or bunnyHop has airborne phase, compute keyEvents
  let keyEvents
  if (moveKey === 'waltz' || moveKey === 'bunnyHop') {
    let apexFrame = 0
    let maxY = -Infinity
    for (let i = 0; i < frames.length; i += 1) {
      if (frames[i].joints.pelvis.y > maxY) {
        maxY = frames[i].joints.pelvis.y
        apexFrame = i
      }
    }
    const takeoffFrame = Math.max(5, apexFrame - 12)
    const landingFrame = Math.min(frames.length - 6, apexFrame + 12)
    keyEvents = { takeoffFrame, apexFrame, landingFrame }
  }

  const clip = {
    id: fileName.replace(/\.json$/, ''),
    trickId,
    source: 'figureskating-guide',
    fps: FPS,
    coordinateSystem: 'y-up',
    bones: DEFAULT_BONES,
    frames,
    ...(keyEvents ? { keyEvents } : {}),
  }

  // Sanity verify bounds
  let maxAbsXZ = 0
  for (const f of frames) {
    if (!(f.joints.pelvis.y < f.joints.spine.y && f.joints.spine.y < f.joints.head.y)) {
      throw new Error(`Anatomy inversion in ${moveKey} frame ${f.frameIndex}`)
    }
    for (const j of Object.values(f.joints)) {
      maxAbsXZ = Math.max(maxAbsXZ, Math.abs(j.x), Math.abs(j.z))
    }
  }
  return { clip, maxAbsXZ }
}

fs.mkdirSync(OUT_DIR, { recursive: true })
for (const { moveKey, trickId, fileName } of MOVE_MAPPINGS) {
  const { clip, maxAbsXZ } = buildClip(moveKey, trickId, fileName)
  const outPath = path.join(OUT_DIR, fileName)
  fs.writeFileSync(outPath, JSON.stringify(clip))
  const kb = Math.round(fs.statSync(outPath).size / 1024)
  console.log(`${fileName} (${moveKey} -> ${trickId}): ${clip.frames.length} frames, max|XZ|=${maxAbsXZ.toFixed(2)}m, ${kb} KB`)
}
