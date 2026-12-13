import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createLocalStorageAdapter, PROGRESS_STORAGE_KEY } from '../persistence'

import type { TrickProgress } from '@/types'

const KEY = PROGRESS_STORAGE_KEY

const record: TrickProgress = {
  trickId: 'salchow-jump',
  status: 'learning',
  notes: 'Poznámka',
  updatedAt: '2026-01-01T10:00:00.000Z',
}

function seedStorage(value: unknown): void {
  if (value === undefined) {
    window.localStorage.removeItem(KEY)
  } else {
    window.localStorage.setItem(KEY, typeof value === 'string' ? value : JSON.stringify(value))
  }
}

beforeEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('createLocalStorageAdapter', () => {
  it('round-trips records under the versioned key', () => {
    const adapter = createLocalStorageAdapter()
    adapter.save({ 'salchow-jump': record })
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '')).toEqual({ 'salchow-jump': record })
    expect(adapter.load()).toEqual({ 'salchow-jump': record })
  });

  it('returns {} for empty or missing storage', () => {
    const adapter = createLocalStorageAdapter()
    expect(adapter.load()).toEqual({})
  });

  it('returns {} and does not throw on corrupted JSON', () => {
    seedStorage('{not-valid-json')
    const adapter = createLocalStorageAdapter()
    expect(adapter.load()).toEqual({})
  });

  it('filters out invalid records from valid JSON', () => {
    seedStorage({
      good: record,
      badStatus: { trickId: 'x', status: 'superman', notes: '', updatedAt: '' },
      missingNotes: { trickId: 'y', status: 'learning' },
      notAnObject: 42,
    })
    const adapter = createLocalStorageAdapter()
    expect(adapter.load()).toEqual({ good: record })
  });

  it('rejects dangerous keys (prototype pollution)', () => {
    seedStorage(
      '{"__proto__":{"injected":true},"constructor":{"trickId":"x","status":"learning","notes":"","updatedAt":""},"salchow-jump":{"trickId":"s","status":"landed","notes":"","updatedAt":"2026-01-01T10:00:00.000Z"}}',
    )
    const adapter = createLocalStorageAdapter()
    const loaded = adapter.load()
    expect(Object.keys(loaded)).toEqual(['salchow-jump'])
    expect(({} as Record<string, unknown>).injected).toBeUndefined()
  });

  it('falls back to in-memory map when localStorage is unavailable', () => {
    const setItemSpy = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError')
    })
    try {
      const adapter = createLocalStorageAdapter()
      adapter.save({ 'salchow-jump': record })
      expect(adapter.load()).toEqual({ 'salchow-jump': record })

      // Writes still fail (adapter keeps using the memory map), no crash.
      expect(setItemSpy).toHaveBeenCalled()
    } finally {
      setItemSpy.mockRestore()
    }
  });

  it('falls back to in-memory map on partial quota exceeded (getItem succeeds, setItem throws)', () => {
    const olderRecord: TrickProgress = {
      trickId: 'waltz-jump',
      status: 'learning',
      notes: 'Starší záznam',
      updatedAt: '2026-01-01T09:00:00.000Z',
    }
    seedStorage({ 'waltz-jump': olderRecord })

    const getItemSpy = vi.spyOn(window.localStorage, 'getItem')
    const setItemSpy = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError')
    })

    try {
      const adapter = createLocalStorageAdapter()
      expect(adapter.load()).toEqual({ 'waltz-jump': olderRecord })
      expect(getItemSpy).toHaveBeenCalledTimes(1)
      expect(setItemSpy).not.toHaveBeenCalled()

      adapter.save({ 'salchow-jump': record })
      expect(adapter.load()).toEqual({ 'salchow-jump': record })

      // Once writing succeeds again, memoryFallback is cleared and localStorage is used.
      setItemSpy.mockRestore()
      const recoveredRecord: TrickProgress = { ...record, notes: 'Uloženo po uvolnění místa' }
      adapter.save({ 'salchow-jump': recoveredRecord })
      expect(JSON.parse(window.localStorage.getItem(KEY) ?? '')).toEqual({ 'salchow-jump': recoveredRecord })
      expect(adapter.load()).toEqual({ 'salchow-jump': recoveredRecord })
    } finally {
      getItemSpy.mockRestore()
      setItemSpy.mockRestore()
    }
  });

  it('clear() removes the stored data', () => {
    const adapter = createLocalStorageAdapter()
    adapter.save({ 'salchow-jump': record })
    adapter.clear()
    expect(window.localStorage.getItem(KEY)).toBeNull()
    expect(adapter.load()).toEqual({})
  });
})
