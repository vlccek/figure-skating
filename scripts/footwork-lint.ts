/**
 * Physical plausibility lint for the builder-made footwork animations.
 *
 *   bun scripts/footwork-lint.ts [trickId,trickId,...] [--verbose]
 *
 * Checks every move (or the listed ones) for things a skater cannot do:
 * - SIDESLIP: a blade on its edge (contact 'blade') moves sideways relative to its own
 *   heading — only a skid or a pivot on the toe pick may do that.
 * - REACH: the 3D leg would have to be longer than it is (IK clamped).
 * - OVERLAP: both blades on the ice closer than a boot's width (they would cut each other).
 * - FLICKER: an edge/direction label on the ice lasting less than 0.06 s.
 * - FREE_SWAP: a lifted foot swaps from one side of the hips to the other while in the air
 *   (fine when the legs really cross, e.g. crossovers — otherwise the free leg teleports).
 * - TEMPO: unrealistic speed — hips faster than 4.5 m/s, or the hips turning faster than
 *   3 rev/s on the ice (turns, learner spins) / 4 rev/s in the air (single jumps).
 *
 * Exit code is always 0; read the report.
 */
import type { FootKeyframe, FootworkAnimation } from '../src/types'
import { buildFootworkAnimation, type MoveSpec } from '../src/utils/footworkBuilder.ts'
import { interpolateBodyPose } from '../src/utils/footworkMath.ts'
import { footworkToMocapClip } from '../src/utils/footworkTo3d.ts'
import { BASICS_MOVES } from '../src/data/footwork/moves/basics.ts'
import { FIGURE_MOVES } from '../src/data/footwork/moves/figure.ts'
import { FREESTYLE_MOVES } from '../src/data/footwork/moves/freestyle.ts'

const args = process.argv.slice(2)
const verbose = args.includes('--verbose')
const only = args.find((a) => !a.startsWith('--'))?.split(',')
const specs: MoveSpec[] = [...BASICS_MOVES, ...FIGURE_MOVES, ...FREESTYLE_MOVES].filter(
  (s) => !only || only.includes(s.trickId),
)

interface Issue {
  kind: string
  from: number
  to: number
  detail: string
}

const D2R = Math.PI / 180

/** Groups consecutive flagged sample indices into time ranges. */
function ranges(flags: boolean[], track: readonly FootKeyframe[], minDurT: number): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let start = -1
  for (let i = 0; i <= flags.length; i += 1) {
    if (i < flags.length && flags[i]) {
      if (start < 0) start = i
    } else if (start >= 0) {
      const a = track[start]!.t
      const b = track[i - 1]!.t
      if (b - a >= minDurT) out.push([a, b])
      start = -1
    }
  }
  return out
}

function lintFoot(anim: FootworkAnimation, side: 'left' | 'right', issues: Issue[]): void {
  const track = side === 'left' ? anim.leftFoot : anim.rightFoot
  const other = side === 'left' ? anim.rightFoot : anim.leftFoot
  const dur = anim.durationSec
  const slip: boolean[] = []
  const slipAngles: number[] = []
  const overlap: boolean[] = []
  for (let i = 0; i < track.length; i += 1) {
    const k = track[i]!
    const p = track[Math.max(0, i - 1)]!
    const n = track[Math.min(track.length - 1, i + 1)]!
    const dt = (n.t - p.t) * dur
    const vx = dt > 0 ? (n.x - p.x) / dt : 0
    const vy = dt > 0 ? (n.y - p.y) / dt : 0
    const speed = Math.hypot(vx, vy)
    let bad = false
    let ang = 0
    if (k.onIce && !k.skid && k.edge !== 'toepick' && speed > 35) {
      const h = k.angleDeg * D2R
      const along = (vx * Math.cos(h) + vy * Math.sin(h)) / speed
      ang = Math.acos(Math.min(1, Math.abs(along))) / D2R
      bad = ang > 25
    }
    slip.push(bad)
    slipAngles.push(ang)
    const o = other[i]
    overlap.push(
      side === 'left' && o !== undefined && k.onIce && o.onIce && Math.hypot(k.x - o.x, k.y - o.y) < 7,
    )
  }
  for (const [a, b] of ranges(slip, track, 0.06 / dur)) {
    const worst = Math.max(...track.map((k, i) => (k.t >= a && k.t <= b ? slipAngles[i]! : 0)))
    issues.push({ kind: 'SIDESLIP', from: a, to: b, detail: `${side} blade slides up to ${worst.toFixed(0)}° off its heading` })
  }
  for (const [a, b] of ranges(overlap, track, 0.05 / dur)) {
    issues.push({ kind: 'OVERLAP', from: a, to: b, detail: 'blades on the ice closer than 7 cm' })
  }

  // Flicker: short on-ice runs of one direction/edge label between other on-ice labels.
  let runStart = 0
  for (let i = 1; i <= track.length; i += 1) {
    const prev = track[i - 1]!
    const cur = track[i]
    const same = cur && cur.onIce === prev.onIce && cur.edge === prev.edge && cur.direction === prev.direction
    if (same) continue
    const startK = track[runStart]!
    const len = (prev.t - startK.t) * dur
    const before = track[runStart - 1]
    if (prev.onIce && len < 0.06 && before?.onIce && cur?.onIce) {
      issues.push({
        kind: 'FLICKER',
        from: startK.t,
        to: prev.t,
        detail: `${side} ${prev.direction}/${prev.edge} for ${(len * 1000).toFixed(0)} ms`,
      })
    }
    runStart = i
  }

  // Free foot swapping sides of the hips while in the air.
  let airSign = 0
  let airStart = 0
  for (const k of track) {
    if (k.onIce) {
      airSign = 0
      continue
    }
    const b = interpolateBodyPose(anim.body, k.t)
    if (!b) continue
    const lateral = -(k.x - b.x) * Math.sin(b.hipDeg * D2R) + (k.y - b.y) * Math.cos(b.hipDeg * D2R)
    const sign = Math.abs(lateral) < 8 ? 0 : Math.sign(lateral)
    if (sign === 0) continue
    if (airSign !== 0 && sign !== airSign) {
      issues.push({ kind: 'FREE_SWAP', from: airStart, to: k.t, detail: `${side} free foot moves to the other side of the hips in the air` })
    }
    if (sign !== airSign) airStart = k.t
    airSign = sign
  }
}

function lintReach(anim: FootworkAnimation, issues: Issue[]): void {
  const clip = footworkToMocapClip(anim)
  if (!clip) return
  const flags: Record<'left' | 'right', boolean[]> = { left: [], right: [] }
  for (const f of clip.frames) {
    for (const side of ['left', 'right'] as const) {
      const hip = f.joints[`${side}_hip`]
      const knee = f.joints[`${side}_knee`]
      const ankle = f.joints[`${side}_ankle`]
      const straight = Math.hypot(hip.x - ankle.x, hip.y - ankle.y, hip.z - ankle.z)
      const viaKnee =
        Math.hypot(hip.x - knee.x, hip.y - knee.y, hip.z - knee.z) + Math.hypot(knee.x - ankle.x, knee.y - ankle.y, knee.z - ankle.z)
      flags[side].push(straight > viaKnee * 0.995)
    }
  }
  const pseudo = clip.frames.map((f) => ({ t: f.timestampSec / anim.durationSec })) as unknown as FootKeyframe[]
  for (const side of ['left', 'right'] as const) {
    for (const [a, b] of ranges(flags[side], pseudo, 0.05 / anim.durationSec)) {
      issues.push({ kind: 'REACH', from: a, to: b, detail: `${side} leg fully stretched (foot too far from the hips)` })
    }
  }
}

function lintTempo(anim: FootworkAnimation, issues: Issue[]): void {
  const body = anim.body
  if (!body || body.length < 3) return
  const dur = anim.durationSec
  const fast: boolean[] = []
  const spin: boolean[] = []
  let vMax = 0
  let wMax = 0
  for (let i = 0; i < body.length; i += 1) {
    const p = body[Math.max(0, i - 2)]!
    const n = body[Math.min(body.length - 1, i + 2)]!
    const dt = (n.t - p.t) * dur
    const v = dt > 0 ? Math.hypot(n.x - p.x, n.y - p.y) / 100 / dt : 0
    const w = dt > 0 ? Math.abs(n.hipDeg - p.hipDeg) / 360 / dt : 0
    const air = !anim.leftFoot[i]?.onIce && !anim.rightFoot[i]?.onIce
    fast.push(v > 4.5)
    spin.push(w > (air ? 4 : 3))
    vMax = Math.max(vMax, v)
    wMax = Math.max(wMax, w)
  }
  const pseudo = body as unknown as FootKeyframe[]
  for (const [a, b] of ranges(fast, pseudo, 0.03 / dur)) {
    issues.push({ kind: 'TEMPO', from: a, to: b, detail: `hips move up to ${vMax.toFixed(1)} m/s (max 4.5)` })
  }
  for (const [a, b] of ranges(spin, pseudo, 0.03 / dur)) {
    issues.push({ kind: 'TEMPO', from: a, to: b, detail: `hips turn up to ${wMax.toFixed(1)} rev/s (max 3 on ice, 4 in the air)` })
  }
}

let total = 0
for (const spec of specs) {
  const anim = buildFootworkAnimation(spec)
  const issues: Issue[] = []
  lintFoot(anim, 'left', issues)
  lintFoot(anim, 'right', issues)
  lintReach(anim, issues)
  lintTempo(anim, issues)
  total += issues.length
  const byKind = new Map<string, number>()
  for (const i of issues) byKind.set(i.kind, (byKind.get(i.kind) ?? 0) + 1)
  const summary = [...byKind.entries()].map(([k, n]) => `${k}×${n}`).join(' ') || 'ok'
  console.log(`${spec.trickId.padEnd(22)} ${summary}`)
  if (verbose || only) {
    for (const i of issues.sort((a, b) => a.from - b.from)) {
      console.log(`    t ${i.from.toFixed(3)}–${i.to.toFixed(3)}  ${i.kind.padEnd(9)} ${i.detail}`)
    }
  }
}
console.log(`\n${specs.length} moves, ${total} issues`)
