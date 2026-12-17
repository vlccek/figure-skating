<script setup lang="ts">
import type { CommonMistake } from '@/types'

/** "Common mistakes" diagnostic grid: each mistake with its cause and a concrete fix. */
defineProps<{
  mistakes: CommonMistake[]
}>()
</script>

<template>
  <section aria-label="Časté chyby a jak je opravit">
    <div class="mb-3 flex items-center gap-2.5">
      <span
        class="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white shadow-sm"
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10 3 2.5 16.5h15L10 3Z" />
          <path d="M10 8.5v3.5M10 14.5h.01" />
        </svg>
      </span>
      <h2 class="font-display text-lg font-bold text-slate-900">Časté chyby a jak je opravit</h2>
    </div>

    <ul class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <li
        v-for="(item, index) in mistakes"
        :key="index"
        class="flex flex-col rounded-2xl border border-slate-200/80 border-l-4 border-l-amber-500 bg-white/95 p-4 shadow-sm backdrop-blur-sm"
      >
        <p class="flex items-start gap-2 font-display text-base font-bold text-slate-900">
          <svg
            viewBox="0 0 20 20"
            class="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M10 3 2.5 16.5h15L10 3Z" />
            <path d="M10 8.5v3.5M10 14.5h.01" />
          </svg>
          <span>{{ item.mistake }}</span>
        </p>

        <dl class="mt-3 grid flex-1 gap-2.5 text-sm sm:grid-cols-2">
          <div class="rounded-xl border border-slate-200/70 bg-slate-50/80 p-3">
            <dt class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Proč se to děje</dt>
            <dd class="mt-1 leading-relaxed text-slate-700">{{ item.cause }}</dd>
          </div>
          <div class="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3">
            <dt class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Jak opravit</dt>
            <dd class="mt-1 leading-relaxed text-emerald-950">{{ item.fix }}</dd>
          </div>
        </dl>
      </li>
    </ul>
  </section>
</template>
