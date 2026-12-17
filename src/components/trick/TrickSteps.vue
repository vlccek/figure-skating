<script setup lang="ts">
import type { Trick } from '@/types'

/** Numbered step-by-step instructions for a trick rendered as a connected timeline. */
defineProps<{
  trick: Trick
}>()
</script>

<template>
  <section
    class="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-sm backdrop-blur-sm"
    aria-label="Postup krok za krokem"
  >
    <div class="flex items-center justify-between gap-2">
      <h2 class="font-display text-lg font-bold text-slate-900">Postup</h2>
      <span class="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200/70 tabular-nums">
        {{ trick.steps.length }} kroků
      </span>
    </div>

    <ol class="relative mt-4 flex flex-col gap-3">
      <li
        v-for="(step, index) in trick.steps"
        :key="index"
        class="relative flex gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 transition hover:border-sky-200 hover:bg-white"
      >
        <span
          v-if="index < trick.steps.length - 1"
          class="pointer-events-none absolute left-[1.68rem] top-11 bottom-[-0.85rem] w-px bg-gradient-to-b from-sky-300 to-sky-100"
          aria-hidden="true"
        />
        <span
          class="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-cyan-600 font-display text-xs font-bold text-white shadow-sm shadow-sky-500/25"
          aria-hidden="true"
        >
          {{ index + 1 }}
        </span>
        <p class="text-sm leading-relaxed text-slate-800">{{ step }}</p>
      </li>
    </ol>
  </section>
</template>
