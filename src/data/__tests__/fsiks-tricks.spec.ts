import { describe, expect, it } from 'vitest';

import type { SkateType, Trick, TrickLevel, TrickStyle } from '@/types';

import rawFsiksTricks from '../fsiks-tricks.json';
import rawBaseTricks from '../tricks.json';

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VALID_STYLES: readonly TrickStyle[] = ['basics', 'figure', 'freestyle'];
const VALID_LEVELS: readonly TrickLevel[] = [0, 1, 2, 3];
const VALID_SKATE_TYPES: readonly SkateType[] = ['figure', 'hockey', 'both'];

const EXPECTED_TRICK_SPECS: ReadonlyArray<{
  id: string;
  name: string;
  englishName: string;
  style: TrickStyle;
  level: TrickLevel;
  skateType: SkateType;
  prerequisites: readonly string[];
}> = [
  {
    id: 'freestyle-180-jump',
    name: '180° skok',
    englishName: '180 Jump',
    style: 'freestyle',
    level: 1,
    skateType: 'both',
    prerequisites: ['two-foot-turn', 'snowplow-stop'],
  },
  {
    id: 'x-stop',
    name: 'X-Stop (V-Stop)',
    englishName: 'X-Stop',
    style: 'freestyle',
    level: 1,
    skateType: 'both',
    prerequisites: ['hockey-stop', 't-stop'],
  },
  {
    id: 'grapevine',
    name: 'Grapevine',
    englishName: 'Grapevine',
    style: 'freestyle',
    level: 2,
    skateType: 'both',
    prerequisites: ['two-foot-turn', 'mohawk-turn'],
  },
  {
    id: 'compass-spin',
    name: 'Compass',
    englishName: 'Compass',
    style: 'freestyle',
    level: 2,
    skateType: 'both',
    prerequisites: ['forward-edges', 'two-foot-spin'],
  },
  {
    id: 'infinity-8',
    name: 'Infinity 8',
    englishName: 'Infinity 8',
    style: 'freestyle',
    level: 2,
    skateType: 'both',
    prerequisites: ['forward-edges', 'mohawk-turn'],
  },
  {
    id: 'triangle-spin',
    name: 'Triangle Spin',
    englishName: 'Triangle Spin',
    style: 'freestyle',
    level: 2,
    skateType: 'both',
    prerequisites: ['two-foot-spin', 'mohawk-turn'],
  },
  {
    id: 'pendulum-footwork',
    name: 'Pendulum',
    englishName: 'Pendulum',
    style: 'freestyle',
    level: 2,
    skateType: 'both',
    prerequisites: ['mohawk-turn', 'crazylegs'],
  },
  {
    id: 'cantilever',
    name: 'Cantilever',
    englishName: 'Cantilever',
    style: 'freestyle',
    level: 3,
    skateType: 'both',
    prerequisites: ['spread-eagle', 'hydroblade'],
  },
  {
    id: 'bootslide',
    name: 'Bootslide (Heel Slide)',
    englishName: 'Bootslide',
    style: 'freestyle',
    level: 3,
    skateType: 'hockey',
    prerequisites: ['hockey-stop', 'knee-slide-spinout'],
  },
  {
    id: '450-stop',
    name: '450° Stop',
    englishName: '450 Stop',
    style: 'freestyle',
    level: 3,
    skateType: 'both',
    prerequisites: ['hockey-stop', 'freestyle-360-jump'],
  },
  {
    id: 'freestyle-540-jump',
    name: '540° skok',
    englishName: '540 Jump',
    style: 'freestyle',
    level: 3,
    skateType: 'both',
    prerequisites: ['freestyle-360-jump'],
  },
  {
    id: 'butterfly-kick-ice',
    name: 'Butterfly (B-Kick)',
    englishName: 'Butterfly Kick',
    style: 'freestyle',
    level: 3,
    skateType: 'both',
    prerequisites: ['freestyle-360-jump', 'crazylegs'],
  },
];

const fsiksTricks = rawFsiksTricks as Trick[];
const baseTricks = rawBaseTricks as Trick[];

const ALLOWED_TRICK_KEYS = new Set<string>([
  'id',
  'name',
  'englishName',
  'summary',
  'style',
  'level',
  'skateType',
  'prerequisites',
  'steps',
  'tips',
  'commonMistakes',
  'videoSegments',
  'previewImage',
]);
const ALLOWED_MISTAKE_KEYS = new Set<string>(['mistake', 'cause', 'fix']);

describe('FSIKS Tricktionary curriculum data (fsiks-tricks.json)', () => {
  it('contains exactly 12 tricks matching the required IDs, names, styles, levels, skateTypes, and prerequisites', () => {
    expect(Array.isArray(rawFsiksTricks)).toBe(true);
    expect(fsiksTricks).toHaveLength(12);

    const byId = new Map(fsiksTricks.map((trick) => [trick.id, trick]));
    for (const expected of EXPECTED_TRICK_SPECS) {
      const actual = byId.get(expected.id);
      expect(actual, `missing trick ${expected.id}`).toBeDefined();
      if (!actual) continue;
      expect(actual.name).toBe(expected.name);
      expect(actual.englishName).toBe(expected.englishName);
      expect(actual.style).toBe(expected.style);
      expect(actual.level).toBe(expected.level);
      expect(actual.skateType).toBe(expected.skateType);
      expect(actual.prerequisites).toEqual([...expected.prerequisites]);
    }
  });

  it('has unique kebab-case ids that are completely disjoint from tricks.json', () => {
    const fsiksIds = fsiksTricks.map((t) => t.id);
    const baseIds = new Set(baseTricks.map((t) => t.id));

    expect(new Set(fsiksIds).size).toBe(fsiksIds.length);
    for (const id of fsiksIds) {
      expect(id).toMatch(ID_PATTERN);
      expect(baseIds.has(id), `duplicate id ${id} also exists in tricks.json`).toBe(false);
    }
  });

  it('matches the Trick schema and content requirements for every entry', () => {
    for (const trick of fsiksTricks) {
      for (const key of Object.keys(trick)) {
        expect(ALLOWED_TRICK_KEYS.has(key), `unexpected property ${key} on ${trick.id}`).toBe(true);
      }

      expect(trick.name.length).toBeGreaterThanOrEqual(2);
      expect(trick.englishName).toBeDefined();
      expect(trick.englishName?.length).toBeGreaterThanOrEqual(2);
      expect(trick.summary.length).toBeGreaterThanOrEqual(10);
      expect(VALID_STYLES).toContain(trick.style);
      expect(VALID_LEVELS).toContain(trick.level);
      expect(VALID_SKATE_TYPES).toContain(trick.skateType);

      expect(trick.steps.length).toBeGreaterThanOrEqual(4);
      expect(trick.steps.length).toBeLessThanOrEqual(5);
      expect(trick.steps.every((step) => step.length >= 5)).toBe(true);

      expect(trick.tips.length).toBeGreaterThanOrEqual(2);
      expect(trick.tips.length).toBeLessThanOrEqual(3);
      expect(trick.tips.every((tip) => tip.length >= 5)).toBe(true);

      expect(trick.commonMistakes).toHaveLength(2);
      for (const mistake of trick.commonMistakes) {
        for (const key of Object.keys(mistake)) {
          expect(
            ALLOWED_MISTAKE_KEYS.has(key),
            `unexpected commonMistake property ${key} on ${trick.id}`,
          ).toBe(true);
        }
        expect(mistake.mistake.length).toBeGreaterThanOrEqual(3);
        expect(mistake.cause.length).toBeGreaterThanOrEqual(3);
        expect(mistake.fix.length).toBeGreaterThanOrEqual(3);
      }

      expect(trick.mocapFile).toBeUndefined();
      expect(trick.previewImage).toBe(`/previews/${trick.id}.webp`);
    }
  });

  it('sets videoSegments to an empty array on all 12 tricks', () => {
    for (const trick of fsiksTricks) {
      expect(trick.videoSegments).toEqual([]);
    }
  });

  it('references only existing prerequisites in tricks.json or fsiks-tricks.json without cycles', () => {
    const combinedTricks: Trick[] = [...baseTricks, ...fsiksTricks];
    const combinedById = new Map<string, Trick>();
    for (const trick of combinedTricks) {
      expect(combinedById.has(trick.id), `duplicate id ${trick.id}`).toBe(false);
      combinedById.set(trick.id, trick);
    }

    for (const trick of fsiksTricks) {
      expect(new Set(trick.prerequisites).size).toBe(trick.prerequisites.length);
      for (const prerequisiteId of trick.prerequisites) {
        expect(prerequisiteId).toMatch(ID_PATTERN);
        expect(
          combinedById.has(prerequisiteId),
          `unknown prerequisite ${prerequisiteId} referenced by ${trick.id}`,
        ).toBe(true);
      }
    }

    const WHITE = 0;
    const GRAY = 1;
    const BLACK = 2;
    const color = new Map<string, number>();
    for (const id of combinedById.keys()) {
      color.set(id, WHITE);
    }

    const hasCycle = (id: string): boolean => {
      const state = color.get(id);
      if (state === GRAY) return true;
      if (state === BLACK) return false;
      color.set(id, GRAY);
      const trick = combinedById.get(id);
      for (const prerequisiteId of trick?.prerequisites ?? []) {
        if (hasCycle(prerequisiteId)) return true;
      }
      color.set(id, BLACK);
      return false;
    };

    for (const id of combinedById.keys()) {
      expect(hasCycle(id), `prerequisite cycle detected from ${id}`).toBe(false);
    }
  });
});
