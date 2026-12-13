import { defineStore } from 'pinia';

import type { FilterState, SkateType, Trick } from '@/types';

import { tricks } from '@/data';

import { useProgressStore } from './progressStore';

/** Normalizes text for diacritics- and case-insensitive search. */
export function normalizeForSearch(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function createDefaultFilters(): FilterState {
  return {
    searchQuery: '',
    styles: [],
    levels: [],
    skateTypes: [],
    statuses: [],
    onlyWith3D: false,
    onlyUnlocked: false,
  };
}

function matchesFilters(trick: Trick, filters: FilterState): boolean {
  const query = normalizeForSearch(filters.searchQuery);
  if (query !== '') {
    const haystack = normalizeForSearch(
      [trick.name, trick.englishName ?? '', trick.summary].join(' '),
    );
    if (!haystack.includes(query)) return false;
  }
  if (filters.styles.length > 0 && !filters.styles.includes(trick.style)) return false;
  if (filters.levels.length > 0 && !filters.levels.includes(trick.level)) return false;
  if (filters.skateTypes.length > 0) {
    // A `both` trick is usable on every selected skate type.
    const matches = filters.skateTypes.some((selected: SkateType) =>
      selected === 'both'
        ? trick.skateType === 'both'
        : trick.skateType === selected || trick.skateType === 'both',
    );
    if (!matches) return false;
  }
  return true;
}

/**
 * Filter store: text search (diacritics-insensitive), styles, levels,
 * skate types, progress statuses and the 3D/unlocked toggles.
 */
export const useFilterStore = defineStore('filters', {
  state: () => ({
    filters: createDefaultFilters(),
  }),

  getters: {
    /** Tricks matching all active filters, in curriculum order. */
    filteredTricks(state): Trick[] {
      const filters = state.filters;
      const progressStore = useProgressStore();

      return tricks.filter((trick) => {
        if (!matchesFilters(trick, filters)) return false;
        if (filters.statuses.length > 0) {
          const status = progressStore.getTrickProgress(trick.id).status;
          if (!filters.statuses.includes(status)) return false;
        }
        if (filters.onlyWith3D && trick.mocapFile === undefined) return false;
        if (filters.onlyUnlocked && !progressStore.isTrickUnlocked(trick.id)) return false;
        return true;
      });
    },

    /** Number of active (non-default) filter dimensions. */
    activeFilterCount(state): number {
      const filters = state.filters;
      let count = 0;
      if (filters.searchQuery.trim() !== '') count += 1;
      if (filters.styles.length > 0) count += 1;
      if (filters.levels.length > 0) count += 1;
      if (filters.skateTypes.length > 0) count += 1;
      if (filters.statuses.length > 0) count += 1;
      if (filters.onlyWith3D) count += 1;
      if (filters.onlyUnlocked) count += 1;
      return count;
    },
  },

  actions: {
    /** Merges a partial filter update into the current state. */
    setFilters(next: Partial<FilterState>): void {
      this.filters = { ...this.filters, ...next };
    },

    /** Restores the default (empty) filter state. */
    resetFilters(): void {
      this.filters = createDefaultFilters();
    },
  },
});
