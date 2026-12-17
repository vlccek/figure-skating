<script setup lang="ts">
import type { Trick, TrickProgress } from '@/types'

/**
 * One curriculum card: level, style, skate type, 3D/video badges, learning
 * status and the locked/unlocked indicator. Locked cards stay clickable so
 * the user can preview the instructions.
 *
 * Keeps only phrasing elements (`span`, `svg`) inside the root `<button>`.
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

const STYLE_ACCENT_BAR: Record<Trick['style'], string> = {
  basics: 'from-emerald-400 to-teal-500',
  figure: 'from-sky-400 to-indigo-500',
  freestyle: 'from-fuchsia-500 to-orange-400',
}

const STYLE_PILL: Record<Trick['style'], string> = {
  basics: 'bg-emerald-50 text-emerald-800 ring-emerald-200/80',
  figure: 'bg-sky-50 text-sky-800 ring-sky-200/80',
  freestyle: 'bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200/80',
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
  return STATUS_LABELS[props.progress?.status ?? 'not_started']
}

function statusClass(): string {
  switch (props.progress?.status) {
    case 'learning':
      return 'bg-amber-50 text-amber-800 ring-amber-200/90'
    case 'landed':
      return 'bg-sky-50 text-sky-800 ring-sky-200/90'
    case 'mastered':
      return 'bg-emerald-50 text-emerald-800 ring-emerald-200/90'
    default:
      return 'bg-slate-100 text-slate-600 ring-slate-200/80'
  }
}

function statusDotClass(): string {
  switch (props.progress?.status) {
    case 'learning':
      return 'bg-amber-400'
    case 'landed':
      return 'bg-sky-500'
    case 'mastered':
      return 'bg-emerald-500'
    default:
      return 'bg-slate-400'
  }
}
</script>

<template>
  <button
    type="button"
    class="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border p-5 pt-6 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-sky-300 hover:shadow-xl hover:shadow-sky-950/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
    :class="isUnlocked ? 'border-slate-200/80 bg-white/95' : 'border-dashed border-slate-300/90 bg-slate-50/90 opacity-85 hover:opacity-100'"
    @click="emit('select', trick.id)"
  >
    <span
      class="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r"
      :class="STYLE_ACCENT_BAR[trick.style]"
      aria-hidden="true"
    />

    <span class="flex w-full items-center justify-between gap-2">
      <span class="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px]">
        <span
          class="rounded-full px-2.5 py-0.5 font-semibold ring-1"
          :class="STYLE_PILL[trick.style]"
        >
          {{ STYLE_LABELS[trick.style] }}
        </span>
        <span
          v-if="trick.mocapFile"
          title="Skutečný 3D záznam pohybu (motion capture)"
          class="rounded-full bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-2 py-0.5 font-display font-bold tracking-wide text-white shadow-sm"
        >
          3D záznam
        </span>
      </span>

      <span class="shrink-0 rounded-lg bg-slate-900 px-2 py-0.5 font-display text-[11px] font-bold text-white">
        Úroveň {{ trick.level }}
      </span>
    </span>

    <span class="mt-3 block w-full min-w-0">
      <span class="flex items-center gap-1.5 font-display text-lg font-bold tracking-tight text-slate-900 transition-colors group-hover:text-sky-700">
        <svg
          v-if="!isUnlocked"
          viewBox="0 0 20 20"
          class="h-4 w-4 shrink-0 text-amber-600"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="9" width="12" height="8" rx="2" />
          <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
        </svg>
        <span class="truncate">{{ trick.name }}</span>
        <span v-if="!isUnlocked" class="sr-only"> (uzamčeno)</span>
      </span>
      <span v-if="trick.englishName" class="mt-0.5 block truncate text-xs font-medium text-slate-400">
        {{ trick.englishName }}
      </span>
    </span>

    <span class="mt-2.5 block line-clamp-2 text-sm leading-relaxed text-slate-600">
      {{ trick.summary }}
    </span>

    <span class="mt-auto flex w-full flex-wrap items-center justify-between gap-2 pt-4">
      <span class="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span class="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
          {{ SKATE_LABELS[trick.skateType] }}
        </span>
        <span
          v-if="trick.videoSegments.length > 0"
          class="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700 ring-1 ring-rose-200/70"
        >
          ▶ {{ trick.videoSegments.length }} kap.
        </span>
      </span>

      <span class="inline-flex items-center gap-1.5 text-[11px]">
        <span
          class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ring-1"
          :class="statusClass()"
        >
          <span class="h-1.5 w-1.5 rounded-full" :class="statusDotClass()" aria-hidden="true" />
          {{ statusLabel() }}
        </span>
        <svg
          viewBox="0 0 20 20"
          class="h-4 w-4 text-slate-300 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-sky-600"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M7 4l6 6-6 6" />
        </svg>
      </span>
    </span>

    <span v-if="!isUnlocked" class="mt-2.5 block border-t border-slate-200/80 pt-2 text-xs font-medium text-amber-700">
      Vyžaduje prerekvizity
    </span>
  </button>
</template>
