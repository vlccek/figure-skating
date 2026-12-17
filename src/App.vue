<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'

import { OfflineBanner, PwaUpdatePrompt } from '@/components/pwa'
import { useProgressStore } from '@/stores'

// Hydrate the user's progress from localStorage once at application start.
const progressStore = useProgressStore()
progressStore.hydrate()

const navLinks = [
  { name: 'home', label: 'Kurikulum' },
  { name: 'progress', label: 'Můj progres' },
] as const
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <OfflineBanner />
    <PwaUpdatePrompt />

    <header class="sticky top-0 z-30 border-b border-white/10 bg-slate-950/90 text-white shadow-lg shadow-slate-950/15 backdrop-blur-xl">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <RouterLink
          :to="{ name: 'home' }"
          class="group flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-xl"
        >
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-cyan-400 to-indigo-500 text-slate-950 shadow-md shadow-sky-500/25 transition-transform duration-200 group-hover:scale-105"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 17h11a4 4 0 0 0 3.5-2" />
              <path d="M7 17v-3.5l2-6.5h4.5l1.2 4.5 2.3 1.5c1 .6 1.5 1.7 1.5 2.8V17" />
              <path d="M9 17v2.5M14.5 17v2.5" />
              <path d="M3 19.5h15.5a3 3 0 0 0 2.5-1.4" />
            </svg>
          </span>
          <span class="flex flex-col leading-tight">
            <span class="font-display text-base font-bold tracking-tight text-white">
              Kraso &amp; Freestyle
            </span>
            <span class="hidden text-[11px] font-medium text-slate-400 sm:block">
              Tréninkový průvodce
            </span>
          </span>
        </RouterLink>

        <div class="flex items-center gap-2.5">
          <nav
            aria-label="Hlavní navigace"
            class="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.06] p-1"
          >
            <RouterLink
              v-for="link in navLinks"
              :key="link.name"
              :to="{ name: link.name }"
              class="rounded-lg px-3.5 py-1.5 text-sm font-medium text-slate-300 transition-all hover:bg-white/10 hover:text-white"
              exact-active-class="!bg-gradient-to-r !from-sky-400 !to-cyan-300 !text-slate-950 !font-semibold shadow-sm shadow-sky-400/30"
              active-class="text-sky-300"
            >
              {{ link.label }}
            </RouterLink>
          </nav>

          <RouterLink
            :to="{ name: 'progress' }"
            class="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-400/40 hover:bg-white/10 sm:inline-flex"
            title="Celkový progres"
          >
            <span class="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" aria-hidden="true" />
            <span class="font-display font-semibold tabular-nums text-white">
              {{ progressStore.summaryStats.completedPercent }} %
            </span>
          </RouterLink>
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <RouterView />
    </main>

    <footer class="mt-8 border-t border-slate-200/80 bg-white/70 backdrop-blur-sm">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
        <p class="font-medium text-slate-600">
          Kraso &amp; Freestyle – Tréninkový průvodce
        </p>
        <p>
          Offline-first aplikace · Data zůstávají bezpečně v tomto zařízení.
        </p>
      </div>
    </footer>
  </div>
</template>
