<script setup lang="ts">
/**
 * Czech legend for the top-down ice view, with small drawn samples of each mark.
 */
defineProps<{
  showBody: boolean
}>()
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-2 text-xs text-slate-700"
    aria-label="Legenda 2D stopy"
  >
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 font-semibold">
      <span class="h-2.5 w-2.5 rounded-full bg-sky-600" />
      Levá brusle
    </span>
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 font-semibold">
      <span class="h-2.5 w-2.5 rounded-full bg-orange-600" />
      Pravá brusle
    </span>
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
      <svg width="24" height="8" aria-hidden="true"><line x1="2" y1="4" x2="22" y2="4" stroke="#334155" stroke-width="3.6" stroke-linecap="round" /></svg>
      Vnější hrana
    </span>
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
      <svg width="24" height="8" aria-hidden="true"><line x1="2" y1="4" x2="22" y2="4" stroke="#334155" stroke-width="2.6" stroke-dasharray="7 4" stroke-linecap="round" /></svg>
      Vnitřní hrana
    </span>
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
      <svg width="24" height="8" aria-hidden="true"><line x1="2" y1="4" x2="22" y2="4" stroke="#64748b" stroke-width="2" stroke-opacity="0.7" /></svg>
      Plochý nůž
    </span>
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
      <svg width="24" height="10" aria-hidden="true"><line x1="2" y1="5" x2="22" y2="5" stroke="#64748b" stroke-opacity="0.3" stroke-width="9" /></svg>
      Smyk
    </span>
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
      <svg width="24" height="8" aria-hidden="true"><line x1="2" y1="4" x2="22" y2="4" stroke="#64748b" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" /></svg>
      Ve vzduchu
    </span>
    <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
      <span class="font-bold text-rose-600">✦</span>
      Zoubek
    </span>
    <template v-if="showBody">
      <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
        <svg width="16" height="16" viewBox="-12 -12 24 24" aria-hidden="true">
          <circle r="7" fill="#f1c6a8" stroke="#334155" stroke-width="1.5" />
          <path d="M 6 -3.5 L 11 0 L 6 3.5 Z" fill="#334155" />
        </svg>
        Kam se bruslař dívá
      </span>
      <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1">
        <svg width="18" height="10" viewBox="0 -6 22 12" aria-hidden="true"><path d="M 2 0 L 12 0" stroke="#16a34a" stroke-width="3" /><path d="M 10 -5 L 20 0 L 10 5 Z" fill="#16a34a" /></svg>
        Směr jízdy
      </span>
    </template>
  </div>
</template>
