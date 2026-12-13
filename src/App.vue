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
    <header class="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <RouterLink :to="{ name: 'home' }" class="text-base font-bold tracking-tight text-slate-900">
          Kraso &amp; Freestyle
        </RouterLink>
        <nav aria-label="Hlavní navigace" class="flex gap-1">
          <RouterLink
            v-for="link in navLinks"
            :key="link.name"
            :to="{ name: link.name }"
            class="rounded-lg px-3 py-2 text-sm font-medium transition"
            exact-active-class="bg-sky-600 text-white"
            active-class="text-sky-700"
          >
            {{ link.label }}
          </RouterLink>
        </nav>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
      <RouterView />
    </main>

    <footer class="border-t border-slate-200 bg-white">
      <p class="mx-auto max-w-6xl px-4 py-3 text-xs text-slate-500">
        Kraso &amp; Freestyle – Tréninkový průvodce. Data zůstávají v tomto zařízení.
      </p>
    </footer>
  </div>
</template>
