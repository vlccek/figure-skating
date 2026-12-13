import type { VideoSegment } from './video';

/** Curriculum style of a trick. */
export type TrickStyle = 'basics' | 'figure' | 'freestyle';

/** Difficulty level of a trick in the curriculum (0 = beginner). */
export type TrickLevel = 0 | 1 | 2 | 3;

/** Skate compatibility of a trick. */
export type SkateType = 'figure' | 'hockey' | 'both';

/** A typical mistake with its cause and a concrete fix, shown in trick detail. */
export interface CommonMistake {
  /** Short description of the mistake (Czech). */
  mistake: string;
  /** Why the mistake typically happens (Czech). */
  cause: string;
  /** Concrete coaching advice to fix the mistake (Czech). */
  fix: string;
}

/**
 * One element of the skating curriculum.
 * `prerequisites` reference other trick `id`s and must form an acyclic graph (DAG).
 */
export interface Trick {
  /** Stable kebab-case identifier (e.g. `salchow-jump`). */
  id: string;
  /** Czech display name. */
  name: string;
  /** English display name, used for search. */
  englishName?: string;
  /** One-sentence Czech summary. */
  summary: string;
  /** Curriculum style. */
  style: TrickStyle;
  /** Difficulty level `0..3`. */
  level: TrickLevel;
  /** Required skate type. */
  skateType: SkateType;
  /** IDs of prerequisite tricks (must exist and form a DAG). */
  prerequisites: string[];
  /** Step-by-step instructions (Czech). */
  steps: string[];
  /** Coaching tips (Czech). */
  tips: string[];
  /** Typical mistakes with causes and fixes. */
  commonMistakes: CommonMistake[];
  /** Video chapters attached to this trick. */
  videoSegments: VideoSegment[];
  /** Path to a motion-capture JSON in `public/` (e.g. `/mocap/salchow-mock.json`); omit when no 3D data exists. */
  mocapFile?: string;
  /** Optional path to a compressed animated preview image in `public/` (e.g. `/previews/cantilever.webp`). */
  previewImage?: string;
}
