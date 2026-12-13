import { defineStore } from 'pinia';

import type { ProgressStatus, TrickLevel, TrickProgress } from '@/types';

import { getTrickById, tricks } from '@/data';

import { createLocalStorageAdapter, DANGEROUS_KEYS, type StorageAdapter } from './persistence';

function parseTimestamp(value: string | undefined): number {
  if (!value) return -Infinity;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? -Infinity : ms;
}

/**
 * Storage adapter used by the progress store. Defaults to `localStorage`;
 * tests (or an IndexedDB backend) can swap it via `configureProgressStorage`.
 */
let storageAdapter: StorageAdapter = createLocalStorageAdapter();

/** Replaces the storage adapter before the store is first used. */
export function configureProgressStorage(adapter: StorageAdapter): void {
  storageAdapter = adapter;
}

/** Current storage adapter (used by tests to inspect the last saved state). */
export function getProgressStorageAdapter(): StorageAdapter {
  return storageAdapter;
}

/**
 * Progress store: user's learning status and notes for every trick,
 * persisted locally through a `StorageAdapter`.
 */
export const useProgressStore = defineStore('progress', {
  state: () => ({
    records: storageAdapter.load() as Record<string, TrickProgress>,
  }),

  getters: {
    /**
     * Progress of a single trick; returns a neutral default record when the
     * user has not touched the trick yet.
     */
    getTrickProgress(state): (trickId: string) => TrickProgress {
      return (trickId: string) => {
        const record = state.records[trickId];
        if (record) return record;
        return {
          trickId,
          status: 'not_started' as const,
          notes: '',
          updatedAt: '',
        };
      };
    },

    /** A trick is unlocked when every prerequisite is landed or mastered. */
    isTrickUnlocked(state): (trickId: string) => boolean {
      return (trickId: string) => {
        const trick = getTrickById(trickId);
        if (!trick) return false;
        if (trick.prerequisites.length === 0) return true;
        return trick.prerequisites.every((prerequisiteId) => {
          const prerequisiteRecord = state.records[prerequisiteId];
          if (!prerequisiteRecord) return false;
          return prerequisiteRecord.status === 'landed' || prerequisiteRecord.status === 'mastered';
        });
      };
    },

    /** Ids of all currently unlocked tricks. */
    unlockedTrickIds(): Set<string> {
      const unlocked = new Set<string>();
      for (const trick of tricks) {
        if (this.isTrickUnlocked(trick.id)) unlocked.add(trick.id);
      }
      return unlocked;
    },

    /** Global counters across the whole curriculum. */
    summaryStats(state): {
      total: number;
      notStarted: number;
      learning: number;
      landed: number;
      mastered: number;
      completedPercent: number;
    } {
      const total = tricks.length;
      let learning = 0;
      let landed = 0;
      let mastered = 0;
      for (const trick of tricks) {
        const record = state.records[trick.id];
        if (!record) continue;
        if (record.status === 'learning') learning += 1;
        if (record.status === 'landed') landed += 1;
        if (record.status === 'mastered') mastered += 1;
      }
      const notStarted = total - learning - landed - mastered;
      const completedPercent = total === 0 ? 0 : Math.round(((landed + mastered) / total) * 100);
      return { total, notStarted, learning, landed, mastered, completedPercent };
    },

    /** Completed/total breakdown per curriculum level 0..3. */
    levelStats(state): Array<{ level: TrickLevel; total: number; completed: number; percent: number }> {
      const buckets = new Map<TrickLevel, { total: number; completed: number }>();
      for (const trick of tricks) {
        const bucket = buckets.get(trick.level) ?? { total: 0, completed: 0 };
        bucket.total += 1;
        const record = state.records[trick.id];
        if (record && (record.status === 'landed' || record.status === 'mastered')) {
          bucket.completed += 1;
        }
        buckets.set(trick.level, bucket);
      }
      return ([0, 1, 2, 3] as const).map((level) => {
        const bucket = buckets.get(level) ?? { total: 0, completed: 0 };
        const percent = bucket.total === 0 ? 0 : Math.round((bucket.completed / bucket.total) * 100);
        return { level, ...bucket, percent };
      });
    },
  },

  actions: {
    /** Loads persisted records from the storage adapter (call once at app start). */
    hydrate(): void {
      this.records = storageAdapter.load();
    },

    /** Sets the learning status of a trick and persists the change. */
    setStatus(trickId: string, status: ProgressStatus): void {
      const current = this.records[trickId];
      this.records[trickId] = {
        trickId,
        status,
        notes: current?.notes ?? '',
        updatedAt: new Date().toISOString(),
      };
      this.persist();
    },

    /** Sets the training notes of a trick and persists the change. */
    setNotes(trickId: string, notes: string): void {
      const current = this.records[trickId];
      this.records[trickId] = {
        trickId,
        status: current?.status ?? 'not_started',
        notes,
        updatedAt: new Date().toISOString(),
      };
      this.persist();
    },

    /** Replaces the whole record map (e.g. JSON backup import in replace mode). */
    replaceAll(records: Record<string, TrickProgress>): void {
      this.records = { ...records };
      this.persist();
    },

    /** Merges records keeping the entry with the newer `updatedAt` on collision. */
    mergeRecords(records: Record<string, TrickProgress>): void {
      for (const [key, incoming] of Object.entries(records)) {
        if (DANGEROUS_KEYS.has(key)) continue;
        const existing = this.records[key];
        if (!existing) {
          this.records[key] = { ...incoming };
          continue;
        }
        if (parseTimestamp(incoming.updatedAt) > parseTimestamp(existing.updatedAt)) {
          this.records[key] = { ...incoming };
        }
      }
      this.persist();
    },

    /** Wipes all progress (with a confirmation in the UI). */
    resetProgress(): void {
      this.records = {};
      this.persist();
    },

    /** Internal: writes the current records through the storage adapter. */
    persist(): void {
      storageAdapter.save({ ...this.records });
    },
  },
});
