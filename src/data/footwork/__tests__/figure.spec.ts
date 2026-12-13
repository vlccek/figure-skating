import { describe, expect, it } from 'vitest';

import { tricks } from '@/data';
import type { FootKeyframe, FootworkAnimation } from '@/types';

import { FIGURE_FOOTWORK_ANIMATIONS } from '../figure';

const EXPECTED_FIGURE_IDS = [
  'two-foot-spin',
  'bunny-hop',
  'three-turn',
  'one-foot-spin',
  'waltz-jump',
  'salchow-jump',
  'toe-loop-jump',
  'loop-jump',
  'flip-jump',
  'axel-jump',
  'sit-spin',
  'bracket-turn',
  'rocker-turn',
  'counter-turn',
] as const;

const JUMP_IDS = [
  'bunny-hop',
  'waltz-jump',
  'salchow-jump',
  'toe-loop-jump',
  'loop-jump',
  'flip-jump',
  'axel-jump',
] as const;

const TOEPICK_JUMP_IDS = ['toe-loop-jump', 'flip-jump', 'bunny-hop'] as const;

const SPIN_IDS = ['two-foot-spin', 'one-foot-spin', 'sit-spin'] as const;

function validateFootTrack(keyframes: readonly FootKeyframe[], label: string): void {
  expect(keyframes.length, `${label} must have at least 5 keyframes`).toBeGreaterThanOrEqual(5);

  const first = keyframes[0];
  const last = keyframes[keyframes.length - 1];
  expect(first?.t, `${label} must start at t = 0`).toBe(0);
  expect(last?.t, `${label} must end at t = 1`).toBe(1);

  for (let i = 0; i < keyframes.length; i += 1) {
    const kf = keyframes[i];
    expect(kf, `${label}[${i}] must be defined`).toBeDefined();
    if (!kf) continue;

    expect(Number.isFinite(kf.t)).toBe(true);
    expect(kf.t).toBeGreaterThanOrEqual(0);
    expect(kf.t).toBeLessThanOrEqual(1);

    expect(kf.x, `${label}[${i}].x out of bounds`).toBeGreaterThanOrEqual(20);
    expect(kf.x, `${label}[${i}].x out of bounds`).toBeLessThanOrEqual(380);
    expect(kf.y, `${label}[${i}].y out of bounds`).toBeGreaterThanOrEqual(20);
    expect(kf.y, `${label}[${i}].y out of bounds`).toBeLessThanOrEqual(220);

    expect(Number.isFinite(kf.angleDeg)).toBe(true);
    expect(kf.weight).toBeGreaterThanOrEqual(0);
    expect(kf.weight).toBeLessThanOrEqual(1);

    if (!kf.onIce) {
      expect(kf.weight, `${label}[${i}] airborne weight must be 0`).toBe(0);
    }

    if (i > 0) {
      const prev = keyframes[i - 1];
      if (!prev) continue;
      expect(kf.t, `${label}[${i}].t must strictly increase`).toBeGreaterThan(prev.t);
      expect(
        Math.abs(kf.angleDeg - prev.angleDeg),
        `${label}[${i}] angle step must be <= 180 deg`,
      ).toBeLessThanOrEqual(180);
    }
  }
}

function getAllAnimations(): [string, FootworkAnimation][] {
  return Object.entries(FIGURE_FOOTWORK_ANIMATIONS);
}

describe('FIGURE_FOOTWORK_ANIMATIONS (figure 2D footwork data)', () => {
  it('covers all 14 figure trick IDs from curriculum tricks.json', () => {
    const curriculumFigureIds = tricks
      .filter((t) => t.style === 'figure')
      .map((t) => t.id)
      .sort();

    const actualIds = Object.keys(FIGURE_FOOTWORK_ANIMATIONS).sort();
    expect(actualIds).toEqual([...EXPECTED_FIGURE_IDS].sort());
    expect(actualIds).toEqual(curriculumFigureIds);
    expect(actualIds).toHaveLength(14);
  });

  it('has valid metadata, viewBox, duration, attribution, and loop flag for every animation', () => {
    for (const [key, anim] of getAllAnimations()) {
      expect(anim.trickId).toBe(key);
      expect(anim.title.trim().length).toBeGreaterThan(2);
      expect(anim.source).toBe('figureskating-guide');
      expect(anim.viewBox).toEqual({ width: 400, height: 240 });
      expect(anim.durationSec).toBeGreaterThanOrEqual(3);
      expect(anim.durationSec).toBeLessThanOrEqual(6);
      expect(anim.loop).toBe(true);
      expect(anim.notes).toContain('figureskating.guide');
    }
  });

  it('has valid monotonic keyframes, bounds, weights, and smooth angle steps for both feet', () => {
    for (const [id, anim] of getAllAnimations()) {
      validateFootTrack(anim.leftFoot, `${id}.leftFoot`);
      validateFootTrack(anim.rightFoot, `${id}.rightFoot`);
    }
  });

  it('defines 2 to 4 contiguous Czech phases covering [0, 1]', () => {
    for (const [id, anim] of getAllAnimations()) {
      expect(anim.phases.length, `${id} phase count`).toBeGreaterThanOrEqual(2);
      expect(anim.phases.length, `${id} phase count`).toBeLessThanOrEqual(4);

      const first = anim.phases[0];
      const last = anim.phases[anim.phases.length - 1];
      expect(first?.startT).toBe(0);
      expect(last?.endT).toBe(1);

      for (let i = 0; i < anim.phases.length; i += 1) {
        const phase = anim.phases[i];
        expect(phase).toBeDefined();
        if (!phase) continue;

        expect(phase.label.trim().length).toBeGreaterThan(2);
        expect(phase.cue.trim().length).toBeGreaterThan(5);
        expect(phase.startT).toBeLessThan(phase.endT);

        if (i > 0) {
          const prev = anim.phases[i - 1];
          if (prev) {
            expect(phase.startT).toBe(prev.endT);
          }
        }
      }
    }
  });

  it('gives all 7 jumps an explicit airborne flight phase with both feet off the ice', () => {
    for (const jumpId of JUMP_IDS) {
      const anim = FIGURE_FOOTWORK_ANIMATIONS[jumpId];
      expect(anim, `missing jump ${jumpId}`).toBeDefined();
      if (!anim) continue;

      const rightByT = new Map<number, FootKeyframe>();
      for (const kf of anim.rightFoot) {
        rightByT.set(kf.t, kf);
      }

      const airbornePairs = anim.leftFoot.filter((leftKf) => {
        const rightKf = rightByT.get(leftKf.t);
        if (!rightKf) return false;
        return (
          !leftKf.onIce &&
          leftKf.edge === 'air' &&
          leftKf.weight === 0 &&
          !rightKf.onIce &&
          rightKf.edge === 'air' &&
          rightKf.weight === 0
        );
      });

      expect(
        airbornePairs.length,
        `${jumpId} must have at least one keyframe pair where both feet are airborne`,
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it('includes toepick contact keyframes for toe-loop-jump, flip-jump, and bunny-hop', () => {
    for (const jumpId of TOEPICK_JUMP_IDS) {
      const anim = FIGURE_FOOTWORK_ANIMATIONS[jumpId];
      expect(anim, `missing toepick jump ${jumpId}`).toBeDefined();
      if (!anim) continue;

      const allKeyframes = [...anim.leftFoot, ...anim.rightFoot];
      const toepickPoints = allKeyframes.filter((kf) => kf.edge === 'toepick' && kf.onIce);

      expect(
        toepickPoints.length,
        `${jumpId} must have at least one on-ice toepick keyframe`,
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it('models three-turn edge change (outside forward -> inside backward) and 180+ degree turn', () => {
    const threeTurn = FIGURE_FOOTWORK_ANIMATIONS['three-turn'];
    expect(threeTurn).toBeDefined();
    if (!threeTurn) return;

    const first = threeTurn.leftFoot[0];
    const last = threeTurn.leftFoot[threeTurn.leftFoot.length - 1];
    expect(first?.edge).toBe('outside');
    expect(first?.direction).toBe('forward');
    expect(last?.edge).toBe('inside');
    expect(last?.direction).toBe('backward');
    expect(Math.abs((last?.angleDeg ?? 0) - (first?.angleDeg ?? 0))).toBeGreaterThanOrEqual(180);
  });

  it('models continuous multi-turn pivot rotation for all 3 spins and 540 deg flight for Axel', () => {
    for (const spinId of SPIN_IDS) {
      const spin = FIGURE_FOOTWORK_ANIMATIONS[spinId];
      expect(spin).toBeDefined();
      if (!spin) continue;

      const pivotKeyframes = spin.leftFoot.filter((kf) => kf.direction === 'pivot');
      expect(pivotKeyframes.length).toBeGreaterThanOrEqual(3);

      const firstPivot = pivotKeyframes[0];
      const lastPivot = pivotKeyframes[pivotKeyframes.length - 1];
      expect(Math.abs((lastPivot?.angleDeg ?? 0) - (firstPivot?.angleDeg ?? 0))).toBeGreaterThanOrEqual(
        360,
      );
    }

    const axel = FIGURE_FOOTWORK_ANIMATIONS['axel-jump'];
    expect(axel).toBeDefined();
    if (!axel) return;
    const takeoff = axel.leftFoot.find((kf) => kf.t === 0.36);
    const landing = axel.rightFoot.find((kf) => kf.t === 0.79);
    expect(takeoff?.onIce).toBe(true);
    expect(landing?.onIce).toBe(true);
    expect(Math.abs((landing?.angleDeg ?? 0) - (takeoff?.angleDeg ?? 0))).toBe(540);
  });
});
