<script setup lang="ts">
import type { Trick, TrickProgress } from '@/types'

/**
 * One curriculum card: level, style, skate type, 3D/video badges, learning
 * status and the locked/unlocked indicator. Locked cards stay clickable so
 * the user can preview the instructions.
 */
const props = defineProps<{
  trick: Trick
  progress?: TrickProgress
  isUnlocked: boolean
}>()

const emit = defineEmits<{
  'select': [trickId: string]
}>()

const STYLE_LABELS: Record<Trick['style'], string> = {
  basics: 'Základy',
  figure: 'Krasobruslení',
  freestyle: 'Freestyle',
}

const SKATE_LABELS: Record<Trick['skateType'], string> = {
  both: 'Kraso i hokej',
  figure: 'Krasobrusle',
  hockey: 'Hokejové brusle',
}

const STATUS_LABELS: Record<TrickProgress['status'], string> = {
  not_started: 'Nezačato',
  learning: 'Učím se',
  landed: 'Skočeno / Zvládnuto',
  mastered: 'Ovládám',
}

function statusLabel(): string {
  return STATUS_LABELS[props.progress?.status ?? 'not_started'];
}

function statusClass(): string {
  switch (props.progress?.status) {
    case 'learning':
      return 'bg-amber-100 text-amber-800';
    case 'landed':
      return 'bg-sky-100 text-sky-800';
    case 'mastered':
      return 'bg-emerald-100 text-emerald-800';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}
</script>

<template>
  <button
    type="button"
    class="flex w-full flex-col rounded-xl border bg-white p-4 text-left shadow-sm transition hover:border-sky-400 hover:shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
    :class="isUnlocked ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-80'"
    :aria-label="`${trick.name}${isUnlocked ? '' : ' (uzamčeno)'}`"
    @click="emit('select', trick.id)"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <h3 class="truncate text-base font-semibold text-slate-900">
          <span v-if="!isUnlocked" aria-hidden="true">🔒</span>
          {{ trick.name }}
        </h3>
        <p v-if="trick.englishName" class="truncate text-xs text-slate-500">{{ trick.englishName }}</p>
      </div>
      <span class="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-xs font-semibold text-white">
        Úroveň {{ trick.level }}
      </span>
    </div>

    <p class="mt-2 line-clamp-2 text-sm text-slate-600">{{ trick.summary }}</p>

    <div class="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
      <span class="rounded-md bg-indigo-100 px-2 py-0.5 font-medium text-indigo-800">{{ STYLE_LABELS[trick.style] }}</span>
      <span class="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">{{ SKATE_LABELS[trick.skateType] }}</span>
      <span v-if="trick.mocapFile" class="rounded-md bg-fuchsia-100 px-2 py-0.5 font-semibold text-fuchsia-800">3D</span>
      <span v-if="trick.videoSegments.length > 0" class="rounded-md bg-rose-100 px-2 py-0.5 font-medium text-rose-800">
        ▶ {{ trick.videoSegments.length }} kap.
      </span>
      <span class="rounded-md px-2 py-0.5 font-medium" :class="statusClass()">{{ statusLabel() }}</span>
    </div>

    <p v-if="!isUnlocked" class="mt-2 text-xs font-medium text-amber-700">Vyžaduje prerekvizity</p>
  </button>
</template>
