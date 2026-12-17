<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import { CurriculumFilters, CurriculumList, ProgressSummaryBar } from '@/components/curriculum'
import { useFilterStore, useProgressStore } from '@/stores'

/**
 * Home: overall progress, filters and the curriculum list, wired to the
 * Pinia stores. Selecting a trick navigates to its detail route.
 */
const router = useRouter()
const progressStore = useProgressStore()
const filterStore = useFilterStore()

const filteredTricks = computed(() => filterStore.filteredTricks)
const unlockedIds = computed(() => progressStore.unlockedTrickIds)

function onUpdateFilters(value: Parameters<typeof filterStore.setFilters>[0]): void {
  filterStore.setFilters(value)
}

function onSelectTrick(trickId: string): void {
  void router.push({ name: 'trick-detail', params: { id: trickId } })
}
</script>

<template>
  <div class="flex flex-col gap-7">
    <ProgressSummaryBar
      :total-tricks="progressStore.summaryStats.total"
      :mastered-count="progressStore.summaryStats.mastered"
      :landed-count="progressStore.summaryStats.landed"
      :learning-count="progressStore.summaryStats.learning"
      :overall-percent="progressStore.summaryStats.completedPercent"
      :level-breakdown="progressStore.levelStats"
    />

    <CurriculumFilters
      :model-value="filterStore.filters"
      :total-count="progressStore.summaryStats.total"
      :filtered-count="filteredTricks.length"
      @update:model-value="onUpdateFilters"
      @reset="filterStore.resetFilters()"
    />

    <CurriculumList
      :tricks="filteredTricks"
      :progress-map="progressStore.records"
      :unlocked-ids="unlockedIds"
      @select-trick="onSelectTrick"
    />
  </div>
</template>
