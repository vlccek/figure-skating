import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { JointName, MocapClip, Trick } from '@/types';

import { getTrickById, tricks, tricksById } from '../index';

const ALL_JOINT_NAMES: readonly JointName[] = [
  'pelvis', 'spine', 'neck', 'head',
  'left_shoulder', 'left_elbow', 'left_wrist',
  'right_shoulder', 'right_elbow', 'right_wrist',
  'left_hip', 'left_knee', 'left_ankle', 'left_toe',
  'right_hip', 'right_knee', 'right_ankle', 'right_toe',
];

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function loadMocapMock(): MocapClip {
  const path = resolve(process.cwd(), 'public/mocap/salchow-mock.json');
  return JSON.parse(readFileSync(path, 'utf-8')) as MocapClip;
}

describe('curriculum data integrity (tricks.json)', () => {
  it('contains exactly 29 tricks', () => {
    expect(tricks).toHaveLength(29);
  });

  it('has unique trick ids matching the kebab-case pattern', () => {
    const ids = tricks.map((t: Trick) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(ID_PATTERN);
    }
  });

  it('covers all levels 0..3 with the documented counts', () => {
    const counts = new Map<number, number>();
    for (const trick of tricks) {
      counts.set(trick.level, (counts.get(trick.level) ?? 0) + 1);
    }
    expect(counts.get(0)).toBe(7);
    expect(counts.get(1)).toBe(8);
    expect(counts.get(2)).toBe(8);
    expect(counts.get(3)).toBe(6);
  });

  it('covers all styles basics, figure and freestyle', () => {
    const styles = new Set(tricks.map((t: Trick) => t.style));
    expect([...styles].sort()).toEqual(['basics', 'figure', 'freestyle']);
  });

  it('has non-empty Czech content for every trick', () => {
    for (const trick of tricks) {
      expect(trick.name.length).toBeGreaterThan(1);
      expect(trick.summary.length).toBeGreaterThan(9);
      expect(trick.steps.length).toBeGreaterThanOrEqual(3);
      expect(trick.steps.every((s) => s.length >= 5)).toBe(true);
      expect(trick.tips.length).toBeGreaterThanOrEqual(2);
      expect(trick.tips.every((s) => s.length >= 5)).toBe(true);
      expect(trick.commonMistakes.length).toBeGreaterThanOrEqual(2);
      for (const mistake of trick.commonMistakes) {
        expect(mistake.mistake.length).toBeGreaterThanOrEqual(3);
        expect(mistake.cause.length).toBeGreaterThanOrEqual(3);
        expect(mistake.fix.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('only references existing prerequisites and forms an acyclic graph (DAG)', () => {
    const byId = new Set(tricks.map((t: Trick) => t.id));

    // Every prerequisite must exist.
    for (const trick of tricks) {
      for (const prerequisiteId of trick.prerequisites) {
        expect(byId.has(prerequisiteId), `unknown prerequisite ${prerequisiteId}`).toBe(true);
      }
    }

    // DFS cycle detection over the prerequisite graph.
    const WHITE = 0;
    const GRAY = 1;
    const BLACK = 2;
    const color = new Map<string, number>();
    for (const id of byId) color.set(id, WHITE);

    const visit = (id: string): boolean => {
      const current = color.get(id);
      if (current === GRAY) return true; // back edge => cycle
      if (current === BLACK) return false;
      color.set(id, GRAY);
      const trick = tricksById[id];
      for (const prerequisiteId of trick?.prerequisites ?? []) {
        if (visit(prerequisiteId)) return true;
      }
      color.set(id, BLACK);
      return false;
    };

    for (const id of byId) {
      expect(visit(id), `prerequisite graph contains a cycle reachable from ${id}`).toBe(false);
    }
  });

  it('has valid video segments for every trick', () => {
    for (const trick of tricks) {
      expect(trick.videoSegments.length).toBeGreaterThanOrEqual(1);
      for (const segment of trick.videoSegments) {
        expect(segment.id.length).toBeGreaterThan(0);
        expect(segment.youtubeId).toMatch(YOUTUBE_ID_PATTERN);
        expect(segment.title.length).toBeGreaterThan(1);
        expect(segment.label.length).toBeGreaterThan(1);
        expect(segment.startSec).toBeGreaterThanOrEqual(0);
        expect(segment.endSec).toBeGreaterThan(0);
        expect(segment.startSec).toBeLessThan(segment.endSec);
      }
    }
  });

  it('attaches a mocap file exclusively to salchow-jump', () => {
    for (const trick of tricks) {
      if (trick.id === 'salchow-jump') {
        expect(trick.mocapFile).toBe('/mocap/salchow-mock.json');
      } else {
        expect(trick.mocapFile).toBeUndefined();
      }
    }
  });
});

describe('public/mocap/salchow-mock.json', () => {
  const clip = loadMocapMock();

  it('matches the MocapClip header contract', () => {
    expect(clip.id).toBe('salchow-mock');
    expect(clip.trickId).toBe('salchow-jump');
    expect(clip.source).toBe('mock');
    expect(clip.fps).toBe(60);
    expect(clip.coordinateSystem).toBe('y-up');
  });

  it('contains at least 60 frames', () => {
    expect(clip.frames.length).toBeGreaterThanOrEqual(60);
  });

  it('bones reference valid joint names only', () => {
    expect(clip.bones.length).toBeGreaterThanOrEqual(17);
    for (const [parent, child] of clip.bones) {
      expect(ALL_JOINT_NAMES).toContain(parent);
      expect(ALL_JOINT_NAMES).toContain(child);
      expect(parent).not.toBe(child);
    }
  });

  it('every frame contains all 18 joints with finite coordinates', () => {
    for (const frame of clip.frames) {
      expect(Object.keys(frame.joints).sort()).toEqual([...ALL_JOINT_NAMES].sort());
      for (const name of ALL_JOINT_NAMES) {
        const joint = frame.joints[name];
        expect(joint).toBeDefined();
        expect(Number.isFinite(joint?.x)).toBe(true);
        expect(Number.isFinite(joint?.y)).toBe(true);
        expect(Number.isFinite(joint?.z)).toBe(true);
      }
    }
  });

  it('declares the documented key events', () => {
    expect(clip.keyEvents).toEqual({
      takeoffFrame: 25,
      apexFrame: 45,
      landingFrame: 65,
    });
  });
});

describe('data module helpers', () => {
  it('getTrickById resolves known ids and returns undefined otherwise', () => {
    expect(getTrickById('salchow-jump')?.name).toBe('Salchow');
    expect(getTrickById('nope-not-real')).toBeUndefined();
  });

  it('tricksById is keyed by trick id', () => {
    for (const [id, trick] of Object.entries(tricksById)) {
      expect(id).toBe(trick.id);
    }
  });
});
