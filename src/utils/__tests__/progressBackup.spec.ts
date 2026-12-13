import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  createBackupFileName,
  createBackupPayload,
  downloadBackup,
  parseBackupJson,
  serializeBackup,
} from '../progressBackup'

import type { TrickProgress } from '@/types'

const records: Record<string, TrickProgress> = {
  'salchow-jump': {
    trickId: 'salchow-jump',
    status: 'learning',
    notes: 'Trénovat švih kolene',
    updatedAt: '2026-05-01T10:00:00.000Z',
  },
  'waltz-jump': {
    trickId: 'waltz-jump',
    status: 'landed',
    notes: '',
    updatedAt: '2026-04-01T10:00:00.000Z',
  },
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createBackupPayload / serializeBackup', () => {
  it('creates a valid ProgressBackupV1 payload', () => {
    const payload = createBackupPayload(records)
    expect(payload.schemaVersion).toBe(1);
    expect(payload.app).toBe('figure-skating-trainer');
    expect(Number.isNaN(Date.parse(payload.exportedAt))).toBe(false);
    expect(payload.records).toEqual(records);
    // The payload holds a copy, not the same reference.
    expect(payload.records).not.toBe(records);
  });

  it('serializes to JSON that round-trips through parseBackupJson', () => {
    const text = serializeBackup(records);
    const parsed = parseBackupJson(text);
    expect(parsed.records).toEqual(records);
    expect(parsed.schemaVersion).toBe(1);
  });
});

describe('parseBackupJson', () => {
  it('accepts a valid backup', () => {
    const backup = parseBackupJson(JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-05-01T10:00:00.000Z',
      app: 'figure-skating-trainer',
      records,
    }));
    expect(backup.records['salchow-jump']?.status).toBe('learning');
  });

  it('rejects invalid JSON with a Czech message', () => {
    expect(() => parseBackupJson('{ broken')).toThrow('není platný JSON');
  });

  it('rejects non-object payloads', () => {
    expect(() => parseBackupJson('42')).toThrow('JSON objekt');
    expect(() => parseBackupJson('null')).toThrow('JSON objekt');
    expect(() => parseBackupJson('[1,2]')).toThrow('JSON objekt');
  });

  it('rejects unknown schema versions', () => {
    expect(() => parseBackupJson(JSON.stringify({
      schemaVersion: 2, exportedAt: 'x', app: 'figure-skating-trainer', records: {},
    }))).toThrow('Nepodporovaná verze zálohy: 2');
    expect(() => parseBackupJson(JSON.stringify({
      exportedAt: 'x', app: 'figure-skating-trainer', records: {},
    }))).toThrow('Nepodporovaná verze zálohy');
  });

  it('rejects foreign applications and missing exportedAt', () => {
    expect(() => parseBackupJson(JSON.stringify({
      schemaVersion: 1, exportedAt: 'x', app: 'other-app', records: {},
    }))).toThrow('není záloha aplikace');
    expect(() => parseBackupJson(JSON.stringify({
      schemaVersion: 1, app: 'figure-skating-trainer', records: {},
    }))).toThrow('exportedAt');
  });

  it('rejects records that are not plain objects', () => {
    expect(() => parseBackupJson(JSON.stringify({
      schemaVersion: 1, exportedAt: 'x', app: 'figure-skating-trainer', records: [],
    }))).toThrow('musí být objekt');
    expect(() => parseBackupJson(JSON.stringify({
      schemaVersion: 1, exportedAt: 'x', app: 'figure-skating-trainer',
    }))).toThrow('musí být objekt');
  });

  it('rejects corrupted TrickProgress entries', () => {
    const base = { schemaVersion: 1, exportedAt: 'x', app: 'figure-skating-trainer' };
    expect(() => parseBackupJson(JSON.stringify({ ...base, records: { a: { trickId: 'a', status: 'flying', notes: '', updatedAt: '' } } }))).toThrow('neznámý stav');
    expect(() => parseBackupJson(JSON.stringify({ ...base, records: { a: { status: 'learning', notes: '', updatedAt: '' } } }))).toThrow('trickId');
    expect(() => parseBackupJson(JSON.stringify({ ...base, records: { a: { trickId: 'a', status: 'learning', notes: 5, updatedAt: '' } } }))).toThrow('poznámky');
    expect(() => parseBackupJson(JSON.stringify({ ...base, records: { a: { trickId: 'a', status: 'learning', notes: '' } } }))).toThrow('updatedAt');
    expect(() => parseBackupJson(JSON.stringify({ ...base, records: { a: 7 } }))).toThrow('není platný objekt');
  });

  it('rejects dangerous keys (prototype pollution)', () => {
    const raw = '{"schemaVersion":1,"exportedAt":"x","app":"figure-skating-trainer","records":{"__proto__":{"trickId":"x","status":"learning","notes":"","updatedAt":""}}}';
    expect(() => parseBackupJson(raw)).toThrow('nebezpečným klíčem');
    expect(({} as Record<string, unknown>).trickId).toBeUndefined();
  });

  it('accepts an empty records map', () => {
    const backup = parseBackupJson(JSON.stringify({
      schemaVersion: 1, exportedAt: 'x', app: 'figure-skating-trainer', records: {},
    }));
    expect(backup.records).toEqual({});
  });
});

describe('downloadBackup', () => {
  it('creates a download link and revokes the object URL', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    downloadBackup(records);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const anchor = clickSpy.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download).toMatch(/^figure-skating-progress-\d{4}-\d{2}-\d{2}\.json$/);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    // The anchor is removed from the DOM after the click.
    expect(document.querySelectorAll('a[download]').length).toBe(0);
  });
});

describe('createBackupFileName', () => {
  it('uses the ISO date', () => {
    expect(createBackupFileName(new Date('2026-01-31T12:00:00.000Z'))).toBe('figure-skating-progress-2026-01-31.json');
  });
});
