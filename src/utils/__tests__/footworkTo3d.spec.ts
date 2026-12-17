import { describe, expect, it } from 'vitest'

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

  it('returns null for animations without a body track', () => {
    const anim = getFootworkByTrickId('three-turn')!
    expect(footworkToMocapClip({ ...anim, body: undefined })).toBeNull()
  })
})
