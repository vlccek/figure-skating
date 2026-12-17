import { describe, expect, it } from 'vitest'

import { tricks } from '@/data'
import { getFootworkByTrickId } from '@/data/footwork'

import { footworkToMocapClip } from '../footworkTo3d'
import { parseMocapClip } from '../mocapParser'

describe('footworkToMocapClip', () => {
  it('lifts a metric 2D animation into a valid, parseable 18-joint clip', () => {
    const anim = getFootworkByTrickId('hockey-stop')!
    const clip = footworkToMocapClip(anim)!
    expect(clip.source).toBe('generated')
    expect(clip.frames.length).toBe(Math.round(anim.durationSec * 60) + 1)
    const parsed = parseMocapClip(clip, { id: clip.id, trickId: clip.trickId })
    expect(parsed.frames.length).toBe(clip.frames.length)
    for (const frame of clip.frames) {
      for (const j of Object.values(frame.joints)) {
        expect(Number.isFinite(j.x) && Number.isFinite(j.y) && Number.isFinite(j.z)).toBe(true)
      }
      // Two-bone IK keeps the legs at anatomical length.
      const thigh = Math.hypot(
        frame.joints.left_hip.x - frame.joints.left_knee.x,
        frame.joints.left_hip.y - frame.joints.left_knee.y,
        frame.joints.left_hip.z - frame.joints.left_knee.z,
      )
      expect(thigh).toBeCloseTo(0.44, 2)
      expect(frame.joints.head.y).toBeGreaterThan(frame.joints.pelvis.y)
    }
  })

  it('marks take-off, apex and landing for a jump', () => {
    const clip = footworkToMocapClip(getFootworkByTrickId('waltz-jump')!)!
    const { takeoffFrame, apexFrame, landingFrame } = clip.keyEvents ?? {}
    expect(takeoffFrame).toBeDefined()
    expect(apexFrame!).toBeGreaterThanOrEqual(takeoffFrame!)
    expect(landingFrame!).toBeGreaterThan(apexFrame!)
  })

  it('leans into the circle on crossovers and keeps knees within a natural turn-out', () => {
    const clip = footworkToMocapClip(getFootworkByTrickId('forward-crossovers')!)!
    const pelvis = clip.frames.map((f) => f.joints.pelvis)
    const cx = pelvis.reduce((a, p) => a + p.x, 0) / pelvis.length
    const cz = pelvis.reduce((a, p) => a + p.z, 0) / pelvis.length
    let inward = 0
    for (const { joints: j } of clip.frames) {
      const fx = (j.left_ankle.x + j.right_ankle.x) / 2
      const fz = (j.left_ankle.z + j.right_ankle.z) / 2
      const d = Math.hypot(cx - fx, cz - fz) || 1
      inward += ((j.head.x - fx) * (cx - fx) + (j.head.z - fz) * (cz - fz)) / d
    }
    expect(inward / clip.frames.length).toBeGreaterThan(0.1)

    // Knees never bend backwards: the knee stays in front of the hip–ankle line (relative to the hips).
    for (const { joints: j } of clip.frames) {
      for (const side of ['left', 'right'] as const) {
        const hip = j[`${side}_hip`]
        const knee = j[`${side}_knee`]
        const ankle = j[`${side}_ankle`]
        const mid = { x: (hip.x + ankle.x) / 2, z: (hip.z + ankle.z) / 2 }
        const fwd = { x: j.right_hip.z - j.left_hip.z, z: j.left_hip.x - j.right_hip.x }
        expect((knee.x - mid.x) * fwd.x + (knee.z - mid.z) * fwd.z).toBeGreaterThan(-0.02)
      }
    }
  })

  it('plays at a believable speed for every trick: no pelvis jumps, no frantic motion', () => {
    for (const trick of tricks) {
      const clip = footworkToMocapClip(getFootworkByTrickId(trick.id)!)!
      for (let i = 1; i < clip.frames.length; i += 1) {
        const a = clip.frames[i - 1]!.joints.pelvis
        const b = clip.frames[i]!.joints.pelvis
        const speed = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * clip.fps
        expect(speed, `${trick.id} pelvis speed at frame ${i}`).toBeLessThan(5.5)
      }
    }
  })

  it('returns null for animations without a body track', () => {
    const anim = getFootworkByTrickId('three-turn')!
    expect(footworkToMocapClip({ ...anim, body: undefined })).toBeNull()
  })
})
