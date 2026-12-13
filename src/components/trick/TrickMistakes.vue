<script setup lang="ts">
import type { CommonMistake } from '@/types'

/** "Common mistakes" section: each mistake with its cause and a concrete fix. */
defineProps<{
  mistakes: CommonMistake[]
}>()
</script>

<template>
  <section aria-label="Časté chyby a jak je opravit">
    <h2 class="text-lg font-semibold">Časté chyby a jak je opravit</h2>
    <ul class="mt-2 flex flex-col gap-3">
      <li
        v-for="(item, index) in mistakes"
        :key="index"
        class="rounded-xl border border-amber-200 bg-amber-50 p-3"
      >
        <p class="text-sm font-semibold text-amber-900">
          <span class="mr-1 text-amber-600" aria-hidden="true">⚠</span>{{ item.mistake }}
        </p>
        <dl class="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Proč se to děje</dt>
            <dd class="text-slate-800">{{ item.cause }}</dd>
          </div>
          <div>
            <dt class="text-xs font-semibold uppercase tracking-wide text-emerald-700">Jak opravit</dt>
            <dd class="text-slate-800">{{ item.fix }}</dd>
          </div>
        </dl>
      </li>
    </ul>
  </section>
</template>
