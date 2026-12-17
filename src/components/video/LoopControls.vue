<script setup lang="ts">
import type { VideoSegment } from '@/types'

/**
 * A-B loop and playback-rate controls plus a "restart segment" button.
 * Fully presentational; state lives in the parent `SmartVideoPlayer`.
 */
const props = defineProps<{
  segment: VideoSegment
  loopEnabled: boolean
  playbackRate: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  'set-loop': [enabled: boolean]
  'set-rate': [rate: number]
  'restart': []
}>()

const RATES = [0.5, 0.75, 1, 1.25] as const
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <button
      type="button"
      class="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-40"
      :class="loopEnabled
        ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500'
        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'"
      :aria-pressed="loopEnabled"
      :disabled="disabled"
      @click="emit('set-loop', !loopEnabled)"
    >
      <svg viewBox="0 0 18 18" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M13 3l2.5 2.5L13 8" />
        <path d="M3 8V7a2.5 2.5 0 0 1 2.5-2.5h10" />
        <path d="M5 15l-2.5-2.5L5 10" />
        <path d="M15 10v1a2.5 2.5 0 0 1-2.5 2.5h-10" />
      </svg>
      <span>A-B smyčka {{ loopEnabled ? 'zapnuta' : 'vypnuta' }}</span>
    </button>

    <span
      v-if="loopEnabled"
      class="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800 ring-1 ring-violet-200/80 tabular-nums"
      aria-live="polite"
    >
      Smyčka: {{ Math.floor(segment.startSec) }} – {{ Math.floor(segment.endSec) }} s
    </span>

    <div
      class="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 sm:ml-2"
      role="group"
      aria-label="Rychlost přehrávání"
    >
      <button
        v-for="rate in RATES"
        :key="rate"
        type="button"
        class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-40"
        :class="playbackRate === rate ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
        :aria-pressed="playbackRate === rate"
        :disabled="disabled"
        @click="emit('set-rate', rate)"
      >
        {{ rate }}×
      </button>
    </div>

    <button
      type="button"
      class="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
      :disabled="disabled"
      @click="emit('restart')"
    >
      ↺ Znovu od začátku úseku
    </button>
  </div>
</template>
