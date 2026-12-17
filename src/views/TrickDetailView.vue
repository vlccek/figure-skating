<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { FootworkViewer2D } from '@/components/footwork'
import { TrickDetail } from '@/components/trick'
import { JumpViewer3D } from '@/components/viewer3d'
import { SmartVideoPlayer } from '@/components/video'
import { getTrickById } from '@/data'
import { getFootworkByTrickId } from '@/data/footwork'
import { useProgressStore } from '@/stores'
import { footworkToMocapClip } from '@/utils/footworkTo3d'
import { parseMocapClip } from '@/utils/mocapParser'

import type { MocapClip, ProgressStatus } from '@/types'

/**
 * Trick detail page: connects `TrickDetail` (primary `#footwork` 2D viewer,
 * secondary `#viewer3d` 3D model, optional `#video` player) with curriculum data,
 * footwork animations, progress store and mocap loading.
 */
const route = useRoute()
const router = useRouter()
const progressStore = useProgressStore()

const trickId = computed(() => String(route.params.id ?? ''))
const trick = computed(() => getTrickById(trickId.value))
const footworkAnimation = computed(() => getFootworkByTrickId(trickId.value) ?? null)
/** 3D skater computed from the 2D animation for tricks without a recorded 3D model. */
const generatedClip = computed(() => {
  if (trick.value?.mocapFile || !footworkAnimation.value) return null
  const clip = footworkToMocapClip(footworkAnimation.value)
  return clip ? parseMocapClip(clip, { id: clip.id, trickId: trickId.value }) : null
})
const resolvedPreviewImage = computed(() => {
  const path = trick.value?.previewImage
  if (!path) return null
  const normalizedBase = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`
  return path.startsWith('/') ? `${normalizedBase}${path.slice(1)}` : `${normalizedBase}${path}`
})
const progress = computed(() => progressStore.getTrickProgress(trickId.value))
const isUnlocked = computed(() => progressStore.isTrickUnlocked(trickId.value))
const prerequisiteTricks = computed(() =>
  (trick.value?.prerequisites ?? []).map((id) => {
    const prerequisite = getTrickById(id)
    return {
      id,
      name: prerequisite?.name ?? id,
      status: progressStore.getTrickProgress(id).status as ProgressStatus,
    }
  }),
)

const isOnline = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
function handleOnline(): void {
  isOnline.value = true
}
function handleOffline(): void {
  isOnline.value = false
}

// --- Mocap loading with race-condition protection ---------------------------
const mocapClip = ref<MocapClip | null>(null)
const mocapLoading = ref(false)
const mocapError = ref<string | null>(null)
let abortController: AbortController | null = null

async function loadMocap(mocapFile: string | undefined, signal: AbortSignal): Promise<void> {
  if (!mocapFile) {
    mocapClip.value = null
    mocapLoading.value = false
    mocapError.value = null
    return
  }
  mocapClip.value = null
  mocapError.value = null
  mocapLoading.value = true
  try {
    const normalizedBase = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`
    const resolvedUrl = mocapFile.startsWith('/')
      ? `${normalizedBase}${mocapFile.slice(1)}`
      : `${normalizedBase}${mocapFile}`
    const response = await fetch(resolvedUrl, { signal })
    if (!response.ok) {
      throw new Error(`Soubor 3D modelu vrátil chybu HTTP ${response.status}.`)
    }
    const clip = parseMocapClip(await response.json(), {
      id: trickId.value,
      trickId: trickId.value,
    })
    if (!signal.aborted) mocapClip.value = clip
  } catch (error) {
    if (signal.aborted) return
    mocapError.value = error instanceof Error ? error.message : '3D model se nepodařilo načíst.'
  } finally {
    if (!signal.aborted) mocapLoading.value = false
  }
}

watch(
  () => trick.value?.mocapFile,
  (mocapFile) => {
    abortController?.abort()
    abortController = new AbortController()
    void loadMocap(mocapFile, abortController.signal)
  },
  { immediate: true },
)

watch(trickId, () => {
  window.scrollTo({ top: 0 })
})

onMounted(() => {
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
})

onUnmounted(() => {
  window.removeEventListener('online', handleOnline)
  window.removeEventListener('offline', handleOffline)
  abortController?.abort()
})

function onUpdateStatus(status: ProgressStatus): void {
  progressStore.setStatus(trickId.value, status)
}

function onUpdateNotes(notes: string): void {
  progressStore.setNotes(trickId.value, notes)
}

function onSelectTrick(id: string): void {
  void router.push({ name: 'trick-detail', params: { id } })
}

function goBack(): void {
  void router.push({ name: 'home' })
}
</script>

<template>
  <div v-if="!trick" class="rounded-3xl border border-dashed border-slate-300 bg-white/90 p-10 text-center shadow-sm backdrop-blur-sm">
    <h1 class="font-display text-2xl font-bold text-slate-900">Prvek nebyl nalezen</h1>
    <p class="mt-2 text-sm text-slate-600">Prvek „{{ trickId }}“ v kurikulu neexistuje.</p>
    <button
      type="button"
      class="mt-5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-sky-600/20 transition hover:from-sky-500 hover:to-cyan-500"
      @click="goBack"
    >
      Zpět na kurikulum
    </button>
  </div>

  <TrickDetail
    v-else
    :trick="trick"
    :progress="progress"
    :prerequisite-tricks="prerequisiteTricks"
    :is-unlocked="isUnlocked"
    :has3d-model="generatedClip !== null"
    @update-status="onUpdateStatus"
    @update-notes="onUpdateNotes"
    @select-trick="onSelectTrick"
    @back="goBack"
  >
    <template #footwork>
      <FootworkViewer2D :key="trick.id" :animation="footworkAnimation" />
    </template>
    <template #viewer3d>
      <JumpViewer3D
        :clip="mocapClip ?? generatedClip"
        :loading="mocapLoading"
        :error="mocapError"
      />
    </template>
    <template v-if="resolvedPreviewImage" #preview>
      <figure class="overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-950 p-3 shadow-md">
        <img
          :src="resolvedPreviewImage"
          :alt="`Animovaná ukázka prvku ${trick.name}`"
          loading="lazy"
          class="mx-auto max-h-72 w-full rounded-2xl object-contain"
        />
        <figcaption class="mt-2 text-center text-xs text-slate-400">
          Zdroj: Nagyerdei Korisok – FSIKS Tricktionary
        </figcaption>
      </figure>
    </template>
    <template v-if="trick.videoSegments.length > 0" #video>
      <SmartVideoPlayer :key="trick.id" :segments="trick.videoSegments" :is-online="isOnline" />
    </template>
  </TrickDetail>
</template>
