import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { JointName, MocapClip, SkateType, Trick, VideoSegmentType } from '@/types';

import { getFootworkByTrickId } from '../footwork';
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
const VALID_SKATE_TYPES: readonly SkateType[] = ['figure', 'hockey', 'both'];
const VALID_SEGMENT_TYPES: readonly VideoSegmentType[] = ['explanation', 'demo', 'slowmo', 'mistakes'];
const VALID_PLAYBACK_RATES: readonly number[] = [0.25, 0.5, 0.75, 1, 1.25, 1.5];
const FOOT_JOINTS: readonly JointName[] = ['left_ankle', 'left_toe', 'right_ankle', 'right_toe'];
const EXPECTED_3D_TRICKS: Record<string, string> = {
  'marching-gliding': '/mocap/marching-gliding.json',
  'forward-swizzles': '/mocap/forward-swizzles.json',
  'snowplow-stop': '/mocap/snowplow-stop.json',
  'backward-swizzles': '/mocap/backward-swizzles.json',
  'one-foot-glide': '/mocap/one-foot-glide.json',
  't-stop': '/mocap/t-stop.json',
  'forward-edges': '/mocap/forward-edges.json',
  'backward-crossovers': '/mocap/backward-crossovers.json',
  'two-foot-turn': '/mocap/two-foot-turn.json',
  'two-foot-spin': '/mocap/two-foot-spin.json',
  'bunny-hop': '/mocap/bunny-hop.json',
  'three-turn': '/mocap/three-turn.json',
  'one-foot-spin': '/mocap/one-foot-spin.json',
  'waltz-jump': '/mocap/waltz-jump.json',
  'salchow-jump': '/mocap/salchow.json',
  'toe-loop-jump': '/mocap/toe-loop.json',
  'loop-jump': '/mocap/loop.json',
  'flip-jump': '/mocap/flip.json',
  'axel-jump': '/mocap/axel.json',
  'sit-spin': '/mocap/sit-spin.json',
  'bracket-turn': '/mocap/bracket-turn.json',
};

function loadMocapFile(mocapPath: string): MocapClip {
  const relative = mocapPath.replace(/^\//, '');
  const path = resolve(process.cwd(), 'public', relative);
  return JSON.parse(readFileSync(path, 'utf-8')) as MocapClip;
}

describe('curriculum data integrity (tricks.json + fsiks-tricks.json)', () => {
  it('contains 44 tricks total (32 core incl. bracket/rocker/counter + 12 FSIKS)', () => {
    expect(tricks).toHaveLength(44);
  });

  it('has unique trick ids matching the kebab-case pattern', () => {
    const ids = tricks.map((t: Trick) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(ID_PATTERN);
    }
  });

  it('covers all levels 0..3 with expected counts (7/10/13/14)', () => {
    const counts = new Map<number, number>();
    for (const trick of tricks) {
      counts.set(trick.level, (counts.get(trick.level) ?? 0) + 1);
    }
    expect(counts.get(0)).toBe(7);
    expect(counts.get(1)).toBe(10);
    expect(counts.get(2)).toBe(13);
    expect(counts.get(3)).toBe(14);
  });

  it('covers all styles basics (12), figure (14) and freestyle (18)', () => {
    const counts = new Map<string, number>();
    for (const trick of tricks) {
      counts.set(trick.style, (counts.get(trick.style) ?? 0) + 1);
    }
    expect(counts.get('basics')).toBe(12);
    expect(counts.get('figure')).toBe(14);
    expect(counts.get('freestyle')).toBe(18);
  });

  it('uses valid skateType enums for every trick', () => {
    for (const trick of tricks) {
      expect(VALID_SKATE_TYPES).toContain(trick.skateType);
    }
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

    for (const trick of tricks) {
      expect(new Set(trick.prerequisites).size).toBe(trick.prerequisites.length);
      for (const prerequisiteId of trick.prerequisites) {
        expect(byId.has(prerequisiteId), `unknown prerequisite ${prerequisiteId}`).toBe(true);
      }
    }

    const WHITE = 0;
    const GRAY = 1;
    const BLACK = 2;
    const color = new Map<string, number>();
    for (const id of byId) color.set(id, WHITE);

    const visit = (id: string): boolean => {
      const current = color.get(id);
      if (current === GRAY) return true;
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

  it('removes irrelevant placeholder videos (videoSegments empty by default, or valid if present)', () => {
    const seenSegmentIds = new Set<string>();
    for (const trick of tricks) {
      expect(Array.isArray(trick.videoSegments)).toBe(true);
      expect(trick.videoSegments).toHaveLength(0);
      for (const segment of trick.videoSegments) {
        expect(segment.id.length).toBeGreaterThan(0);
        expect(seenSegmentIds.has(segment.id), `duplicate segment id ${segment.id}`).toBe(false);
        seenSegmentIds.add(segment.id);
        expect(segment.youtubeId).toMatch(YOUTUBE_ID_PATTERN);
        expect(segment.title.length).toBeGreaterThan(1);
        expect(segment.label.length).toBeGreaterThan(1);
        expect(VALID_SEGMENT_TYPES).toContain(segment.type);
        if (segment.defaultPlaybackRate !== undefined) {
          expect(VALID_PLAYBACK_RATES).toContain(segment.defaultPlaybackRate);
        }
        expect(segment.startSec).toBeGreaterThanOrEqual(0);
        expect(segment.endSec).toBeGreaterThan(0);
        expect(segment.startSec).toBeLessThan(segment.endSec);
      }
    }
  });

  it('provides a 2D footwork animation for every single one of the 44 tricks', () => {
    for (const trick of tricks) {
      const footwork = getFootworkByTrickId(trick.id);
      expect(footwork, `missing 2D footwork animation for ${trick.id}`).toBeDefined();
      expect(footwork?.trickId).toBe(trick.id);
    }
  });

  it('attaches 3D mocap files to all 21 tricks with real 3D models', () => {
    for (const trick of tricks) {
      const expected = EXPECTED_3D_TRICKS[trick.id];
      if (expected) {
        expect(trick.mocapFile).toBe(expected);
      } else {
        expect(trick.mocapFile).toBeUndefined();
      }
    }
  });

  it('references existing WebP preview files in public/previews/ for all 17 previewed tricks', () => {
    const previewed = tricks.filter((t) => t.previewImage !== undefined);
    expect(previewed).toHaveLength(17);
    for (const trick of previewed) {
      const relative = trick.previewImage?.replace(/^\//, '') ?? '';
      const fullPath = resolve(process.cwd(), 'public', relative);
      expect(existsSync(fullPath), `missing preview file ${fullPath}`).toBe(true);
    }
  });
});

describe('public/mocap/*.json for all 21 3D tricks', () => {
  for (const [trickId, mocapPath] of Object.entries(EXPECTED_3D_TRICKS)) {
    describe(mocapPath, () => {
      const clip = loadMocapFile(mocapPath);

      it('matches the MocapClip header contract and trickId', () => {
        expect(clip.trickId).toBe(trickId);
        expect(['FS-Jump3D', 'AthletePose3D', 'figureskating-guide', 'generated', 'mock']).toContain(
          clip.source,
        );
        expect(clip.fps).toBe(60);
        expect(clip.coordinateSystem).toBe('y-up');
        expect(clip.frames.length).toBeGreaterThanOrEqual(60);
      });

      it('bones and frames contain valid joints, upright anatomy, and bounded trajectory', () => {
        expect(clip.bones.length).toBeGreaterThanOrEqual(17);
        for (const [parent, child] of clip.bones) {
          expect(ALL_JOINT_NAMES).toContain(parent);
          expect(ALL_JOINT_NAMES).toContain(child);
          expect(parent).not.toBe(child);
        }

        for (let i = 0; i < clip.frames.length; i += 1) {
          const frame = clip.frames[i];
          expect(frame).toBeDefined();
          if (!frame) continue;
          expect(frame.frameIndex).toBe(i);
          expect(Object.keys(frame.joints).sort()).toEqual([...ALL_JOINT_NAMES].sort());
          expect(frame.joints.pelvis.y).toBeLessThan(frame.joints.spine.y);
          expect(frame.joints.spine.y).toBeLessThan(frame.joints.head.y);

          for (const name of ALL_JOINT_NAMES) {
            const joint = frame.joints[name];
            expect(Number.isFinite(joint.x)).toBe(true);
            expect(Number.isFinite(joint.y)).toBe(true);
            expect(Number.isFinite(joint.z)).toBe(true);
            expect(Math.abs(joint.x)).toBeLessThanOrEqual(5);
            expect(Math.abs(joint.z)).toBeLessThanOrEqual(5);
          }

          if (i > 0) {
            const prev = clip.frames[i - 1];
            if (prev) {
              const step = Math.hypot(
                frame.joints.pelvis.x - prev.joints.pelvis.x,
                frame.joints.pelvis.y - prev.joints.pelvis.y,
                frame.joints.pelvis.z - prev.joints.pelvis.z,
              );
              expect(step).toBeLessThan(0.35);
            }
          }
        }
      });

      it('keeps minimum foot height anchored at y = 0 and valid keyEvents when present', () => {
        const minFootY = Math.min(
          ...clip.frames.flatMap((frame) => FOOT_JOINTS.map((name) => frame.joints[name].y)),
        );
        expect(minFootY).toBeGreaterThanOrEqual(-0.02);
        expect(minFootY).toBeLessThanOrEqual(0.02);

        if (clip.keyEvents) {
          const { takeoffFrame, apexFrame, landingFrame } = clip.keyEvents;
          if (takeoffFrame !== undefined && apexFrame !== undefined && landingFrame !== undefined) {
            expect(takeoffFrame).toBeLessThan(apexFrame);
            expect(apexFrame).toBeLessThan(landingFrame);
          }
        }
      });
    });
  }
});

describe('data module helpers', () => {
  it('getTrickById resolves core, turns and FSIKS ids and returns undefined otherwise', () => {
    expect(getTrickById('salchow-jump')?.name).toBe('Salchow');
    expect(getTrickById('bracket-turn')?.name).toBe('Závorka (Bracket)');
    expect(getTrickById('rocker-turn')?.name).toBe('Rocker (Kolébkový obrat)');
    expect(getTrickById('counter-turn')?.name).toBe('Counter (Protiobrat)');
    expect(getTrickById('cantilever')?.name).toBe('Cantilever');
    expect(getTrickById('nope-not-real')).toBeUndefined();
  });

  it('tricksById is keyed by trick id', () => {
    for (const [id, trick] of Object.entries(tricksById)) {
      expect(id).toBe(trick.id);
    }
  });
});
