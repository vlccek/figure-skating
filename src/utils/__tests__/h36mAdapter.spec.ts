import { describe, expect, it } from 'vitest';

import {
  convertH36mToMocapClip,
  H36M_JOINT_ORDER,
  isH36mPayload,
} from '../h36mAdapter';

import type { JointName } from '@/types';

/** Builds a synthetic standing H36M 17-joint pose in z-up millimeters (or meters). */
function buildZUpTupleFrame(options?: {
  scaleMm?: number;
  offsetX?: number;
  offsetY?: number;
  liftZ?: number;
  footLiftZ?: number;
}): number[][] {
  const s = options?.scaleMm ?? 1;
  const ox = options?.offsetX ?? 0;
  const oy = options?.offsetY ?? 0;
  const lz = options?.liftZ ?? 0;
  const fz = options?.footLiftZ ?? lz;

  // Standing skater facing -Y (in z-up: +X is left, -X is right, +Y is back, -Y is front, +Z is up)
  // After z-up -> y-up (x, z, -y), facing becomes +Z!
  const joints: Record<string, [number, number, number]> = {
    Hip: [ox, oy, (0.95 + lz) * s],
    RHip: [ox - 0.12 * s, oy, (0.92 + lz) * s],
    RKnee: [ox - 0.12 * s, oy - 0.04 * s, (0.50 + fz) * s],
    RAnkle: [ox - 0.12 * s, oy, (0.04 + fz) * s],
    LHip: [ox + 0.12 * s, oy, (0.92 + lz) * s],
    LKnee: [ox + 0.12 * s, oy - 0.04 * s, (0.50 + fz) * s],
    LAnkle: [ox + 0.12 * s, oy, (0.04 + fz) * s],
    Spine: [ox, oy, (1.20 + lz) * s],
    Thorax: [ox, oy, (1.40 + lz) * s],
    Neck: [ox, oy, (1.46 + lz) * s],
    Head: [ox, oy, (1.68 + lz) * s],
    LShoulder: [ox + 0.18 * s, oy, (1.42 + lz) * s],
    LElbow: [ox + 0.28 * s, oy, (1.20 + lz) * s],
    LWrist: [ox + 0.32 * s, oy, (1.02 + lz) * s],
    RShoulder: [ox - 0.18 * s, oy, (1.42 + lz) * s],
    RElbow: [ox - 0.28 * s, oy, (1.20 + lz) * s],
    RWrist: [ox - 0.32 * s, oy, (1.02 + lz) * s],
  };

  return H36M_JOINT_ORDER.map((name) => joints[name] ?? [0, 0, 0]);
}

function buildNamedYUpMap(liftY = 0, footLiftY = liftY): Record<string, { x: number; y: number; z: number; confidence: number }> {
  return {
    Hip: { x: 2.0, y: 0.95 + liftY, z: 3.0, confidence: 0.95 },
    RHip: { x: 1.88, y: 0.92 + liftY, z: 3.0, confidence: 0.95 },
    RKnee: { x: 1.88, y: 0.50 + footLiftY, z: 3.03, confidence: 0.95 },
    RAnkle: { x: 1.88, y: 0.04 + footLiftY, z: 3.0, confidence: 0.95 },
    LHip: { x: 2.12, y: 0.92 + liftY, z: 3.0, confidence: 0.95 },
    LKnee: { x: 2.12, y: 0.50 + footLiftY, z: 3.03, confidence: 0.95 },
    LAnkle: { x: 2.12, y: 0.04 + footLiftY, z: 3.0, confidence: 0.95 },
    Spine: { x: 2.0, y: 1.20 + liftY, z: 3.0, confidence: 0.95 },
    Thorax: { x: 2.0, y: 1.40 + liftY, z: 3.0, confidence: 0.95 },
    Neck: { x: 2.0, y: 1.46 + liftY, z: 3.0, confidence: 0.95 },
    Head: { x: 2.0, y: 1.68 + liftY, z: 3.0, confidence: 0.95 },
    LShoulder: { x: 2.18, y: 1.42 + liftY, z: 3.0, confidence: 0.95 },
    LElbow: { x: 2.28, y: 1.20 + liftY, z: 3.0, confidence: 0.95 },
    LWrist: { x: 2.32, y: 1.02 + liftY, z: 3.0, confidence: 0.95 },
    RShoulder: { x: 1.82, y: 1.42 + liftY, z: 3.0, confidence: 0.95 },
    RElbow: { x: 1.72, y: 1.20 + liftY, z: 3.0, confidence: 0.95 },
    RWrist: { x: 1.68, y: 1.02 + liftY, z: 3.0, confidence: 0.95 },
  };
}

describe('H36M_JOINT_ORDER', () => {
  it('contains the 17 standard Human3.6M joints in canonical order', () => {
    expect(H36M_JOINT_ORDER).toHaveLength(17);
    expect(H36M_JOINT_ORDER[0]).toBe('Hip');
    expect(H36M_JOINT_ORDER[10]).toBe('Head');
    expect(H36M_JOINT_ORDER[16]).toBe('RWrist');
  });
});

describe('isH36mPayload', () => {
  it('accepts [frame][17][3] arrays and object wrappers with poses/frames/joints3d', () => {
    const tupleFrames = [buildZUpTupleFrame(), buildZUpTupleFrame()];
    expect(isH36mPayload(tupleFrames)).toBe(true);
    expect(isH36mPayload({ poses: tupleFrames })).toBe(true);
    expect(isH36mPayload({ joints3d: tupleFrames })).toBe(true);
    expect(isH36mPayload({ frames: [buildNamedYUpMap()] })).toBe(true);
    expect(
      isH36mPayload({ frames: [{ frameIndex: 0, joints: buildNamedYUpMap() }] }),
    ).toBe(true);
  });

  it('rejects empty, malformed, wrong-joint-count, and internal MocapClip payloads', () => {
    expect(isH36mPayload(null)).toBe(false);
    expect(isH36mPayload([])).toBe(false);
    expect(isH36mPayload({ poses: [] })).toBe(false);
    expect(isH36mPayload([buildZUpTupleFrame().slice(0, 16)])).toBe(false);
    expect(
      isH36mPayload([
        [...buildZUpTupleFrame(), [0, 0, 0]],
      ]),
    ).toBe(false);
    expect(
      isH36mPayload({
        id: 'salchow-mock',
        trickId: 'salchow-jump',
        frames: [{ frameIndex: 0, timestampSec: 0, joints: { pelvis: { x: 0, y: 1, z: 0 } } }],
      }),
    ).toBe(false);
    expect(
      isH36mPayload([
        buildZUpTupleFrame().map((pt, idx) => (idx === 0 ? [Number.NaN, 0, 0] : pt)),
      ]),
    ).toBe(false);
  });
});

describe('convertH36mToMocapClip', () => {
  it('converts millimeter z-up [frame][17][3] sequences to y-up meters and anchors feet to y=0', () => {
    const rawFrames = Array.from({ length: 15 }, (_, idx) => {
      const t = idx / 14;
      // Smooth jump peaking at frame 7
      const flight = idx >= 3 && idx <= 11 ? Math.sin(((idx - 3) / 8) * Math.PI) * 0.45 : 0;
      return buildZUpTupleFrame({
        scaleMm: 1000,
        offsetX: (5.0 + t * 2.0) * 1000,
        offsetY: -10.0 * 1000,
        liftZ: flight,
        footLiftZ: flight,
      });
    });

    const clip = convertH36mToMocapClip(rawFrames, {
      id: 'fs-jump3d-test',
      trickId: 'salchow-jump',
      source: 'FS-Jump3D',
      fps: 60,
      coordinateSystem: 'z-up',
    });

    expect(clip.id).toBe('fs-jump3d-test');
    expect(clip.trickId).toBe('salchow-jump');
    expect(clip.source).toBe('FS-Jump3D');
    expect(clip.fps).toBe(60);
    expect(clip.coordinateSystem).toBe('y-up');
    expect(clip.bones).toHaveLength(17);
    expect(clip.frames).toHaveLength(15);

    const expectedJoints: JointName[] = [
      'pelvis', 'spine', 'neck', 'head',
      'left_shoulder', 'left_elbow', 'left_wrist',
      'right_shoulder', 'right_elbow', 'right_wrist',
      'left_hip', 'left_knee', 'left_ankle', 'left_toe',
      'right_hip', 'right_knee', 'right_ankle', 'right_toe',
    ];
    for (const jointName of expectedJoints) {
      expect(clip.frames[0]?.joints[jointName]).toBeDefined();
    }

    // Millimeter -> meter scale check: pelvis -> head height should be ~0.73 m, not ~730 m
    const f0 = clip.frames[0]!;
    const torsoHeight = f0.joints.head.y - f0.joints.pelvis.y;
    expect(torsoHeight).toBeGreaterThan(0.5);
    expect(torsoHeight).toBeLessThan(1.0);
    expect(f0.joints.pelvis.y).toBeLessThan(f0.joints.spine.y);
    expect(f0.joints.spine.y).toBeLessThan(f0.joints.neck.y);
    expect(f0.joints.neck.y).toBeLessThan(f0.joints.head.y);

    // Synthesized toes: ~0.16 m forward horizontally from ankle and lowered toward ice plane
    const lToeDx = f0.joints.left_toe.x - f0.joints.left_ankle.x;
    const lToeDz = f0.joints.left_toe.z - f0.joints.left_ankle.z;
    expect(Math.hypot(lToeDx, lToeDz)).toBeCloseTo(0.16, 2);
    expect(f0.joints.left_toe.y).toBeLessThan(f0.joints.left_ankle.y);
    expect(f0.joints.left_toe.y).toBeCloseTo(0, 4);

    // Trajectory centered around [0, 0]
    const meanPelvisX =
      clip.frames.reduce((sum, f) => sum + f.joints.pelvis.x, 0) / clip.frames.length;
    const meanPelvisZ =
      clip.frames.reduce((sum, f) => sum + f.joints.pelvis.z, 0) / clip.frames.length;
    expect(meanPelvisX).toBeCloseTo(0, 4);
    expect(meanPelvisZ).toBeCloseTo(0, 4);

    // Auto-detected key events
    expect(clip.keyEvents).toBeDefined();
    expect(clip.keyEvents?.apexFrame).toBe(7);
    expect(clip.keyEvents?.takeoffFrame).toBeLessThan(7);
    expect(clip.keyEvents?.landingFrame).toBeGreaterThan(7);
  });

  it('converts named H36M joint maps in meters y-up and preserves confidence & explicit keyEvents', () => {
    const raw = {
      fps: 120,
      coordinateSystem: 'y-up',
      frames: [
        buildNamedYUpMap(0, 0),
        buildNamedYUpMap(0.4, 0.35),
        buildNamedYUpMap(0, 0),
      ],
    };

    const clip = convertH36mToMocapClip(raw, {
      id: 'athletepose-test',
      trickId: 'axel-jump',
      source: 'AthletePose3D',
      keyEvents: { takeoffFrame: 0, apexFrame: 1, landingFrame: 2 },
    });

    expect(clip.fps).toBe(120);
    expect(clip.source).toBe('AthletePose3D');
    expect(clip.keyEvents).toEqual({ takeoffFrame: 0, apexFrame: 1, landingFrame: 2 });
    expect(clip.frames[1]?.joints.pelvis.confidence).toBe(0.95);
    expect(clip.frames[1]?.joints.left_toe.confidence).toBe(0.95);
    expect(clip.frames[0]?.joints.left_toe.y).toBeCloseTo(0, 5);
  });

  it('throws descriptive errors on invalid inputs', () => {
    expect(() =>
      convertH36mToMocapClip([], {
        id: 'x',
        trickId: 'y',
        source: 'FS-Jump3D',
      }),
    ).toThrow('Human3.6M');

    expect(() =>
      convertH36mToMocapClip([buildZUpTupleFrame()], {
        id: '',
        trickId: 'y',
        source: 'FS-Jump3D',
      }),
    ).toThrow('id');
  });
});
