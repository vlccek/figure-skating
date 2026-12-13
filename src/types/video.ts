/**
 * Video chapter contracts shared across the whole application.
 * A `VideoSegment` describes one coach-selected chapter of a YouTube video.
 */

/** Semantic kind of a video chapter, drives Czech labels in the UI. */
export type VideoSegmentType = 'explanation' | 'demo' | 'slowmo' | 'mistakes';

/**
 * One playable chapter of a YouTube video belonging to a trick.
 * `startSec`/`endSec` are seconds (floats allowed) within the referenced video.
 */
export interface VideoSegment {
  /** Unique segment identifier within a trick (e.g. `salchow-explanation`). */
  id: string;
  /** 11-character YouTube video identifier. */
  youtubeId: string;
  /** Human-readable chapter title (Czech). */
  title: string;
  /** Short chapter label shown on buttons/badges (Czech). */
  label: string;
  /** Chapter start position in seconds; playback seeks here and skips the intro. */
  startSec: number;
  /** Chapter end position in seconds; playback stops or loops back here. */
  endSec: number;
  /** Semantic chapter type. */
  type: VideoSegmentType;
  /** Optional playback rate applied when the chapter starts (e.g. `0.5` for slow-motion). */
  defaultPlaybackRate?: number;
}
