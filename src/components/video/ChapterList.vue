<script setup lang="ts">
import { computed } from 'vue'

import type { VideoSegment, VideoSegmentType } from '@/types'

/**
 * Chapter list: switches between segments of the active trick. Selecting a
 * chapter always seeks directly to its `startSec` — no unrelated intro.
 */
const props = defineProps<{
  segments: VideoSegment[]
  activeSegmentId: string
}>()

const emit = defineEmits<{
  'select': [segment: VideoSegment]
}>()

const TYPE_LABELS: Record<VideoSegmentType, string> = {
  explanation: 'Vysvětlení',
  demo: 'Ukázka',
  slowmo: 'Zpomaleně',
  mistakes: 'Chyby',
}

const TYPE_STYLES: Record<VideoSegmentType, string> = {
  explanation: 'bg-sky-100 text-sky-800 ring-sky-200/80',
  demo: 'bg-emerald-100 text-emerald-800 ring-emerald-200/80',
  slowmo: 'bg-violet-100 text-violet-800 ring-violet-200/80',
  mistakes: 'bg-amber-100 text-amber-800 ring-amber-200/80',
}

function formatRange(segment: VideoSegment): string {
  return `${Math.floor(segment.startSec)} – ${Math.floor(segment.endSec)} s`
}

const items = computed(() =>
  props.segments.map((segment) => ({
    segment,
    typeLabel: TYPE_LABELS[segment.type],
    typeStyle: TYPE_STYLES[segment.type],
    range: formatRange(segment),
    rateLabel: segment.defaultPlaybackRate && segment.defaultPlaybackRate !== 1
      ? ` (${segment.defaultPlaybackRate}×)`
      : '',
  })),
)
</script>

<template>
  <ul class="flex flex-col gap-2" aria-label="Kapitoly videa">
    <li v-for="item in items" :key="item.segment.id">
      <button
        type="button"
        class="flex w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left shadow-sm transition"
        :class="item.segment.id === activeSegmentId
          ? 'border-sky-400 bg-sky-50/90 ring-1 ring-sky-200'
          : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/80'"
        :aria-pressed="item.segment.id === activeSegmentId"
        @click="emit('select', item.segment)"
      >
        <span
          class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
          :class="item.typeStyle"
        >
          {{ item.typeLabel }}
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-semibold text-slate-900">{{ item.segment.title }}</span>
          <span class="block text-xs text-slate-500">{{ item.segment.label }}{{ item.rateLabel }} · {{ item.range }}</span>
        </span>
      </button>
    </li>
  </ul>
</template>
