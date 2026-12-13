import type { TrickProgress } from '@/types';

/** Versioned `localStorage` key holding the user's progress records. */
export const PROGRESS_STORAGE_KEY = 'figure-skating:progress:v1';

/**
 * Storage abstraction for progress records. The default implementation uses
 * `localStorage`; a future IndexedDB backend can implement the same interface
 * without touching the stores.
 */
export interface StorageAdapter {
  load(): Record<string, TrickProgress>;
  save(records: Record<string, TrickProgress>): void;
  clear(): void;
}

const VALID_STATUSES = new Set(['not_started', 'learning', 'landed', 'mastered']);

/** Keys that must never be written back into an object (prototype pollution). */
export const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRecord(value: unknown): TrickProgress | null {
  if (!isRecordLike(value)) return null;
  const { trickId, status, notes, updatedAt } = value as Record<string, unknown>;
  if (typeof trickId !== 'string') return null;
  if (typeof status !== 'string' || !VALID_STATUSES.has(status)) return null;
  if (typeof notes !== 'string') return null;
  if (typeof updatedAt !== 'string') return null;
  return {
    trickId,
    status: status as TrickProgress['status'],
    notes,
    updatedAt,
  };
}

/**
 * Creates a `StorageAdapter` on top of `window.localStorage` with an
 * in-memory fallback:
 * – broken/missing JSON or invalid records resolve to `{}` (never throws),
 * – write failures (`QuotaExceededError`, private mode, storage disabled)
 *   fall back to an in-memory map so the app keeps working without losing
 *   data for the session.
 */
export function createLocalStorageAdapter(storageKey: string = PROGRESS_STORAGE_KEY): StorageAdapter {
  let memoryFallback: Record<string, TrickProgress> | null = null;

  return {
    load(): Record<string, TrickProgress> {
      if (memoryFallback !== null) {
        return { ...memoryFallback };
      }
      let raw: string | null = null;
      try {
        raw = window.localStorage.getItem(storageKey);
      } catch {
        return {};
      }
      if (!raw) return {};
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!isRecordLike(parsed)) return {};
        const records: Record<string, TrickProgress> = {};
        for (const [key, value] of Object.entries(parsed)) {
          if (DANGEROUS_KEYS.has(key)) continue;
          const record = parseRecord(value);
          if (record) records[key] = record;
        }
        return records;
      } catch {
        // Corrupted JSON: start clean instead of crashing.
        return {};
      }
    },

    save(records: Record<string, TrickProgress>): void {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(records));
        memoryFallback = null;
      } catch {
        // Quota or security error: keep the data in memory for this session.
        memoryFallback = { ...records };
      }
    },

    clear(): void {
      memoryFallback = null;
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Nothing to do — the in-memory fallback is already cleared.
      }
    },
  };
}
