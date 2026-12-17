import { describe, expect, it } from 'vitest'

import type { FootKeyframe } from '@/types'

import { buildFootworkAnimation, pchip, type MoveSpec } from '../footworkBuilder'

function base(overrides: Partial<MoveSpec>): MoveSpec {
  return {
    trickId: 'test',
    title: 'Test',
    source: 'original',
    durationSec: 4,
    path: [{ kind: 'line', len: 400, time: 1 }],
    body: [{ t: 0, hipYaw: 0 }],
    left: [{ t: 0, n: -12, contact: 'blade' }],
    right: [{ t: 0, n: 12, contact: 'blade' }],
    phases: [{ label: 'Celý prvek', startT: 0, endT: 1, cue: 'Jeď.' }],
    orient: 'none',
    ...overrides,
  }
}

function dominantEdge(track: readonly FootKeyframe[], from: number, to: number): string {
  const counts = new Map<string, number>()
  for (const kf of track) {
    if (kf.t < from || kf.t > to) continue
    const key = `${kf.direction}/${kf.edge}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

describe('pchip', () => {
  it('passes through the knots and never overshoots monotone data', () => {
    const f = pchip([0, 0.5, 1], [0, 180, 180])
    expect(f(0)).toBe(0)
    expect(f(0.5)).toBe(180)
    for (let t = 0; t <= 1; t += 0.01) {
      expect(f(t)).toBeLessThanOrEqual(180 + 1e-9)
      expect(f(t)).toBeGreaterThanOrEqual(-1e-9)
    }
  })
})

describe('buildFootworkAnimation', () => {
  it('produces dense metric tracks, a body track and a padded view box', () => {
    const anim = buildFootworkAnimation(base({}))
    expect(anim.unitCm).toBe(1)
    expect(anim.leftFoot.length).toBeGreaterThan(150)
    expect(anim.body?.length).toBe(anim.leftFoot.length)
    expect(anim.leftFoot[0]!.t).toBe(0)
    expect(anim.leftFoot[anim.leftFoot.length - 1]!.t).toBe(1)
    expect(anim.viewBox.width).toBeGreaterThanOrEqual(400 + 2 * 60)
    for (const kf of [...anim.leftFoot, ...anim.rightFoot]) {
      expect(kf.x).toBeGreaterThanOrEqual(0)
      expect(kf.y).toBeGreaterThanOrEqual(0)
      expect(kf.x).toBeLessThanOrEqual(anim.viewBox.width)
      expect(kf.y).toBeLessThanOrEqual(anim.viewBox.height)
    }
  })

  it('derives flat blades on a straight glide and splits weight evenly on two feet', () => {
    const anim = buildFootworkAnimation(base({}))
    expect(dominantEdge(anim.leftFoot, 0.1, 0.9)).toBe('forward/flat')
    const mid = anim.leftFoot[Math.floor(anim.leftFoot.length / 2)]!
    expect(mid.weight).toBeCloseTo(0.5, 1)
  })

  it('derives edges from the curvature of each blade (LFO left curve, RFO right curve)', () => {
    const left = buildFootworkAnimation(
      base({ path: [{ kind: 'arc', radius: 300, turn: -90, time: 1 }], right: [{ t: 0, frame: 'body', a: -40, lift: 15, contact: 'air' }] }),
    )
    expect(dominantEdge(left.leftFoot, 0.1, 0.9)).toBe('forward/outside')

    const right = buildFootworkAnimation(
      base({
        path: [{ kind: 'arc', radius: 300, turn: 90, time: 1 }],
        left: [{ t: 0, frame: 'body', a: -40, lift: 15, contact: 'air' }],
      }),
    )
    expect(dominantEdge(right.rightFoot, 0.1, 0.9)).toBe('forward/outside')
  })

  it('labels a backward glide on a left curve with the right foot as RBO', () => {
    const anim = buildFootworkAnimation(
      base({
        path: [{ kind: 'arc', radius: 300, turn: -90, time: 1 }],
        body: [{ t: 0, hipYaw: 180 }],
        right: [{ t: 0, n: -12, yaw: 180, contact: 'blade' }],
        left: [{ t: 0, frame: 'body', a: -40, n: -12, lift: 15, contact: 'air' }],
      }),
    )
    expect(dominantEdge(anim.rightFoot, 0.1, 0.9)).toBe('backward/outside')
    expect(anim.leftFoot.every((k) => !k.onIce && (k.lift ?? 0) > 0)).toBe(true)
  })

  it('keeps a pinned foot still and marks toe-pick contact as a pivot', () => {
    const anim = buildFootworkAnimation(
      base({
        right: [
          { t: 0, n: 12, contact: 'blade' },
          { t: 0.3, a: -60, contact: 'pick', pin: true },
          { t: 0.6, a: 0, contact: 'blade' },
        ],
      }),
    )
    const pinned = anim.rightFoot.filter((k) => k.t > 0.31 && k.t < 0.59)
    expect(pinned.length).toBeGreaterThan(10)
    const xs = pinned.map((k) => k.x)
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.5)
    expect(pinned.every((k) => k.edge === 'toepick' && k.direction === 'pivot')).toBe(true)
  })

  it('marks skids and honours an explicit edge', () => {
    const anim = buildFootworkAnimation(
      base({
        path: [
          { kind: 'line', len: 200, time: 0.5 },
          { kind: 'line', len: 60, time: 0.3 },
          { kind: 'hold', time: 0.2 },
        ],
        left: [
          { t: 0, n: -12, contact: 'blade' },
          { t: 0.5, yaw: -90, contact: 'skid', edge: 'O' },
        ],
      }),
    )
    const skidding = anim.leftFoot.filter((k) => k.t > 0.55 && k.t < 0.75)
    expect(skidding.every((k) => k.skid === true && k.edge === 'outside')).toBe(true)
    // the path decelerates into the hold
    const last = anim.body![anim.body!.length - 1]!
    const nearEnd = anim.body!.find((b) => b.t >= 0.9)!
    expect(Math.hypot(last.x - nearEnd.x, last.y - nearEnd.y)).toBeLessThan(0.5)
  })

  it('turns the hip frame through a centred spin without travelling', () => {
    const anim = buildFootworkAnimation(
      base({ path: [{ kind: 'spin', turns: -3, radius: 8, time: 1 }], body: [{ t: 0, hipYaw: 180 }] }),
    )
    const xs = anim.body!.map((b) => b.x)
    const ys = anim.body!.map((b) => b.y)
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(16.5)
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(16.5)
    const first = anim.body![0]!
    const last = anim.body![anim.body!.length - 1]!
    expect(Math.abs(last.hipDeg - first.hipDeg)).toBeCloseTo(3 * 360, 0)
  })
})
