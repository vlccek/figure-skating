import { describe, expect, it } from 'vitest'

import { tricks } from '@/data'
import type { FootKeyframe, FootworkAnimation } from '@/types'

import { footworkMoveSpecs, getFootworkByTrickId } from '../index'

const animations: Array<[string, FootworkAnimation]> = tricks.map((trick) => {
  const animation = getFootworkByTrickId(trick.id)
  if (!animation) throw new Error(`missing footwork for ${trick.id}`)
  return [trick.id, animation]
})

/** Most frequent `direction/edge` label of a foot's on-ice keyframes inside [from, to]. */
function dominant(track: readonly FootKeyframe[], from: number, to: number): string {
  const counts = new Map<string, number>()
  for (const kf of track) {
    if (kf.t < from || kf.t > to || !kf.onIce) continue
    const key = `${kf.direction}/${kf.edge}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'none'
}

/** [start, end] of the last stretch where both feet are off the ice. */
function lastFlight(anim: FootworkAnimation): [number, number] | null {
  let end: number | null = null
  let start: number | null = null
  for (let i = anim.leftFoot.length - 1; i >= 0; i -= 1) {
    const l = anim.leftFoot[i]!
    const r = anim.rightFoot[i]!
    const air = !l.onIce && !r.onIce
    if (air && end === null) end = l.t
    if (air) start = l.t
    if (!air && end !== null) break
  }
  return start !== null && end !== null ? [start, end] : null
}

describe('2D footwork animations (builder v2)', () => {
  it('covers every curriculum trick with a builder-made, metric animation', () => {
    for (const [id, anim] of animations) {
      expect(footworkMoveSpecs[id], `${id} must be authored as a MoveSpec`).toBeDefined()
      expect(anim.trickId).toBe(id)
      expect(anim.unitCm).toBe(1)
      expect(anim.body?.length, `${id} body track`).toBeGreaterThan(0)
    }
  })

  it('has well-formed tracks inside the view box', () => {
    for (const [id, anim] of animations) {
      for (const track of [anim.leftFoot, anim.rightFoot]) {
        expect(track.length, id).toBeGreaterThan(100)
        expect(track[0]!.t).toBe(0)
        expect(track[track.length - 1]!.t).toBe(1)
        for (const kf of track) {
          expect(Number.isFinite(kf.x) && Number.isFinite(kf.y) && Number.isFinite(kf.angleDeg), id).toBe(true)
          expect(kf.x, id).toBeGreaterThanOrEqual(0)
          expect(kf.y, id).toBeGreaterThanOrEqual(0)
          expect(kf.x, id).toBeLessThanOrEqual(anim.viewBox.width)
          expect(kf.y, id).toBeLessThanOrEqual(anim.viewBox.height)
          expect(kf.weight).toBeGreaterThanOrEqual(0)
          expect(kf.weight).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('has Czech phases covering 0..1 contiguously', () => {
    for (const [id, anim] of animations) {
      expect(anim.title.trim().length, id).toBeGreaterThan(0)
      expect(anim.phases.length, id).toBeGreaterThanOrEqual(2)
      expect(anim.phases[0]!.startT, id).toBe(0)
      expect(anim.phases[anim.phases.length - 1]!.endT, id).toBe(1)
      for (let i = 0; i < anim.phases.length; i += 1) {
        const p = anim.phases[i]!
        expect(p.endT, `${id} phase ${p.label}`).toBeGreaterThan(p.startT)
        expect(p.label.trim().length).toBeGreaterThan(0)
        expect(p.cue.trim().length).toBeGreaterThan(10)
        if (i > 0) expect(p.startT, `${id} gap before ${p.label}`).toBeCloseTo(anim.phases[i - 1]!.endT, 6)
      }
    }
  })

  it('takes every figure jump into the air and lands it on a right back outside edge', () => {
    const jumps = ['waltz-jump', 'salchow-jump', 'toe-loop-jump', 'loop-jump', 'flip-jump', 'axel-jump']
    for (const id of jumps) {
      const anim = getFootworkByTrickId(id)!
      const flight = lastFlight(anim)
      expect(flight, `${id} needs a flight phase`).not.toBeNull()
      const [, end] = flight!
      expect(dominant(anim.rightFoot, end, Math.min(1, end + 0.25)), `${id} landing`).toBe('backward/outside')
    }
  })

  it('rotates the right number of half-turns in the air', () => {
    const expectedTurns: Record<string, number> = {
      'waltz-jump': 0.5,
      'salchow-jump': 1,
      'toe-loop-jump': 1,
      'loop-jump': 1,
      'flip-jump': 1,
      'axel-jump': 1.5,
    }
    for (const [id, turns] of Object.entries(expectedTurns)) {
      const anim = getFootworkByTrickId(id)!
      const [start, end] = lastFlight(anim)!
      const body = anim.body!
      const before = body.filter((b) => b.t <= start).at(-1)!
      const after = body.filter((b) => b.t >= end).at(0)!
      const rotated = Math.abs(after.hipDeg - before.hipDeg) / 360
      // The take-off and landing edges absorb part of the rotation on the ice.
      expect(rotated, `${id} rotation in the air`).toBeGreaterThan(turns - 0.35)
      expect(rotated, `${id} rotation in the air`).toBeLessThan(turns + 0.2)
    }
  })

  it('plants a toe pick for the toe-assisted jumps', () => {
    for (const id of ['toe-loop-jump', 'flip-jump']) {
      const anim = getFootworkByTrickId(id)!
      const picks = [...anim.leftFoot, ...anim.rightFoot].filter((k) => k.edge === 'toepick')
      expect(picks.length, `${id} toe pick`).toBeGreaterThan(0)
    }
  })

  it('shows the three turn as LFO → LBI', () => {
    const anim = getFootworkByTrickId('three-turn')!
    expect(dominant(anim.leftFoot, 0, 0.4)).toBe('forward/outside')
    expect(dominant(anim.leftFoot, 0.6, 1)).toBe('backward/inside')
  })

  it('keeps spins centred: the hips barely travel while spinning', () => {
    for (const id of ['one-foot-spin', 'sit-spin']) {
      const anim = getFootworkByTrickId(id)!
      const spec = footworkMoveSpecs[id]!
      const total = spec.path.reduce((acc, s) => acc + s.time, 0)
      let t = 0
      for (const seg of spec.path) {
        const t0 = t / total
        t += seg.time
        if (seg.kind !== 'spin') continue
        const t1 = t / total
        const inSpin = anim.body!.filter((b) => b.t >= t0 && b.t <= t1)
        const xs = inSpin.map((b) => b.x)
        const ys = inSpin.map((b) => b.y)
        expect(Math.max(...xs) - Math.min(...xs), id).toBeLessThan(40)
        expect(Math.max(...ys) - Math.min(...ys), id).toBeLessThan(40)
      }
    }
  })
})
