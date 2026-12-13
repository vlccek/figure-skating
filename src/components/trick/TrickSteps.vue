<script setup lang="ts">
import type { Trick } from '@/types'

/** Numbered step-by-step instructions for a trick. */
defineProps<{
  trick: Trick
}>()
</script>

<template>
  <section aria-label="Postup krok za krokem">
    <h2 class="text-lg font-semibold">Postup</h2>
    <ol class="mt-2 flex flex-col gap-2">
      <li
        v-for="(step, index) in trick.steps"
        :key="index"
        class="flex gap-3 rounded-xl border border-slate-200 bg-white p-3"
      >
        <span
          class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-600 text-sm font-bold text-white"
          aria-hidden="true"
        >
          {{ index + 1 }}
        </span>
        <p class="text-sm leading-relaxed text-slate-800">{{ step }}</p>
      </li>
    </ol>
  </section>
</template>
