import { describe, expect, it } from 'vitest';

import { tricks, tricksById } from '@/data';
import type { FootKeyframe, FootworkAnimation } from '@/types';

import { BASICS_FOOTWORK_ANIMATIONS } from '../basics';

const EXPECTED_SOURCES: Record<string, FootworkAnimation['source']> = {
  'basic-stance-fall': 'original',
  'marching-gliding': 'original',
  'forward-swizzles': 'original',
  'snowplow-stop': 'original',
  'backward-swizzles': 'original',
  'one-foot-glide': 'figureskating-guide',
  't-stop': 'original',
  'forward-edges': 'figureskating-guide',
  'forward-crossovers': 'figureskating-guide',
  'backward-crossovers': 'figureskating-guide',
  'two-foot-turn': 'figureskating-guide',
  'mohawk-turn': 'figureskating-guide',
};

const EXPECTED_BASICS_IDS = Object.keys(EXPECTED_SOURCES);

function assertValidKeyframeTrack(track: readonly FootKeyframe[], label: string): void {
  expect(track.length, `${label} must have at least 5 keyframes`).toBeGreaterThanOrEqual(5);

  const first = track[0];
  const last = track[track.length - 1];
  expect(first?.t, `${label} must start at t = 0`).toBe(0);
  expect(last?.t, `${label} must end at t = 1`).toBe(1);

  for (let i = 0; i < track.length; i += 1) {
    const kf = track[i];
    expect(kf, `${label}[${i}] must be defined`).toBeDefined();
    if (!kf) continue;

    expect(Number.isFinite(kf.t), `${label}[${i}].t must be finite`).toBe(true);
    expect(kf.t, `${label}[${i}].t must be in [0, 1]`).toBeGreaterThanOrEqual(0);
    expect(kf.t).toBeLessThanOrEqual(1);

    expect(Number.isFinite(kf.x), `${label}[${i}].x must be finite`).toBe(true);
    expect(kf.x, `${label}[${i}].x must be within [20, 380]`).toBeGreaterThanOrEqual(20);
    expect(kf.x).toBeLessThanOrEqual(380);

    expect(Number.isFinite(kf.y), `${label}[${i}].y must be finite`).toBe(true);
    expect(kf.y, `${label}[${i}].y must be within [20, 220]`).toBeGreaterThanOrEqual(20);
    expect(kf.y).toBeLessThanOrEqual(220);

    expect(Number.isFinite(kf.angleDeg), `${label}[${i}].angleDeg must be finite`).toBe(true);

    expect(Number.isFinite(kf.weight), `${label}[${i}].weight must be finite`).toBe(true);
    expect(kf.weight, `${label}[${i}].weight must be in [0, 1]`).toBeGreaterThanOrEqual(0);
    expect(kf.weight).toBeLessThanOrEqual(1);

    if (!kf.onIce) {
      expect(kf.weight, `${label}[${i}] airborne skate must have weight 0`).toBe(0);
      expect(kf.edge, `${label}[${i}] airborne skate must have edge 'air'`).toBe('air');
    } else {
      expect(kf.edge, `${label}[${i}] on-ice skate cannot use edge 'air'`).not.toBe('air');
    }

    if (i > 0) {
      const prev = track[i - 1];
      if (!prev) continue;
      expect(kf.t, `${label}[${i}].t must strictly increase`).toBeGreaterThan(prev.t);
      const angleDelta = Math.abs(kf.angleDeg - prev.angleDeg);
      expect(angleDelta, `${label}[${i}] angle step must be <= 180 deg`).toBeLessThanOrEqual(180);
    }
  }
}

describe('BASICS_FOOTWORK_ANIMATIONS', () => {
  it('covers all 12 basics trick IDs from tricks.json with matching metadata and sources', () => {
    const curriculumBasicsIds = tricks
      .filter((trick) => trick.style === 'basics')
      .map((trick) => trick.id)
      .sort();

    expect(curriculumBasicsIds).toHaveLength(12);
    expect(Object.keys(BASICS_FOOTWORK_ANIMATIONS).sort()).toEqual(curriculumBasicsIds);
    expect([...EXPECTED_BASICS_IDS].sort()).toEqual(curriculumBasicsIds);

    for (const trickId of EXPECTED_BASICS_IDS) {
      const animation = BASICS_FOOTWORK_ANIMATIONS[trickId];
      const trick = tricksById[trickId];
      expect(animation, `missing animation for ${trickId}`).toBeDefined();
      expect(trick, `missing curriculum trick for ${trickId}`).toBeDefined();
      if (!animation || !trick) continue;

      expect(animation.trickId).toBe(trickId);
      expect(animation.title).toBe(trick.name);
      expect(animation.source).toBe(EXPECTED_SOURCES[trickId]);
    }
  });

  it('uses unified 400x240 viewBox, realistic durationSec (3-6s), and loop: true', () => {
    for (const [trickId, animation] of Object.entries(BASICS_FOOTWORK_ANIMATIONS)) {
      expect(animation.viewBox, `${trickId} viewBox`).toEqual({ width: 400, height: 240 });
      expect(animation.durationSec, `${trickId} durationSec`).toBeGreaterThanOrEqual(3);
      expect(animation.durationSec, `${trickId} durationSec`).toBeLessThanOrEqual(6);
      expect(animation.loop, `${trickId} loop`).toBe(true);

      if (animation.source === 'figureskating-guide') {
        expect(animation.notes?.length ?? 0, `${trickId} attribution notes`).toBeGreaterThan(5);
      }
    }
  });

  it('has valid, bounded, monotonic keyframes and consistent onIce/weight for both feet', () => {
    for (const [trickId, animation] of Object.entries(BASICS_FOOTWORK_ANIMATIONS)) {
      assertValidKeyframeTrack(animation.leftFoot, `${trickId}.leftFoot`);
      assertValidKeyframeTrack(animation.rightFoot, `${trickId}.rightFoot`);
    }
  });

  it('defines 2 to 4 contiguous Czech coaching phases covering [0, 1]', () => {
    for (const [trickId, animation] of Object.entries(BASICS_FOOTWORK_ANIMATIONS)) {
      const { phases } = animation;
      expect(phases.length, `${trickId} phases count`).toBeGreaterThanOrEqual(2);
      expect(phases.length, `${trickId} phases count`).toBeLessThanOrEqual(4);

      const firstPhase = phases[0];
      const lastPhase = phases[phases.length - 1];
      expect(firstPhase?.startT, `${trickId} first phase must start at 0`).toBe(0);
      expect(lastPhase?.endT, `${trickId} last phase must end at 1`).toBe(1);

      for (let i = 0; i < phases.length; i += 1) {
        const phase = phases[i];
        expect(phase).toBeDefined();
        if (!phase) continue;

        expect(phase.label.trim().length, `${trickId} phase[${i}] label`).toBeGreaterThanOrEqual(3);
        expect(phase.cue.trim().length, `${trickId} phase[${i}] cue`).toBeGreaterThanOrEqual(10);
        expect(phase.startT).toBeLessThan(phase.endT);

        if (i > 0) {
          const prev = phases[i - 1];
          if (!prev) continue;
          expect(phase.startT, `${trickId} phase[${i}] must be contiguous`).toBeCloseTo(prev.endT, 6);
        }
      }
    }
  });

  it('reflects expected skating mechanics for backward, lifted, edge, and turn skills', () => {
    const backwardSwizzles = BASICS_FOOTWORK_ANIMATIONS['backward-swizzles'];
    expect(backwardSwizzles?.leftFoot.every((k) => k.direction === 'backward')).toBe(true);
    expect(backwardSwizzles?.rightFoot.every((k) => k.direction === 'backward')).toBe(true);

    const backwardCrossovers = BASICS_FOOTWORK_ANIMATIONS['backward-crossovers'];
    expect(backwardCrossovers?.leftFoot.every((k) => k.direction === 'backward')).toBe(true);
    expect(backwardCrossovers?.rightFoot.some((k) => !k.onIce)).toBe(true);

    const oneFootGlide = BASICS_FOOTWORK_ANIMATIONS['one-foot-glide'];
    expect(oneFootGlide?.leftFoot.some((k) => !k.onIce)).toBe(true);
    expect(oneFootGlide?.rightFoot.some((k) => k.weight === 1)).toBe(true);

    const tStop = BASICS_FOOTWORK_ANIMATIONS['t-stop'];
    expect(tStop?.rightFoot.some((k) => k.onIce && Math.abs(k.angleDeg) === 90)).toBe(true);

    const forwardEdges = BASICS_FOOTWORK_ANIMATIONS['forward-edges'];
    expect(forwardEdges?.leftFoot.some((k) => k.edge === 'outside')).toBe(true);
    expect(forwardEdges?.rightFoot.some((k) => k.edge === 'outside')).toBe(true);

    const twoFootTurn = BASICS_FOOTWORK_ANIMATIONS['two-foot-turn'];
    expect(twoFootTurn?.leftFoot.some((k) => k.direction === 'pivot')).toBe(true);
    expect(twoFootTurn?.leftFoot[0]?.direction).toBe('forward');
    expect(twoFootTurn?.leftFoot[twoFootTurn.leftFoot.length - 1]?.direction).toBe('backward');

    const mohawkTurn = BASICS_FOOTWORK_ANIMATIONS['mohawk-turn'];
    expect(mohawkTurn?.leftFoot[0]?.direction).toBe('forward');
    expect(mohawkTurn?.leftFoot[0]?.edge).toBe('inside');
    expect(mohawkTurn?.rightFoot[mohawkTurn.rightFoot.length - 1]?.direction).toBe('backward');
    expect(mohawkTurn?.rightFoot[mohawkTurn.rightFoot.length - 1]?.edge).toBe('inside');
  });
});
