/** Learning status of one trick in the user's progress. */
export type ProgressStatus = 'not_started' | 'learning' | 'landed' | 'mastered';

/** User's progress for a single trick, persisted locally under a versioned key. */
export interface TrickProgress {
  /** Trick `id` this record belongs to. */
  trickId: string;
  /** Learning status. */
  status: ProgressStatus;
  /** Free-form training notes (Czech). */
  notes: string;
  /** ISO 8601 timestamp of the last change; used for merge conflict resolution. */
  updatedAt: string;
}

/** Portable JSON backup schema (version 1) used for manual export/import. */
export interface ProgressBackupV1 {
  /** Backup schema version; only `1` is currently valid. */
  schemaVersion: 1;
  /** ISO 8601 timestamp of the export. */
  exportedAt: string;
  /** Application identifier; must be `'figure-skating-trainer'`. */
  app: 'figure-skating-trainer';
  /** Progress records keyed by trick `id`. */
  records: Record<string, TrickProgress>;
}
