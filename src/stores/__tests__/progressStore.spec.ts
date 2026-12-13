import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { getTrickById, tricks } from '@/data'

import { configureProgressStorage, useProgressStore } from '../progressStore'
import { createLocalStorageAdapter } from '../persistence'

import type { TrickProgress } from '@/types'

const memory: Record<string, TrickProgress> = {}
const adapter = {
  load: () => ({ ...memory }),
  save: (records: Record<string, TrickProgress>) => {
    Object.keys(memory).forEach((key) => delete memory[key])
    Object.assign(memory, records)
  },
  clear: () => {
    Object.keys(memory).forEach((key) => delete memory[key])
  },
}

beforeEach(() => {
  setActivePinia(createPinia())
  configureProgressStorage(adapter)
  adapter.clear()
})

describe('useProgressStore', () => {
  it('automatically hydrates persisted records on store creation', () => {
    adapter.save({
      'salchow-jump': { trickId: 'salchow-jump', status: 'mastered', notes: 'Auto', updatedAt: '2026-01-01T00:00:00.000Z' },
    })
    const store = useProgressStore()
    expect(store.records['salchow-jump']?.status).toBe('mastered')
    expect(store.records['salchow-jump']?.notes).toBe('Auto')
  });

  it('hydrates records from the storage adapter', () => {
    adapter.save({
      'salchow-jump': { trickId: 'salchow-jump', status: 'landed', notes: 'x', updatedAt: '2026-01-01T00:00:00.000Z' },
    })
    const store = useProgressStore()
    store.hydrate()
    expect(store.records['salchow-jump']?.status).toBe('landed')
  });

  it('returns a neutral default progress for unknown tricks', () => {
    const store = useProgressStore()
    expect(store.getTrickProgress('salchow-jump')).toEqual({
      trickId: 'salchow-jump',
      status: 'not_started',
      notes: '',
      updatedAt: '',
    })
  });

  it('setStatus writes a record with updatedAt and persists it', () => {
    const store = useProgressStore()
    store.setStatus('salchow-jump', 'learning')
    const record = store.records['salchow-jump']
    expect(record?.status).toBe('learning')
    expect(record?.updatedAt).not.toBe('')
    expect(memory['salchow-jump']?.status).toBe('learning')
  });

  it('setNotes keeps the current status and updates notes', () => {
    const store = useProgressStore()
    store.setStatus('salchow-jump', 'learning')
    store.setNotes('salchow-jump', 'Pracovat na švihu kolena')
    const record = store.records['salchow-jump']
    expect(record?.notes).toBe('Pracovat na švihu kolena')
    expect(record?.status).toBe('learning')
  });

  it('unlock logic: no prerequisites is always unlocked', () => {
    const store = useProgressStore()
    expect(store.isTrickUnlocked('basic-stance-fall')).toBe(true)
  });

  it('unlock logic: all prerequisites must be landed or mastered', () => {
    const store = useProgressStore()
    // marching-gliding requires basic-stance-fall
    store.setStatus('basic-stance-fall', 'learning')
    expect(store.isTrickUnlocked('marching-gliding')).toBe(false)
    store.setStatus('basic-stance-fall', 'landed')
    expect(store.isTrickUnlocked('marching-gliding')).toBe(true)
  });

  it('unlock logic: unknown trick ids are never unlocked', () => {
    const store = useProgressStore()
    expect(store.isTrickUnlocked('nope')).toBe(false)
  });

  it('unlockedTrickIds covers all prerequisite-less tricks initially', () => {
    const store = useProgressStore()
    const unlocked = store.unlockedTrickIds
    for (const trick of tricks) {
      expect(unlocked.has(trick.id)).toBe(trick.prerequisites.length === 0)
    }
  });

  it('summaryStats counts statuses and completed percent', () => {
    const store = useProgressStore()
    expect(store.summaryStats).toEqual({
      total: 44,
      notStarted: 44,
      learning: 0,
      landed: 0,
      mastered: 0,
      completedPercent: 0,
    })
    store.setStatus('basic-stance-fall', 'mastered')
    store.setStatus('marching-gliding', 'landed')
    store.setStatus('forward-swizzles', 'learning')
    const stats = store.summaryStats
    expect(stats.mastered).toBe(1)
    expect(stats.landed).toBe(1)
    expect(stats.learning).toBe(1)
    expect(stats.notStarted).toBe(41)
    expect(stats.completedPercent).toBe(Math.round((2 / 44) * 100))
  });

  it('levelStats covers levels 0..3 with per-level completion', () => {
    const store = useProgressStore()
    // Level 0 has 7 tricks; complete one of them.
    store.setStatus('basic-stance-fall', 'landed')
    const stats = store.levelStats
    expect(stats.map((s) => s.level)).toEqual([0, 1, 2, 3])
    expect(stats.reduce((sum, s) => sum + s.total, 0)).toBe(44)
    const level0 = stats.find((s) => s.level === 0)
    expect(level0?.completed).toBe(1)
    expect(level0?.percent).toBe(Math.round((1 / 7) * 100))
  });

  it('replaceAll swaps the whole map and persists', () => {
    const store = useProgressStore()
    store.setStatus('basic-stance-fall', 'landed')
    store.replaceAll({
      'marching-gliding': { trickId: 'marching-gliding', status: 'mastered', notes: '', updatedAt: '2026-02-01T00:00:00.000Z' },
    })
    expect(store.records['basic-stance-fall']).toBeUndefined()
    expect(store.records['marching-gliding']?.status).toBe('mastered')
    expect(Object.keys(memory)).toEqual(['marching-gliding'])
  });

  it('mergeRecords keeps the newer updatedAt on collisions and adds new keys', () => {
    const store = useProgressStore()
    store.setStatus('salchow-jump', 'learning')
    store.mergeRecords({
      'salchow-jump': {
        trickId: 'salchow-jump',
        status: 'landed',
        notes: 'older backup',
        updatedAt: '2000-01-01T00:00:00.000Z',
      },
      'waltz-jump': {
        trickId: 'waltz-jump',
        status: 'mastered',
        notes: 'newer backup',
        updatedAt: '2099-01-01T00:00:00.000Z',
      },
    })
    expect(store.records['salchow-jump']?.status).toBe('learning')
    expect(store.records['waltz-jump']?.status).toBe('mastered')
  });

  it('mergeRecords treats empty updatedAt as oldest', () => {
    const store = useProgressStore()
    store.mergeRecords({
      'salchow-jump': { trickId: 'salchow-jump', status: 'landed', notes: '', updatedAt: '' },
    })
    store.setStatus('salchow-jump', 'mastered')
    store.mergeRecords({
      'salchow-jump': { trickId: 'salchow-jump', status: 'learning', notes: '', updatedAt: '' },
    })
    expect(store.records['salchow-jump']?.status).toBe('mastered')
  });

  it('mergeRecords compares ISO timestamps chronologically (+02:00 vs Z and fractional seconds)', () => {
    const store = useProgressStore()
    store.replaceAll({
      // 11:00:00Z is later than 12:00:00+02:00 (= 10:00:00Z)
      'salchow-jump': {
        trickId: 'salchow-jump',
        status: 'landed',
        notes: 'UTC 11:00',
        updatedAt: '2026-01-01T11:00:00.000Z',
      },
      // Without fractional seconds vs .500Z
      'waltz-jump': {
        trickId: 'waltz-jump',
        status: 'learning',
        notes: 'Exact second',
        updatedAt: '2026-01-01T10:00:00Z',
      },
    })

    const incomingSalchow: TrickProgress = {
      trickId: 'salchow-jump',
      status: 'learning',
      notes: 'Offset +02:00 (10:00Z)',
      updatedAt: '2026-01-01T12:00:00.000+02:00',
    }
    const incomingWaltz: TrickProgress = {
      trickId: 'waltz-jump',
      status: 'mastered',
      notes: 'Fractional newer',
      updatedAt: '2026-01-01T10:00:00.500Z',
    }
    const incomingDangerous = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"trickId":"x","status":"landed","notes":"","updatedAt":"2099-01-01T00:00:00.000Z"}}',
    ) as Record<string, TrickProgress>

    store.mergeRecords({
      'salchow-jump': incomingSalchow,
      'waltz-jump': incomingWaltz,
      ...incomingDangerous,
    })

    expect(store.records['salchow-jump']?.notes).toBe('UTC 11:00')
    expect(store.records['waltz-jump']?.status).toBe('mastered')
    expect(store.records['waltz-jump']?.notes).toBe('Fractional newer')
    expect(store.records['waltz-jump']).not.toBe(incomingWaltz)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.prototype.hasOwnProperty.call(store.records, 'constructor')).toBe(false)
  });

  it('mergeRecords treats invalid updatedAt as oldest (-Infinity)', () => {
    const store = useProgressStore()
    store.replaceAll({
      'salchow-jump': {
        trickId: 'salchow-jump',
        status: 'learning',
        notes: 'Valid',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    })
    store.mergeRecords({
      'salchow-jump': {
        trickId: 'salchow-jump',
        status: 'mastered',
        notes: 'Invalid timestamp',
        updatedAt: 'not-a-date',
      },
    })
    expect(store.records['salchow-jump']?.status).toBe('learning')
  });

  it('resetProgress wipes everything', () => {
    const store = useProgressStore()
    store.setStatus('salchow-jump', 'landed')
    store.resetProgress()
    expect(store.records).toEqual({})
    expect(memory).toEqual({})
  });

  it('every known trick resolves through getTrickById for unlock checks', () => {
    for (const trick of tricks) {
      for (const prerequisiteId of trick.prerequisites) {
        expect(getTrickById(prerequisiteId)).toBeDefined()
      }
    }
  });
})

describe('configureProgressStorage', () => {
  it('uses the default localStorage adapter when not reconfigured', () => {
    setActivePinia(createPinia())
    configureProgressStorage(createLocalStorageAdapter())
    const store = useProgressStore()
    store.setStatus('t-stop', 'learning')
    expect(window.localStorage.getItem('figure-skating:progress:v1')).toContain('t-stop')
    window.localStorage.clear()
  });
})
