<script setup lang="ts">
import type { ProgressStatus, Trick, TrickProgress } from '@/types'

import TrickMistakes from './TrickMistakes.vue'
import TrickProgressPanel from './TrickProgressPanel.vue'
import TrickSteps from './TrickSteps.vue'

/**
 * Trick detail: header, clickable prerequisites, coach tips, steps, common
 * mistakes, the progress panel and named `#video` / `#viewer3d` slots.
 * Video and 3D are injected by the parent (Wave 2) — this component never
 * imports them.
 */
defineProps<{
  trick: Trick
  progress: TrickProgress
  prerequisiteTricks: Array<{ id: string; name: string; status: ProgressStatus }>
  isUnlocked: boolean
}>()

const emit = defineEmits<{
  'update-status': [status: ProgressStatus]
  'update-notes': [notes: string]
  'select-trick': [trickId: string]
  'back': []
}>()

const STATUS_DOT: Record<ProgressStatus, string> = {
  not_started: 'bg-slate-300',
  learning: 'bg-amber-400',
  landed: 'bg-sky-500',
  mastered: 'bg-emerald-500',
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
        </button>
      </div>
      <p v-if="!isUnlocked" class="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
        Doporučujeme nejprve zvládnout prerekvizity výše.
      </p>
    </section>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div class="flex flex-col gap-6">
        <section aria-label="Video">
          <h2 class="mb-2 text-lg font-semibold">Video</h2>
          <slot v-if="trick.videoSegments.length > 0" name="video"></slot>
          <p v-else class="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
            Pro tento prvek zatím nejsou přidané video kapitoly.
          </p>
        </section>

        <section aria-label="3D model">
          <h2 class="mb-2 text-lg font-semibold">3D model</h2>
          <slot v-if="trick.mocapFile" name="viewer3d"></slot>
          <p v-else class="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
            3D motion-capture model je dostupný primárně pro vybrané skoky. Kroky a videa níže ti pomohou i bez něj.
          </p>
        </section>
      </div>

      <div class="flex flex-col gap-6">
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

    <TrickProgressPanel
      :progress="progress"
      @update-status="emit('update-status', $event)"
      @update-notes="emit('update-notes', $event)"
    />
  </article>
</template>
