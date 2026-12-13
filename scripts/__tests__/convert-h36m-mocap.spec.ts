import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { H36M_JOINT_ORDER } from '../../src/utils/h36mAdapter';
import { convertH36mFile, parseCliArgs } from '../convert-h36m-mocap';

import type { MocapClip } from '../../src/types';

function makeSampleH36mFrames(): number[][][] {
  return Array.from({ length: 10 }, (_, frameIdx) => {
    const lift = frameIdx >= 3 && frameIdx <= 7
      ? Math.sin(((frameIdx - 3) / 4) * Math.PI) * 350
      : 0;
    const coords: Record<string, [number, number, number]> = {
      Hip: [frameIdx * 100, 0, 950 + lift],
      RHip: [frameIdx * 100 - 120, 0, 920 + lift],
      RKnee: [frameIdx * 100 - 120, -30, 500 + lift],
      RAnkle: [frameIdx * 100 - 120, 0, 40 + lift],
      LHip: [frameIdx * 100 + 120, 0, 920 + lift],
      LKnee: [frameIdx * 100 + 120, -30, 500 + lift],
      LAnkle: [frameIdx * 100 + 120, 0, 40 + lift],
      Spine: [frameIdx * 100, 0, 1200 + lift],
      Thorax: [frameIdx * 100, 0, 1400 + lift],
      Neck: [frameIdx * 100, 0, 1460 + lift],
      Head: [frameIdx * 100, 0, 1680 + lift],
      LShoulder: [frameIdx * 100 + 180, 0, 1420 + lift],
      LElbow: [frameIdx * 100 + 280, 0, 1200 + lift],
      LWrist: [frameIdx * 100 + 320, 0, 1020 + lift],
      RShoulder: [frameIdx * 100 - 180, 0, 1420 + lift],
      RElbow: [frameIdx * 100 - 280, 0, 1200 + lift],
      RWrist: [frameIdx * 100 - 320, 0, 1020 + lift],
    };
    return H36M_JOINT_ORDER.map((name) => coords[name] ?? [0, 0, 0]);
  });
}

describe('parseCliArgs', () => {
  it('parses required and optional flags including defaults', () => {
    const parsed = parseCliArgs([
      '--input', 'raw/salchow.json',
      '--output', 'public/mocap/salchow.json',
      '--trick-id', 'salchow-jump',
    ]);

    expect(parsed).toEqual({
      input: 'raw/salchow.json',
      output: 'public/mocap/salchow.json',
      trickId: 'salchow-jump',
      id: 'salchow',
      source: 'FS-Jump3D',
      fps: 60,
    });
  });

  it('supports --flag=value syntax and custom source/fps/coord/id', () => {
    const parsed = parseCliArgs([
      '--input=in.json',
      '--output=out/axel.json',
      '--trick-id=axel-jump',
      '--id=axel-ap3d',
      '--source=AthletePose3D',
      '--fps=120',
      '--coord=y-up',
    ]);

    expect(parsed).toEqual({
      input: 'in.json',
      output: 'out/axel.json',
      trickId: 'axel-jump',
      id: 'axel-ap3d',
      source: 'AthletePose3D',
      fps: 120,
      coordinateSystem: 'y-up',
    });
  });

  it('throws descriptive errors for missing or invalid arguments', () => {
    expect(() => parseCliArgs(['--output', 'o.json', '--trick-id', 'x'])).toThrow('--input');
    expect(() => parseCliArgs(['--input', 'i.json', '--trick-id', 'x'])).toThrow('--output');
    expect(() => parseCliArgs(['--input', 'i.json', '--output', 'o.json'])).toThrow('--trick-id');
    expect(() =>
      parseCliArgs([
        '--input', 'i.json',
        '--output', 'o.json',
        '--trick-id', 'x',
        '--source', 'invalid',
      ]),
    ).toThrow('--source');
    expect(() =>
      parseCliArgs([
        '--input', 'i.json',
        '--output', 'o.json',
        '--trick-id', 'x',
        '--fps', '0',
      ]),
    ).toThrow('--fps');
  });
});

describe('convertH36mFile', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reads an H36M JSON file and writes a normalized MocapClip JSON file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'h36m-cli-'));
    tempDirs.push(dir);

    const inputPath = join(dir, 'raw.json');
    const outputPath = join(dir, 'nested', 'axel.json');
    writeFileSync(inputPath, JSON.stringify({ poses: makeSampleH36mFrames() }), 'utf-8');

    const clip = convertH36mFile({
      input: inputPath,
      output: outputPath,
      trickId: 'axel-jump',
      id: 'axel-test',
      source: 'FS-Jump3D',
      fps: 60,
      coordinateSystem: 'z-up',
    });

    const written = JSON.parse(readFileSync(outputPath, 'utf-8')) as MocapClip;
    expect(written.id).toBe('axel-test');
    expect(written.trickId).toBe('axel-jump');
    expect(written.source).toBe('FS-Jump3D');
    expect(written.coordinateSystem).toBe('y-up');
    expect(written.frames).toHaveLength(10);
    expect(written.bones).toHaveLength(17);
    expect(written.keyEvents?.apexFrame).toBe(5);
    expect(clip.frames[0]?.joints.left_toe.y).toBeGreaterThanOrEqual(0);
  });
});
