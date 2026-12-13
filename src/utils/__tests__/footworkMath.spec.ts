import { describe, expect, it } from 'vitest'

import {
  buildFootTraceSegments,
  collectToepickPoints,
  findActivePhase,
  interpolateFootPose,
  mirrorFootworkAnimation,
} from '../footworkMath'

import type { FootKeyframe, FootworkAnimation, FootworkPhase } from '@/types'

function makeKeyframe(overrides: Partial<FootKeyframe> = {}): FootKeyframe {
  return {
    t: 0,
    x: 100,
    y: 200,
    angleDeg: 0,
    edge: 'outside',
    direction: 'forward',
    onIce: true,
    weight: 1,
    ...overrides,
  }
}

describe('interpolateFootPose', () => {
  it('clamps t outside [0, 1] and interpolates x, y, weight linearly', () => {
    const keyframes: FootKeyframe[] = [
      makeKeyframe({ t: 0, x: 10, y: 20, weight: 0.2, angleDeg: 0 }),
      makeKeyframe({ t: 1, x: 110, y: 220, weight: 1, angleDeg: 90 }),
    ]

    const before = interpolateFootPose(keyframes, -0.5)
    expect(before.t).toBe(0)
    expect(before.x).toBe(10)
    expect(before.y).toBe(20)
    expect(before.weight).toBe(0.2)

    const mid = interpolateFootPose(keyframes, 0.25)
    expect(mid.t).toBe(0.25)
    expect(mid.x).toBeCloseTo(35)
    expect(mid.y).toBeCloseTo(70)
    expect(mid.weight).toBeCloseTo(0.4)
    expect(mid.angleDeg).toBeCloseTo(22.5)

    const after = interpolateFootPose(keyframes, 2)
    expect(after.t).toBe(1)
    expect(after.x).toBe(110)
    expect(after.y).toBe(220)
    expect(after.weight).toBe(1)
  })

  it('uses shortest-angle interpolation across +-180 degrees', () => {
    const ccwWrap: FootKeyframe[] = [
      makeKeyframe({ t: 0, angleDeg: 170 }),
      makeKeyframe({ t: 1, angleDeg: -170 }),
    ]
    const midCcw = interpolateFootPose(ccwWrap, 0.5)
    expect(midCcw.angleDeg).toBeCloseTo(180)

    const cwWrap: FootKeyframe[] = [
      makeKeyframe({ t: 0, angleDeg: -170 }),
      makeKeyframe({ t: 1, angleDeg: 170 }),
    ]
    const midCw = interpolateFootPose(cwWrap, 0.5)
    expect(midCw.angleDeg).toBeCloseTo(-180)

    const tightWrap: FootKeyframe[] = [
      makeKeyframe({ t: 0, angleDeg: 179 }),
      makeKeyframe({ t: 1, angleDeg: -179 }),
    ]
    expect(interpolateFootPose(tightWrap, 0.5).angleDeg).toBeCloseTo(180)
  })

  it('preserves continuous multi-turn rotations for jumps and spins', () => {
    const steppedSpin: FootKeyframe[] = [
      makeKeyframe({ t: 0, angleDeg: 0 }),
      makeKeyframe({ t: 0.33, angleDeg: -180 }),
      makeKeyframe({ t: 0.66, angleDeg: -360 }),
      makeKeyframe({ t: 1, angleDeg: -540 }),
    ]
    expect(interpolateFootPose(steppedSpin, 0.495).angleDeg).toBeCloseTo(-270)
    expect(interpolateFootPose(steppedSpin, 0.83).angleDeg).toBeCloseTo(-450)

    const directFullTurn: FootKeyframe[] = [
      makeKeyframe({ t: 0, angleDeg: 0 }),
      makeKeyframe({ t: 1, angleDeg: -540 }),
    ]
    expect(interpolateFootPose(directFullTurn, 0.5).angleDeg).toBeCloseTo(-270)
  })

  it('handles empty, single-keyframe, and unsorted keyframe arrays', () => {
    const empty = interpolateFootPose([], 0.5)
    expect(empty.onIce).toBe(false)
    expect(empty.weight).toBe(0)

    const single = interpolateFootPose([makeKeyframe({ t: 0.4, x: 42, angleDeg: 45 })], 0.9)
    expect(single.x).toBe(42)
    expect(single.angleDeg).toBe(45)

    const unsorted: FootKeyframe[] = [
      makeKeyframe({ t: 1, x: 200 }),
      makeKeyframe({ t: 0, x: 100 }),
    ]
    expect(interpolateFootPose(unsorted, 0.5).x).toBeCloseTo(150)
  })
})

describe('buildFootTraceSegments', () => {
  it('splits segments when (onIce, edge) changes and terminates cleanly at upToT', () => {
    const keyframes: FootKeyframe[] = [
      makeKeyframe({ t: 0, x: 0, y: 0, onIce: true, edge: 'outside' }),
      makeKeyframe({ t: 0.25, x: 40, y: 20, onIce: true, edge: 'outside' }),
      makeKeyframe({ t: 0.5, x: 80, y: 40, onIce: false, edge: 'air' }),
      makeKeyframe({ t: 1, x: 160, y: 80, onIce: true, edge: 'inside' }),
    ]

    expect(buildFootTraceSegments(keyframes, 0)).toEqual([])

    const midAir = buildFootTraceSegments(keyframes, 0.75)
    expect(midAir).toEqual([
      {
        pathD: 'M 0 0 L 40 20 L 80 40',
        edge: 'outside',
        onIce: true,
      },
      {
        pathD: 'M 80 40 L 120 60',
        edge: 'air',
        onIce: false,
      },
    ])
  })

  it('returns empty array for fewer than two keyframes', () => {
    expect(buildFootTraceSegments([], 1)).toEqual([])
    expect(buildFootTraceSegments([makeKeyframe()], 1)).toEqual([])
  })
})

describe('collectToepickPoints', () => {
  it('collects only toepick keyframes reached up to upToT', () => {
    const keyframes: FootKeyframe[] = [
      makeKeyframe({ t: 0.1, x: 20, y: 30, edge: 'outside' }),
      makeKeyframe({ t: 0.3, x: 50, y: 60, edge: 'toepick' }),
      makeKeyframe({ t: 0.8, x: 90, y: 100, edge: 'toepick' }),
    ]

    expect(collectToepickPoints(keyframes, 0.5)).toEqual([{ t: 0.3, x: 50, y: 60 }])
    expect(collectToepickPoints(keyframes, 1)).toEqual([
      { t: 0.3, x: 50, y: 60 },
      { t: 0.8, x: 90, y: 100 },
    ])
  })
})

describe('mirrorFootworkAnimation', () => {
  it('mirrors coordinates and angles across viewBox.width and swaps left and right feet', () => {
    const original: FootworkAnimation = {
      trickId: 'crossover',
      title: 'Křížení',
      source: 'original',
      viewBox: { width: 400, height: 300 },
      durationSec: 4,
      loop: true,
      leftFoot: [makeKeyframe({ t: 0, x: 120, y: 80, angleDeg: 30, edge: 'outside' })],
      rightFoot: [makeKeyframe({ t: 0, x: 260, y: 140, angleDeg: -45, edge: 'inside' })],
      phases: [{ label: 'Fáze 1', startT: 0, endT: 1, cue: 'Pokyn' }],
    }

    const mirrored = mirrorFootworkAnimation(original)

    expect(mirrored.leftFoot).toHaveLength(1)
    expect(mirrored.rightFoot).toHaveLength(1)

    expect(mirrored.leftFoot[0]).toMatchObject({
      x: 140,
      y: 140,
      angleDeg: 225,
      edge: 'inside',
    })
    expect(mirrored.rightFoot[0]).toMatchObject({
      x: 280,
      y: 80,
      angleDeg: 150,
      edge: 'outside',
    })

    // Original must remain untouched.
    expect(original.leftFoot[0]!.x).toBe(120)
    expect(original.rightFoot[0]!.x).toBe(260)

    // Double-mirroring restores original positions and angles.
    const roundTrip = mirrorFootworkAnimation(mirrored)
    expect(roundTrip.leftFoot[0]!.x).toBe(120)
    expect(roundTrip.leftFoot[0]!.angleDeg).toBe(30)
  })
})

describe('findActivePhase', () => {
  const phases: FootworkPhase[] = [
    { label: 'Nájezd', startT: 0, endT: 0.3, cue: 'Klidný nájezd' },
    { label: 'Odraz', startT: 0.3, endT: 0.6, cue: 'Práce zoubku' },
    { label: 'Dopad', startT: 0.7, endT: 1, cue: 'Výjezd na vnější hraně' },
  ]

  it('prefers the starting phase on shared boundaries and keeps final phase at t=1', () => {
    expect(findActivePhase(phases, 0)?.label).toBe('Nájezd')
    expect(findActivePhase(phases, 0.3)?.label).toBe('Odraz')
    expect(findActivePhase(phases, 1)?.label).toBe('Dopad')
  })

  it('returns null when no phase covers t or phases array is empty', () => {
    expect(findActivePhase(phases, 0.65)).toBeNull()
    expect(findActivePhase([], 0.5)).toBeNull()
  })
})
