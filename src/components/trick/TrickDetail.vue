<script setup lang="ts">
import { ref, watch } from 'vue'

import type { ProgressStatus, SkateType, Trick, TrickProgress, TrickStyle } from '@/types'

import TrickMistakes from './TrickMistakes.vue'
import TrickProgressPanel from './TrickProgressPanel.vue'
import TrickSteps from './TrickSteps.vue'

/**
 * Trick detail: Midnight Arena hero header, clickable prerequisites, primary 2D
 * footwork animation (`#footwork`), optional 3D jump model (`#viewer3d`),
 * coach tips, steps, common mistakes, optional collapsible video (`#video`,
 * hidden when empty) and the progress panel.
 */
const props = defineProps<{
  trick: Trick
  progress: TrickProgress
  prerequisiteTricks: Array<{ id: string; name: string; status: ProgressStatus }>
  isUnlocked: boolean
  /** Show the 3D section even without a `mocapFile` (e.g. a model generated from the 2D animation). */
  has3dModel?: boolean
}>()

const emit = defineEmits<{
  'update-status': [status: ProgressStatus]
  'update-notes': [notes: string]
  'select-trick': [trickId: string]
  'back': []
}>()

const videoExpanded = ref(false)

watch(
  () => props.trick.id,
  () => {
    videoExpanded.value = false
  },
)

function handleVideoToggle(event: Event): void {
  const details = event.target as HTMLDetailsElement | null
  videoExpanded.value = Boolean(details?.open)
}

const STYLE_LABELS: Record<TrickStyle, string> = {
  basics: 'Základy',
  figure: 'Krasobruslení',
  freestyle: 'Freestyle',
}

const SKATE_LABELS: Record<SkateType, string> = {
  both: 'Kraso i hokej',
  figure: 'Krasobrusle',
  hockey: 'Hokejové brusle',
}

const STATUS_DOT: Record<ProgressStatus, string> = {
  not_started: 'bg-slate-300',
  learning: 'bg-amber-400',
  landed: 'bg-sky-500',
  mastered: 'bg-emerald-500',
}

const STATUS_LABELS: Record<ProgressStatus, string> = {
  not_started: 'Nezačato',
  learning: 'Učím se',
  landed: 'Skočeno / Zvládnuto',
  mastered: 'Ovládám',
}
</script>

<template>
  <article class="flex flex-col gap-7">
    <!-- Midnight Arena Hero Header -->
    <div class="arena-surface p-5 sm:p-8">
      <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div class="absolute -right-16 -top-20 h-60 w-60 rounded-full bg-sky-400/15 blur-3xl" />
        <div class="absolute -bottom-20 left-12 h-52 w-52 rounded-full bg-indigo-500/15 blur-3xl" />
        <svg viewBox="0 0 800 240" class="absolute inset-0 h-full w-full opacity-[0.06]" fill="none" preserveAspectRatio="xMidYMid slice">
          <circle cx="700" cy="120" r="130" stroke="currentColor" stroke-width="1.5" />
          <path d="M-20 190 Q 240 60 540 160 T 850 80" stroke="currentColor" stroke-width="1.5" />
        </svg>
      </div>

      <div class="relative z-10">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-sm font-medium text-slate-100 backdrop-blur-sm transition hover:border-sky-400/50 hover:bg-white/15"
            @click="emit('back')"
          >
            ← Zpět na kurikulum
          </button>

          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="rounded-full border border-white/15 bg-white/10 px-3 py-1 font-medium text-slate-200">
              {{ STYLE_LABELS[trick.style] }}
            </span>
            <span class="rounded-full border border-white/15 bg-white/10 px-3 py-1 font-medium text-slate-200">
              {{ SKATE_LABELS[trick.skateType] }}
            </span>
            <span class="rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 px-3 py-1 font-display font-bold text-slate-950 shadow-sm">
              Úroveň {{ trick.level }}
            </span>
          </div>
        </div>

        <header class="mt-5">
          <h1 class="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{{ trick.name }}</h1>
          <p v-if="trick.englishName" class="mt-1 text-sm font-medium tracking-wide text-sky-300/90">
            {{ trick.englishName }}
          </p>
          <p class="mt-3 max-w-3xl text-base leading-relaxed text-slate-300">{{ trick.summary }}</p>
        </header>
      </div>
    </div>

    <!-- Prerequisites -->
    <section
      v-if="prerequisiteTricks.length > 0"
      class="rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm sm:p-5"
      aria-label="Prerekvizity"
    >
      <h2 class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Prerekvizity</h2>
      <div class="mt-2.5 flex flex-wrap gap-2">
        <button
          v-for="prerequisite in prerequisiteTricks"
          :key="prerequisite.id"
          type="button"
          class="group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-50"
          @click="emit('select-trick', prerequisite.id)"
        >
          <span class="h-2 w-2 rounded-full" :class="STATUS_DOT[prerequisite.status]" aria-hidden="true"></span>
          <span>{{ prerequisite.name }}</span>
          <span class="sr-only"> ({{ STATUS_LABELS[prerequisite.status] }})</span>
          <svg
            viewBox="0 0 16 16"
            class="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M6 3l5 5-5 5" />
          </svg>
        </button>
      </div>
      <div
        v-if="!isUnlocked"
        class="mt-3 flex items-center gap-2.5 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2.5 text-sm font-medium text-amber-900"
      >
        <svg
          viewBox="0 0 20 20"
          class="h-4 w-4 shrink-0 text-amber-600"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="8" />
          <path d="M10 9v5M10 6.5h.01" />
        </svg>
        <span>Doporučujeme nejprve zvládnout prerekvizity výše.</span>
      </div>
    </section>

    <!-- Main 5-column Interactive Studio & Playbook -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div class="flex flex-col gap-6 lg:col-span-3">
        <section aria-label="Animace práce nohou">
          <div class="mb-2.5 flex items-center gap-2.5">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-sm"
              aria-hidden="true"
            >
              <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M4 14c3-5 9-5 12-8" />
                <circle cx="16" cy="6" r="1.5" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <h2 class="font-display text-lg font-bold text-slate-900">Animace práce nohou (pohled shora)</h2>
          </div>
          <slot name="footwork">
            <p class="rounded-2xl border border-dashed border-slate-300 bg-white/85 p-6 text-sm text-slate-500">
              2D animace práce nohou není v tomto zobrazení připojena.
            </p>
          </slot>
        </section>

        <section v-if="trick.mocapFile || has3dModel" aria-label="Interaktivní 3D model">
          <div class="mb-2.5 flex items-center gap-2.5">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-sm"
              aria-hidden="true"
            >
              <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
                <path d="M10 2 3 6v8l7 4 7-4V6l-7-4Z" />
                <path d="M3 6l7 4 7-4M10 10v8" />
              </svg>
            </span>
            <h2 class="font-display text-lg font-bold text-slate-900">Interaktivní 3D model</h2>
          </div>
          <slot name="viewer3d">
            <p class="rounded-2xl border border-dashed border-slate-300 bg-white/85 p-6 text-sm text-slate-500">
              3D přehrávač není v tomto zobrazení připojen.
            </p>
          </slot>
        </section>

        <section v-if="trick.previewImage" aria-label="Reálná ukázka prvku">
          <div class="mb-2.5 flex items-center gap-2.5">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm"
              aria-hidden="true"
            >
              <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
                <rect x="3" y="4" width="14" height="12" rx="2" />
                <path d="m8.5 8 4 2-4 2V8Z" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <h2 class="font-display text-lg font-bold text-slate-900">Reálná ukázka prvku (FSIKS)</h2>
          </div>
          <slot name="preview">
            <figure class="overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-950 p-3 shadow-md">
              <img
                :src="trick.previewImage"
                :alt="`Animovaná ukázka prvku ${trick.name}`"
                loading="lazy"
                class="mx-auto max-h-72 w-full rounded-2xl object-contain"
              />
              <figcaption class="mt-2 text-center text-xs text-slate-400">
                Zdroj: Nagyerdei Korisok – FSIKS Tricktionary
              </figcaption>
            </figure>
          </slot>
        </section>
      </div>

      <div class="flex flex-col gap-6 lg:col-span-2">
        <TrickSteps :trick="trick" />

        <section
          class="rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 p-5 shadow-sm"
          aria-label="Tipy od trenérů"
        >
          <div class="flex items-center gap-2.5">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm"
              aria-hidden="true"
            >
              <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7.5 14h5M8 16.5h4" />
                <path d="M6.5 11.2A4.5 4.5 0 1 1 13.5 11.2c-.5.5-.8 1.2-.8 1.8H7.3c0-.6-.3-1.3-.8-1.8Z" />
              </svg>
            </span>
            <h2 class="font-display text-lg font-bold text-slate-900">Tipy od trenérů</h2>
          </div>

          <ul class="mt-3.5 flex flex-col gap-2.5">
            <li
              v-for="(tip, index) in trick.tips"
              :key="index"
              class="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-white/90 p-3.5 text-sm leading-relaxed text-emerald-950 shadow-sm"
            >
              <span class="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>{{ tip }}</span>
            </li>
          </ul>
        </section>
      </div>
    </div>

    <TrickMistakes :mistakes="trick.commonMistakes" />

    <details
      v-if="trick.videoSegments.length > 0"
      :open="videoExpanded"
      class="group overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-sm"
      @toggle="handleVideoToggle"
    >
      <summary class="flex cursor-pointer select-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50/80 hover:text-sky-700">
        <span class="flex items-center gap-3">
          <span
            class="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/80"
            aria-hidden="true"
          >
            <svg viewBox="0 0 20 20" class="h-4 w-4" fill="currentColor">
              <path d="M7 5.5v9l7.5-4.5L7 5.5Z" />
            </svg>
          </span>
          <span class="font-display text-base font-bold">Doplňková video ukázka (vyžaduje internet)</span>
        </span>
        <svg
          viewBox="0 0 20 20"
          class="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </summary>
      <div class="border-t border-slate-100 p-4 sm:p-5">
        <slot v-if="videoExpanded" name="video">
          <p class="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
            Videopřehrávač není v tomto zobrazení připojen.
          </p>
        </slot>
      </div>
    </details>

    <TrickProgressPanel
      :progress="progress"
      @update-status="emit('update-status', $event)"
      @update-notes="emit('update-notes', $event)"
    />
  </article>
</template>
