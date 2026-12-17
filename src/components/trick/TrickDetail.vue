<script setup lang="ts">
import { ref, watch } from 'vue'

import type { ProgressStatus, Trick, TrickProgress } from '@/types'

import TrickMistakes from './TrickMistakes.vue'
import TrickProgressPanel from './TrickProgressPanel.vue'
import TrickSteps from './TrickSteps.vue'

/**
 * Trick detail: header, clickable prerequisites, primary 2D footwork animation
 * (`#footwork`), optional 3D jump model (`#viewer3d`), coach tips, steps,
 * common mistakes, optional collapsible video (`#video`, hidden when empty)
 * and the progress panel.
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
  <article class="flex flex-col gap-6">
    <div>
      <button
        type="button"
        class="rounded-lg px-2 py-1 text-sm font-medium text-sky-700 transition hover:bg-sky-50"
        @click="emit('back')"
      >
        ← Zpět na kurikulum
      </button>

      <header class="mt-2">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-2xl font-bold text-slate-900">{{ trick.name }}</h1>
          <span class="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-semibold text-white">
            Úroveň {{ trick.level }}
          </span>
        </div>
        <p v-if="trick.englishName" class="text-sm text-slate-500">{{ trick.englishName }}</p>
        <p class="mt-2 max-w-3xl text-slate-700">{{ trick.summary }}</p>
      </header>
    </div>

    <section v-if="prerequisiteTricks.length > 0" aria-label="Prerekvizity">
      <h2 class="text-sm font-semibold uppercase tracking-wide text-slate-500">Prerekvizity</h2>
      <div class="mt-2 flex flex-wrap gap-2">
        <button
          v-for="prerequisite in prerequisiteTricks"
          :key="prerequisite.id"
          type="button"
          class="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm transition hover:border-sky-400 hover:bg-sky-50"
          @click="emit('select-trick', prerequisite.id)"
        >
          <span class="h-2 w-2 rounded-full" :class="STATUS_DOT[prerequisite.status]" aria-hidden="true"></span>
          {{ prerequisite.name }}
          <span class="sr-only"> ({{ STATUS_LABELS[prerequisite.status] }})</span>
        </button>
      </div>
      <p v-if="!isUnlocked" class="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
        Doporučujeme nejprve zvládnout prerekvizity výše.
      </p>
    </section>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div class="flex flex-col gap-6 lg:col-span-3">
        <section aria-label="Animace práce nohou">
          <h2 class="mb-2 text-lg font-semibold text-slate-900">Animace práce nohou (pohled shora)</h2>
          <slot name="footwork">
            <p class="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
              2D animace práce nohou není v tomto zobrazení připojena.
            </p>
          </slot>
        </section>

        <section v-if="trick.mocapFile || has3dModel" aria-label="Interaktivní 3D model">
          <h2 class="mb-2 text-lg font-semibold text-slate-900">Interaktivní 3D model</h2>
          <slot name="viewer3d">
            <p class="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
              3D přehrávač není v tomto zobrazení připojen.
            </p>
          </slot>
        </section>

        <section v-if="trick.previewImage" aria-label="Reálná ukázka prvku">
          <h2 class="mb-2 text-lg font-semibold text-slate-900">Reálná ukázka prvku (FSIKS)</h2>
          <slot name="preview">
            <figure class="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-2 shadow-sm">
              <img
                :src="trick.previewImage"
                :alt="`Animovaná ukázka prvku ${trick.name}`"
                loading="lazy"
                class="mx-auto max-h-72 w-full rounded-lg object-contain"
              />
              <figcaption class="mt-1.5 text-center text-xs text-slate-400">
                Zdroj: Nagyerdei Korisok – FSIKS Tricktionary
              </figcaption>
            </figure>
          </slot>
        </section>
      </div>

      <div class="flex flex-col gap-6 lg:col-span-2">
        <TrickSteps :trick="trick" />

        <section aria-label="Tipy od trenérů">
          <h2 class="text-lg font-semibold">Tipy od trenérů</h2>
          <ul class="mt-2 flex flex-col gap-2">
            <li
              v-for="(tip, index) in trick.tips"
              :key="index"
              class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
            >
              <span class="mr-1" aria-hidden="true">💡</span>{{ tip }}
            </li>
          </ul>
        </section>
      </div>
    </div>

    <TrickMistakes :mistakes="trick.commonMistakes" />

    <details
      v-if="trick.videoSegments.length > 0"
      :open="videoExpanded"
      class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      @toggle="handleVideoToggle"
    >
      <summary class="cursor-pointer select-none text-sm font-semibold text-slate-700 hover:text-sky-700">
        Doplňková video ukázka (vyžaduje internet)
      </summary>
      <div class="mt-4">
        <slot v-if="videoExpanded" name="video">
          <p class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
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
