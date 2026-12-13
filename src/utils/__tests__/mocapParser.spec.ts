import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { parseMocapClip } from '@/utils/mocapParser';

import { interpolateFrame, normalizeMocapClip } from '../mocapParser';

import type { MocapClip, MotionFrame } from '@/types';

function readMockClip(): MocapClip {
  const path = resolve(process.cwd(), 'public/mocap/salchow-mock.json');
  return JSON.parse(readFileSync(path, 'utf-8')) as MocapClip;
}

/** Minimal valid z-up clip (2 frames, one joint set built by hand). */
function buildZUpClip(): MocapClip {
  const makeFrame = (frameIndex: number): MotionFrame => ({
    frameIndex,
    timestampSec: frameIndex / 60,
    joints: {
      pelvis: { x: 0, y: 1.5, z: 0 },
      spine: { x: 0, y: 1.8, z: 0 },
      neck: { x: 0, y: 2.0, z: 0 },
      head: { x: 0, y: 2.1, z: 0 },
      left_shoulder: { x: 0.2, y: 1.9, z: 0 },
      left_elbow: { x: 0.3, y: 1.7, z: 0 },
      left_wrist: { x: 0.35, y: 1.5, z: 0 },
      right_shoulder: { x: -0.2, y: 1.9, z: 0 },
      right_elbow: { x: -0.3, y: 1.7, z: 0 },
      right_wrist: { x: -0.35, y: 1.5, z: 0 },
      left_hip: { x: 0.14, y: 1.4, z: 0 },
      left_knee: { x: 0.16, y: 0.9, z: 0 },
      left_ankle: { x: 0.18, y: 0.4, z: 0 },
      left_toe: { x: 0.18, y: 0.35, z: 0.2 },
      right_hip: { x: -0.14, y: 1.4, z: 0 },
      right_knee: { x: -0.16, y: 0.9, z: 0 },
      right_ankle: { x: -0.18, y: 0.4, z: 0 },
      right_toe: { x: -0.18, y: 0.35, z: 0.2 },
    },
  });
  return {
    id: 'zup-test',
    trickId: 'waltz-jump',
    source: 'FS-Jump3D',
    fps: 60,
    coordinateSystem: 'z-up',
    bones: [['pelvis', 'spine']],
    frames: [makeFrame(1), makeFrame(0)],
  };
}

describe('parseMocapClip', () => {
  it('parses the real salchow-mock.json and anchors feet to y = 0', () => {
    const raw = readMockClip();
    const clip = parseMocapClip(raw);

    expect(clip.id).toBe('salchow-mock');
    expect(clip.trickId).toBe('salchow-jump');
    expect(clip.fps).toBe(60);
    expect(clip.coordinateSystem).toBe('y-up');
    expect(clip.frames).toHaveLength(90);
    expect(clip.keyEvents).toEqual({ takeoffFrame: 25, apexFrame: 45, landingFrame: 65 });

    // Ice anchoring: no foot coordinate may be below y = 0...
    for (const frame of clip.frames) {
      for (const footName of ['left_ankle', 'left_toe', 'right_ankle', 'right_toe'] as const) {
        expect(frame.joints[footName].y).toBeGreaterThanOrEqual(0);
      }
    }
    // ...and the lowest foot coordinate of the whole clip sits exactly on the ice plane.
    const minFootY = Math.min(
      ...clip.frames.flatMap((frame) => [
        frame.joints['left_ankle']?.y ?? 1,
        frame.joints['left_toe']?.y ?? 1,
        frame.joints['right_ankle']?.y ?? 1,
        frame.joints['right_toe']?.y ?? 1,
      ]),
    );
    expect(minFootY).toBeCloseTo(0, 5);
  });

  it('falls back to the default skeleton when bones are missing', () => {
    const raw = readMockClip() as unknown as Record<string, unknown>;
    delete raw['bones'];
    const clip = parseMocapClip(raw);
    expect(clip.bones.length).toBeGreaterThanOrEqual(17);
  });

  it('throws a descriptive Czech error for non-object input', () => {
    expect(() => parseMocapClip('nonsense')).toThrow('platný JSON objekt');
    expect(() => parseMocapClip(null)).toThrow('platný JSON objekt');
  });

  it('throws for missing header fields', () => {
    expect(() => parseMocapClip({})).toThrow('„id“');
    expect(() => parseMocapClip({ id: 'x' })).toThrow('„trickId“');
    expect(() =>
      parseMocapClip({ id: 'x', trickId: 'y', source: 'unknown-source', fps: 60, coordinateSystem: 'y-up', frames: [] }),
    ).toThrow('„source“');
    expect(() =>
      parseMocapClip({ id: 'x', trickId: 'y', source: 'mock', fps: 0, coordinateSystem: 'y-up', frames: [] }),
    ).toThrow('„fps“');
    expect(() =>
      parseMocapClip({ id: 'x', trickId: 'y', source: 'mock', fps: 60, coordinateSystem: 'flat', frames: [] }),
    ).toThrow('„coordinateSystem“');
    expect(() =>
      parseMocapClip({ id: 'x', trickId: 'y', source: 'mock', fps: 60, coordinateSystem: 'y-up', frames: [] }),
    ).toThrow('alespoň jeden snímek');
  });

  it('throws when a frame misses a joint or has NaN coordinates', () => {
    const raw = readMockClip() as unknown as Record<string, unknown>;
    const frames = raw['frames'] as Array<Record<string, unknown>>;
    const firstFrame = frames[0];
    if (!firstFrame) throw new Error('expected at least one frame in the mock');
    const broken = JSON.parse(JSON.stringify(firstFrame)) as Record<string, unknown>;
    const joints = broken['joints'] as Record<string, unknown>;
    delete joints['head'];
    raw['frames'] = [broken];
    expect(() => parseMocapClip(raw)).toThrow('kloub „head“');

    const nonObjectJoint = JSON.parse(JSON.stringify(firstFrame)) as Record<string, unknown>;
    (nonObjectJoint['joints'] as Record<string, unknown>)['pelvis'] = 'bad';
    raw['frames'] = [nonObjectJoint];
    expect(() => parseMocapClip(raw)).toThrow('Kloub „pelvis“');

    const nanFrame = JSON.parse(JSON.stringify(firstFrame)) as Record<string, unknown>;
    const nanJoints = nanFrame['joints'] as Record<string, Record<string, unknown>>;
    const pelvisJoint = nanJoints['pelvis'];
    if (!pelvisJoint) throw new Error('expected pelvis joint in the mock');
    pelvisJoint['x'] = 'NaN';
    raw['frames'] = [nanFrame];
    expect(() => parseMocapClip(raw)).toThrow('Kloub „pelvis“');

    const literalNan = JSON.parse(
      '{"id":"x","trickId":"y","source":"mock","fps":60,"coordinateSystem":"y-up","frames":[{"frameIndex":0,"timestampSec":0,"joints":{"pelvis":{"x":0,"y":null,"z":0}}}]}',
    );
    expect(() => parseMocapClip(literalNan)).toThrow('Kloub „pelvis“');
  });

  it('throws when keyEvents reference out-of-range frames or invalid non-numeric values', () => {
    const raw = readMockClip() as unknown as Record<string, unknown>;
    raw['keyEvents'] = { takeoffFrame: 999_999 };
    expect(() => parseMocapClip(raw)).toThrow('mimo rozsah');

    raw['keyEvents'] = { apexFrame: -1 };
    expect(() => parseMocapClip(raw)).toThrow('mimo rozsah');

    raw['keyEvents'] = { takeoffFrame: '25' };
    expect(() => parseMocapClip(raw)).toThrow('celé číslo');

    raw['keyEvents'] = { landingFrame: null };
    expect(() => parseMocapClip(raw)).toThrow('celé číslo');

    raw['keyEvents'] = { apexFrame: 12.5 };
    expect(() => parseMocapClip(raw)).toThrow('celé číslo');

    raw['keyEvents'] = { takeoffFrame: 25, apexFrame: undefined };
    expect(parseMocapClip(raw).keyEvents).toEqual({ takeoffFrame: 25 });
  });

  it('accepts AthletePose3D and generated sources and auto-converts raw Human3.6M payloads', () => {
    const generated = readMockClip();
    generated.source = 'generated';
    expect(parseMocapClip(generated).source).toBe('generated');

    const ap3d = readMockClip();
    ap3d.source = 'AthletePose3D';
    expect(parseMocapClip(ap3d).source).toBe('AthletePose3D');

    const guide = readMockClip();
    guide.source = 'figureskating-guide';
    expect(parseMocapClip(guide).source).toBe('figureskating-guide');

    // Minimal 3-frame raw H36M [frame][17][3] in millimeters (z-up)
    const makePose = (zOffset: number) => [
      [0, 0, 950 + zOffset], // Hip
      [120, 0, 920 + zOffset], // RHip
      [130, 50, 500 + zOffset], // RKnee
      [140, 0, 60 + zOffset], // RAnkle
      [-120, 0, 920 + zOffset], // LHip
      [-130, 50, 500 + zOffset], // LKnee
      [-140, 0, 60 + zOffset], // LAnkle
      [0, 0, 1100 + zOffset], // Spine
      [0, 0, 1300 + zOffset], // Thorax
      [0, 0, 1450 + zOffset], // Neck
      [0, 0, 1650 + zOffset], // Head
      [-200, 0, 1400 + zOffset], // LShoulder
      [-300, 0, 1150 + zOffset], // LElbow
      [-350, 0, 950 + zOffset], // LWrist
      [200, 0, 1400 + zOffset], // RShoulder
      [300, 0, 1150 + zOffset], // RElbow
      [350, 0, 950 + zOffset], // RWrist
    ];
    const clip = parseMocapClip([makePose(0), makePose(350), makePose(0)], {
      id: 'uploaded-h36m',
      trickId: 'axel-jump',
    });
    expect(clip.id).toBe('uploaded-h36m');
    expect(clip.trickId).toBe('axel-jump');
    expect(clip.source).toBe('FS-Jump3D');
    expect(clip.coordinateSystem).toBe('y-up');
    expect(clip.frames).toHaveLength(3);
    expect(clip.keyEvents?.apexFrame).toBe(1);
  });
});

describe('normalizeMocapClip', () => {
  it('converts z-up coordinates to y-up with (x, y, z) -> (x, z, -y)', () => {
    const clip = normalizeMocapClip(buildZUpClip());

    expect(clip.coordinateSystem).toBe('y-up');
    // z-up (0, 1.5, 0) -> y-up (0, 0, -1.5)
    const pelvis = clip.frames[0]?.joints['pelvis'];
    expect(pelvis?.x).toBeCloseTo(0, 5);
    expect(pelvis?.z).toBeCloseTo(-1.5, 5);
    // z-up (0.18, 0.35, 0.2) -> y-up (0.18, 0.2, -0.35)
    const toe = clip.frames[0]?.joints['left_toe'];
    expect(toe?.y).toBeCloseTo(0.2, 5);
    expect(toe?.z).toBeCloseTo(-0.35, 5);
    // Feet (ankle y = 0 after conversion) define the ice plane: no shifting happens.
    const ankle = clip.frames[0]?.joints['left_ankle'];
    expect(ankle?.y).toBeCloseTo(0, 5);
    expect(ankle?.y).toBeGreaterThanOrEqual(0);
  });

  it('sorts frames ascending by frameIndex', () => {
    const clip = normalizeMocapClip(buildZUpClip());
    const indices = clip.frames.map((f) => f.frameIndex);
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    expect(indices[0]).toBe(0);
  });

  it('clones frames and joints for y-up clips without mutating the caller input', () => {
    const original = readMockClip();
    const originalPelvisY = original.frames[0]?.joints.pelvis.y;
    const originalLeftAnkleY = original.frames[0]?.joints.left_ankle.y;
    const normalized = normalizeMocapClip(original);

    expect(normalized.frames[0]).not.toBe(original.frames[0]);
    expect(normalized.frames[0]?.joints).not.toBe(original.frames[0]?.joints);
    expect(normalized.frames[0]?.joints.pelvis).not.toBe(original.frames[0]?.joints.pelvis);
    expect(original.frames[0]?.joints.pelvis.y).toBe(originalPelvisY);
    expect(original.frames[0]?.joints.left_ankle.y).toBe(originalLeftAnkleY);

    // Even when minFootY is already 0, mutating normalized output does not affect input.
    const normalizedAgain = normalizeMocapClip(normalized);
    expect(normalizedAgain.frames[0]).not.toBe(normalized.frames[0]);
    expect(normalizedAgain.frames[0]?.joints).not.toBe(normalized.frames[0]?.joints);
  });
});

describe('interpolateFrame', () => {
  it('returns boundary frames outside the range and interpolates in between', () => {
    const clip = normalizeMocapClip(readMockClip());
    const frames = clip.frames;

    expect(interpolateFrame(frames, -5).frameIndex).toBe(frames[0]?.frameIndex);
    expect(interpolateFrame(frames, 10_000).frameIndex).toBe(frames[frames.length - 1]?.frameIndex);

    // Midpoint interpolation between two consecutive integer frames: 30.5
    const lower = interpolateFrame(frames, 30);
    const upper = interpolateFrame(frames, 31);
    const mid = interpolateFrame(frames, 30.5);
    expect(mid.joints['pelvis']?.y).toBeCloseTo(
      ((lower.joints['pelvis']?.y ?? 0) + (upper.joints['pelvis']?.y ?? 0)) / 2,
      5,
    );
    expect(mid.frameIndex).toBeCloseTo(30.5, 5);
  });

  it('keeps interpolation at integer positions stable', () => {
    const clip = normalizeMocapClip(readMockClip());
    expect(interpolateFrame(clip.frames, 12)).toEqual(clip.frames[12]);
  });

  it('throws for empty frames or non-finite input', () => {
    expect(() => interpolateFrame([], 0)).toThrow('alespoň jeden snímek');
    const clip = normalizeMocapClip(readMockClip());
    expect(() => interpolateFrame(clip.frames, Number.NaN)).toThrow('konečné číslo');
  });
});
