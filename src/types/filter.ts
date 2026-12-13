import type { ProgressStatus } from './progress';
import type { SkateType, TrickLevel, TrickStyle } from './trick';

/**
 * State of the curriculum filters.
 * Empty arrays mean "no restriction" for that dimension.
 */
export interface FilterState {
  /** Free-text query matched against `name`, `englishName` and `summary` (diacritics-insensitive). */
  searchQuery: string;
  /** Selected styles; empty = all styles. */
  styles: TrickStyle[];
  /** Selected levels; empty = all levels. */
  levels: TrickLevel[];
  /** Selected skate types; `both` tricks always match a concrete skate type selection. */
  skateTypes: SkateType[];
  /** Selected progress statuses; empty = all statuses. */
  statuses: ProgressStatus[];
  /** Show only tricks that have an attached 3D mocap file. */
  onlyWith3D: boolean;
  /** Show only tricks whose prerequisites are all landed/mastered. */
  onlyUnlocked: boolean;
}
