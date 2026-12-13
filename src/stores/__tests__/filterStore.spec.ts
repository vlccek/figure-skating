import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { tricks } from '@/data'

import { configureProgressStorage, useProgressStore } from '../progressStore'
import { normalizeForSearch, useFilterStore } from '../filterStore'

const noopAdapter = {
  load: () => ({}),
  save: () => undefined,
  clear: () => undefined,
}

beforeEach(() => {
  setActivePinia(createPinia())
  configureProgressStorage(noopAdapter)
})

describe('normalizeForSearch', () => {
  it('is case- and diacritics-insensitive', () => {
    expect(normalizeForSearch('Pirueta')).toBe('pirueta')
    expect(normalizeForSearch('  KŮŇ   PíLe  ')).toBe('kun pile')
    expect(normalizeForSearch('Salchow')).toBe(normalizeForSearch('salchow'))
  });
})

describe('useFilterStore – filteredTricks', () => {
  it('returns all tricks when no filter is set', () => {
    const store = useFilterStore()
    expect(store.filteredTricks).toHaveLength(44)
    expect(store.activeFilterCount).toBe(0)
  });

  it('searchQuery matches name, englishName and summary without diacritics', () => {
    const store = useFilterStore()
    store.setFilters({ searchQuery: 'salchow' })
    expect(store.filteredTricks.map((t) => t.id)).toEqual(['salchow-jump'])

    store.resetFilters()
    store.setFilters({ searchQuery: 'krok' })
    const names = store.filteredTricks.map((t) => t.name).join(' ')
    expect(names.length).toBeGreaterThan(0)

    store.resetFilters()
    store.setFilters({ searchQuery: 'jump' })
    expect(store.filteredTricks.every((t) =>
      (t.englishName ?? '').toLowerCase().includes('jump') ||
      normalizeForSearch(t.name + t.summary).includes('jump'),
    )).toBe(true)
  });

  it('styles filter restricts to the selected styles', () => {
    const store = useFilterStore()
    store.setFilters({ styles: ['freestyle'] })
    expect(store.filteredTricks).toHaveLength(18)
    expect(store.filteredTricks.every((t) => t.style === 'freestyle')).toBe(true)
  });

  it('levels filter restricts to selected levels', () => {
    const store = useFilterStore()
    store.setFilters({ levels: [0] })
    expect(store.filteredTricks).toHaveLength(7)
    expect(store.filteredTricks.every((t) => t.level === 0)).toBe(true)

    store.setFilters({ levels: [0, 1] })
    expect(store.filteredTricks).toHaveLength(17)
  });

  it('skateTypes: selecting hockey shows hockey AND both tricks, not figure-only', () => {
    const store = useFilterStore()
    store.setFilters({ skateTypes: ['hockey'] })
    const all = store.filteredTricks
    expect(all.every((t) => t.skateType === 'hockey' || t.skateType === 'both')).toBe(true)
    expect(all.some((t) => t.skateType === 'hockey')).toBe(true)

    store.resetFilters()
    store.setFilters({ skateTypes: ['figure'] })
    expect(store.filteredTricks.every((t) => t.skateType === 'figure' || t.skateType === 'both')).toBe(true)

    store.resetFilters()
    store.setFilters({ skateTypes: ['both'] })
    expect(store.filteredTricks.every((t) => t.skateType === 'both')).toBe(true)
  });

  it('statuses filter uses the progress store', () => {
    const progressStore = useProgressStore()
    const filterStore = useFilterStore()
    progressStore.setStatus('salchow-jump', 'learning')
    filterStore.setFilters({ statuses: ['learning'] })
    expect(filterStore.filteredTricks.map((t) => t.id)).toEqual(['salchow-jump'])

    filterStore.setFilters({ statuses: ['landed'] })
    expect(filterStore.filteredTricks).toHaveLength(0)
  });

  it('onlyWith3D shows only tricks with a mocap file', () => {
    const store = useFilterStore()
    store.setFilters({ onlyWith3D: true })
    const ids = store.filteredTricks.map((t) => t.id)
    expect(ids).toHaveLength(21)
    expect(ids).toContain('salchow-jump')
    expect(ids).toContain('bracket-turn')
    expect(ids).toContain('one-foot-glide')
    expect(ids.every((id) => Boolean(tricks.find((t) => t.id === id)?.mocapFile))).toBe(true)
  });

  it('onlyUnlocked respects prerequisite completion', () => {
    const progressStore = useProgressStore()
    const filterStore = useFilterStore()

    filterStore.setFilters({ onlyUnlocked: true })
    const initialUnlocked = filterStore.filteredTricks.map((t) => t.id)
    expect(initialUnlocked).toContain('basic-stance-fall')
    expect(initialUnlocked).not.toContain('marching-gliding')

    progressStore.setStatus('basic-stance-fall', 'landed')
    expect(filterStore.filteredTricks.map((t) => t.id)).toContain('marching-gliding')
  });

  it('combines multiple filters (AND semantics)', () => {
    const store = useFilterStore()
    store.setFilters({ levels: [2], styles: ['figure'] })
    expect(store.filteredTricks.every((t) => t.level === 2 && t.style === 'figure')).toBe(true)
    expect(store.filteredTricks.map((t) => t.id)).toEqual(['three-turn', 'one-foot-spin', 'waltz-jump', 'salchow-jump', 'toe-loop-jump'])
    expect(store.activeFilterCount).toBe(2)
  });

  it('setFilters merges partial updates without losing others', () => {
    const store = useFilterStore()
    store.setFilters({ styles: ['basics'] })
    store.setFilters({ levels: [1] })
    expect(store.filters.styles).toEqual(['basics'])
    expect(store.filters.levels).toEqual([1])
  });

  it('resetFilters restores defaults', () => {
    const store = useFilterStore()
    store.setFilters({ searchQuery: 'x', onlyWith3D: true, levels: [3] })
    store.resetFilters()
    expect(store.filters).toEqual({
      searchQuery: '',
      styles: [],
      levels: [],
      skateTypes: [],
      statuses: [],
      onlyWith3D: false,
      onlyUnlocked: false,
    })
    expect(store.activeFilterCount).toBe(0)
    expect(store.filteredTricks).toHaveLength(44)
  });
})
