import type { ProgressBackupV1, ProgressStatus, TrickProgress } from '@/types';

/** Application identifier required in every valid backup. */
export const BACKUP_APP_ID = 'figure-skating-trainer' as const;

const VALID_STATUSES: readonly ProgressStatus[] = ['not_started', 'learning', 'landed', 'mastered'];
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Backup file name for a given date, e.g. `figure-skating-progress-2026-01-31.json`. */
export function createBackupFileName(date: Date = new Date()): string {
  const isoDate = date.toISOString().slice(0, 10);
  return `figure-skating-progress-${isoDate}.json`;
}

/** Creates a valid `ProgressBackupV1` payload from the current records. */
export function createBackupPayload(records: Record<string, TrickProgress>): ProgressBackupV1 {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: BACKUP_APP_ID,
    records: { ...records },
  };
}

/** Serializes a backup to a pretty-printed JSON string. */
export function serializeBackup(records: Record<string, TrickProgress>): string {
  return JSON.stringify(createBackupPayload(records), null, 2);
}

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseProgressRecord(value: unknown, key: string): TrickProgress {
  if (!isRecordLike(value)) {
    throw new Error(`Záznam „${key}“ není platný objekt progresu.`);
  }
  const { trickId, status, notes, updatedAt } = value;
  if (typeof trickId !== 'string' || trickId.length === 0) {
    throw new Error(`Záznam „${key}“ nemá platné pole „trickId“.`);
  }
  if (typeof status !== 'string' || !VALID_STATUSES.includes(status as ProgressStatus)) {
    throw new Error(`Záznam „${key}“ má neznámý stav „${String(status)}“.`);
  }
  if (typeof notes !== 'string') {
    throw new Error(`Záznam „${key}“ nemá poznámky jako text.`);
  }
  if (typeof updatedAt !== 'string') {
    throw new Error(`Záznam „${key}“ nemá platné pole „updatedAt“.`);
  }
  return {
    trickId,
    status: status as ProgressStatus,
    notes,
    updatedAt,
  };
}

/**
 * Strictly validates an imported backup JSON string. Throws a readable Czech
 * `Error` for invalid JSON, unknown schema version, foreign application id,
 * a non-object `records` map or corrupted `TrickProgress` entries. Dangerous
 * keys (`__proto__`, `constructor`, `prototype`) are rejected to prevent
 * prototype pollution.
 */
export function parseBackupJson(rawText: string): ProgressBackupV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Soubor zálohy není platný JSON.');
  }

  if (!isRecordLike(parsed)) {
    throw new Error('Záloha musí být JSON objekt.');
  }
  if (parsed['schemaVersion'] !== 1) {
    throw new Error(`Nepodporovaná verze zálohy: ${String(parsed['schemaVersion'])} (očekáváno 1).`);
  }
  if (parsed['app'] !== BACKUP_APP_ID) {
    throw new Error('Soubor není záloha aplikace Kraso & Freestyle.');
  }
  if (typeof parsed['exportedAt'] !== 'string') {
    throw new Error('Záloha nemá platné pole „exportedAt“.');
  }

  const rawRecords = parsed['records'];
  if (!isRecordLike(rawRecords)) {
    throw new Error('Pole „records“ zálohy musí být objekt se záznamy progresu.');
  }

  const records: Record<string, TrickProgress> = {};
  for (const [key, value] of Object.entries(rawRecords)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Záznam s nebezpečným klíčem „${key}“ byl odmítnut.`);
    }
    records[key] = parseProgressRecord(value, key);
  }

  return {
    schemaVersion: 1,
    exportedAt: parsed['exportedAt'],
    app: BACKUP_APP_ID,
    records,
  };
}

/**
 * Triggers a browser download of the backup JSON and revokes the object URL.
 * Returns the object URL (already revoked) so tests can inspect the name.
 */
export function downloadBackup(records: Record<string, TrickProgress>): string {
  const blob = new Blob([serializeBackup(records)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = createBackupFileName();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return url;
}

/** Reads a `File` as text (wrapper for testability). */
export function readBackupFile(file: File): Promise<string> {
  return file.text();
}
