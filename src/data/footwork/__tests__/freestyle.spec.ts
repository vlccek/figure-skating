import { describe, expect, it } from 'vitest';

import type { FootKeyframe, FootworkAnimation } from '@/types';

import { FREESTYLE_FOOTWORK_ANIMATIONS } from '../freestyle';

const CORE_FREESTYLE_IDS = [
  'hockey-stop',
  'spread-eagle',
  'crazylegs',
  'freestyle-360-jump',
  'hydroblade',
  'knee-slide-spinout',
] as const;

const FSIKS_TRICKTIONARY_IDS = [
  'freestyle-180-jump',
  'x-stop',
  'grapevine',
  'compass-spin',
  'infinity-8',
  'triangle-spin',
  'pendulum-footwork',
  'cantilever',
  'bootslide',
  '450-stop',
  'freestyle-540-jump',
  'butterfly-kick-ice',
] as const;

const ALL_FREESTYLE_IDS: readonly string[] = [
  ...CORE_FREESTYLE_IDS,
  ...FSIKS_TRICKTIONARY_IDS,
];

function normalizedAngleDiffDeg(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function getAnimation(id: string): FootworkAnimation {
  const anim = FREESTYLE_FOOTWORK_ANIMATIONS[id];
  expect(anim, `Missing animation for ${id}`).toBeDefined();
  if (!anim) {
    throw new Error(`Missing animation for ${id}`);
  }
  return anim;
}

function assertValidKeyframes(keyframes: readonly FootKeyframe[], label: string): void {
  expect(keyframes.length, `${label} must have >= 5 keyframes`).toBeGreaterThanOrEqual(5);

  const first = keyframes[0];
  const last = keyframes[keyframes.length - 1];
  expect(first?.t, `${label} must start at t = 0`).toBe(0);
  expect(last?.t, `${label} must end at t = 1`).toBe(1);

  for (let i = 0; i < keyframes.length; i += 1) {
    const kf = keyframes[i];
    expect(kf).toBeDefined();
    if (!kf) continue;

    expect(Number.isFinite(kf.t)).toBe(true);
    expect(kf.x, `${label}[${i}].x`).toBeGreaterThanOrEqual(20);
    expect(kf.x, `${label}[${i}].x`).toBeLessThanOrEqual(380);
    expect(kf.y, `${label}[${i}].y`).toBeGreaterThanOrEqual(20);
    expect(kf.y, `${label}[${i}].y`).toBeLessThanOrEqual(220);

    expect(kf.weight, `${label}[${i}].weight`).toBeGreaterThanOrEqual(0);
    expect(kf.weight, `${label}[${i}].weight`).toBeLessThanOrEqual(1);
    if (!kf.onIce) {
      expect(kf.weight, `${label}[${i}] off-ice weight must be 0`).toBe(0);
    }

    if (i > 0) {
      const prev = keyframes[i - 1];
      expect(prev).toBeDefined();
      if (!prev) continue;

      expect(kf.t, `${label}[${i}].t must strictly increase`).toBeGreaterThan(prev.t);
      const angleStep = Math.abs(kf.angleDeg - prev.angleDeg);
      expect(
        angleStep,
        `${label}[${i}] angle step ${angleStep}° exceeds 180°`,
      ).toBeLessThanOrEqual(180);
    }
  }
}

describe('FREESTYLE_FOOTWORK_ANIMATIONS', () => {
  it('contains all 18 expected freestyle trick IDs with matching keys and sources', () => {
    expect(Object.keys(FREESTYLE_FOOTWORK_ANIMATIONS).sort()).toEqual(
      [...ALL_FREESTYLE_IDS].sort(),
    );

    for (const id of ALL_FREESTYLE_IDS) {
      const anim = getAnimation(id);
      expect(anim.trickId).toBe(id);
      expect(anim.title.trim().length).toBeGreaterThan(1);
    }

    expect(getAnimation('spread-eagle').source).toBe('figureskating-guide');
    for (const id of ['hockey-stop', 'crazylegs', 'freestyle-360-jump', 'hydroblade', 'knee-slide-spinout']) {
      expect(getAnimation(id).source).toBe('original');
    }
    for (const id of FSIKS_TRICKTIONARY_IDS) {
      expect(getAnimation(id).source).toBe('fsiks-tricktionary');
    }
  });

  it('satisfies global geometry, timing, keyframe, weight, angle-step, and phase rules for all 18 tricks', () => {
    for (const id of ALL_FREESTYLE_IDS) {
      const anim = getAnimation(id);

      expect(anim.viewBox).toEqual({ width: 400, height: 240 });
      expect(anim.durationSec).toBeGreaterThanOrEqual(3);
      expect(anim.durationSec).toBeLessThanOrEqual(6);
      expect(anim.loop).toBe(true);

      assertValidKeyframes(anim.leftFoot, `${id}.leftFoot`);
      assertValidKeyframes(anim.rightFoot, `${id}.rightFoot`);

      expect(anim.phases.length).toBeGreaterThanOrEqual(2);
      expect(anim.phases.length).toBeLessThanOrEqual(4);

      const firstPhase = anim.phases[0];
      const lastPhase = anim.phases[anim.phases.length - 1];
      expect(firstPhase?.startT).toBe(0);
      expect(lastPhase?.endT).toBe(1);

      for (let i = 0; i < anim.phases.length; i += 1) {
        const phase = anim.phases[i];
        expect(phase).toBeDefined();
        if (!phase) continue;

        expect(phase.label.trim().length).toBeGreaterThan(1);
        expect(phase.cue.trim().length).toBeGreaterThan(5);
        expect(phase.startT).toBeLessThan(phase.endT);

        if (i > 0) {
          const prevPhase = anim.phases[i - 1];
          expect(phase.startT).toBeCloseTo(prevPhase?.endT ?? -1, 6);
        }
      }
    }
  });

  it('models sideways skid displacement after turning blades sideways on hockey-stop, 450-stop, and x-stop', () => {
    for (const id of ['hockey-stop', '450-stop', 'x-stop']) {
      const anim = getAnimation(id);
      const startAngle = anim.leftFoot[0]?.angleDeg ?? 0;

      const sidewaysSteps = anim.leftFoot.filter((kf) => {
        const perpDiff = normalizedAngleDiffDeg(kf.angleDeg, startAngle);
        return perpDiff >= 75 && perpDiff <= 105;
      });

      expect(sidewaysSteps.length, `${id} should have multiple sideways skid keyframes`).toBeGreaterThanOrEqual(2);

      const firstSideways = sidewaysSteps[0];
      const lastSideways = sidewaysSteps[sidewaysSteps.length - 1];
      expect(firstSideways).toBeDefined();
      expect(lastSideways).toBeDefined();
      if (firstSideways && lastSideways) {
        const skidDistance = Math.hypot(
          lastSideways.x - firstSideways.x,
          lastSideways.y - firstSideways.y,
        );
        expect(skidDistance, `${id} sideways skid distance`).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it('maintains ~180° heel-to-heel blade alignment during main glide on spread-eagle and cantilever', () => {
    for (const id of ['spread-eagle', 'cantilever']) {
      const anim = getAnimation(id);
      const alignedCount = anim.leftFoot.filter((leftKf, idx) => {
        const rightKf = anim.rightFoot[idx];
        if (!rightKf || leftKf.t < 0.25 || leftKf.t > 0.75) return false;
        const diff = normalizedAngleDiffDeg(leftKf.angleDeg, rightKf.angleDeg);
        return diff >= 170 && diff <= 190;
      }).length;

      expect(alignedCount, `${id} should hold ~180° blade alignment across main glide`).toBeGreaterThanOrEqual(3);
    }
  });

  it('includes an airborne flight phase where both feet have onIce: false, edge: air, weight: 0 on jumps & butterfly kick', () => {
    const jumpExpectations: Array<{ id: string; minTotalTurnDeg: number }> = [
      { id: 'freestyle-180-jump', minTotalTurnDeg: 170 },
      { id: 'freestyle-360-jump', minTotalTurnDeg: 350 },
      { id: 'freestyle-540-jump', minTotalTurnDeg: 530 },
      { id: 'butterfly-kick-ice', minTotalTurnDeg: 250 },
    ];

    for (const { id, minTotalTurnDeg } of jumpExpectations) {
      const anim = getAnimation(id);
      const bothAirborne = anim.leftFoot.filter((leftKf, idx) => {
        const rightKf = anim.rightFoot[idx];
        return (
          rightKf !== undefined &&
          Math.abs(leftKf.t - rightKf.t) < 1e-6 &&
          !leftKf.onIce &&
          !rightKf.onIce &&
          leftKf.edge === 'air' &&
          rightKf.edge === 'air' &&
          leftKf.weight === 0 &&
          rightKf.weight === 0
        );
      });

      expect(bothAirborne.length, `${id} must have simultaneous airborne keyframes`).toBeGreaterThanOrEqual(2);

      const firstAngle = anim.leftFoot[0]?.angleDeg ?? 0;
      const lastAngle = anim.leftFoot[anim.leftFoot.length - 1]?.angleDeg ?? 0;
      expect(Math.abs(lastAngle - firstAngle), `${id} total rotation`).toBeGreaterThanOrEqual(minTotalTurnDeg);
    }
  });

  it('models compass-spin with one central pivot foot and one outer sweeping circle foot', () => {
    const anim = getAnimation('compass-spin');
    const leftXs = anim.leftFoot.map((k) => k.x);
    const leftYs = anim.leftFoot.map((k) => k.y);
    const leftSpread = Math.hypot(
      Math.max(...leftXs) - Math.min(...leftXs),
      Math.max(...leftYs) - Math.min(...leftYs),
    );
    expect(leftSpread).toBeLessThanOrEqual(10);
    expect(anim.leftFoot.every((k) => k.direction === 'pivot')).toBe(true);

    const rightXs = anim.rightFoot.map((k) => k.x);
    const rightYs = anim.rightFoot.map((k) => k.y);
    expect(Math.max(...rightXs) - Math.min(...rightXs)).toBeGreaterThanOrEqual(120);
    expect(Math.max(...rightYs) - Math.min(...rightYs)).toBeGreaterThanOrEqual(120);
  });

  it('models infinity-8 as a figure-8 loop visiting both lobes and crossing the center', () => {
    const anim = getAnimation('infinity-8');
    const xs = anim.leftFoot.map((k) => k.x);
    const ys = anim.leftFoot.map((k) => k.y);

    expect(Math.min(...xs)).toBeLessThan(100);
    expect(Math.max(...xs)).toBeGreaterThan(300);
    expect(Math.min(...ys)).toBeLessThan(70);
    expect(Math.max(...ys)).toBeGreaterThan(170);

    const midLeft = anim.leftFoot.find((k) => k.t === 0.5);
    expect(midLeft).toBeDefined();
    if (midLeft) {
      expect(Math.abs(midLeft.x - 200)).toBeLessThan(20);
      expect(Math.abs(midLeft.y - 120)).toBeLessThan(20);
    }
  });
});
