<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'

import type { MocapClip } from '@/types'
import { parseMocapClip } from '@/utils/mocapParser'

import MocapControls from './MocapControls.vue'
import SkeletonCanvas from './SkeletonCanvas.vue'

/**
 * Interactive 3D skeleton viewer for a normalized mocap clip in a unified
 * Midnight Rink obsidian studio shell. Owns the playback clock (rAF-driven),
 * play/pause + stepping state, local custom JSON upload (FS-Jump3D / H36M),
 * and clean loading/error/empty states.
 */
const SOURCE_LABELS: Record<string, string> = {
  'FS-Jump3D': 'FS-Jump3D (reálný 3D záznam)',
  AthletePose3D: 'AthletePose3D (reálný 3D záznam)',
  'figureskating-guide': 'figureskating.guide (trenérsky ověřený model)',
  generated: 'vypočteno z 2D animace práce nohou',
}

const props = withDefaults(
  defineProps<{
    clip: MocapClip | null
    loading?: boolean
    error?: string | null
    initialSpeed?: number
  }>(),
  {
    loading: false,
    error: null,
    initialSpeed: 1,
  },
)

const emit = defineEmits<{
  'frame-change': [frameIndex: number]
  'playback-change': [isPlaying: boolean]
}>()

const isPlaying = ref(false)
const speed = ref(props.initialSpeed)
const currentFrame = ref(0)
const resetSignal = ref(0)
const viewMode = ref<'figure' | 'skeleton'>('figure')
const followSkater = ref(true)

const customClip = ref<MocapClip | null>(null)
const customError = ref<string | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

const effectiveClip = computed(() => customClip.value ?? props.clip)
const effectiveError = computed(() => customError.value ?? (customClip.value ? null : props.error))

const totalFrames = computed(() => effectiveClip.value?.frames.length ?? 0)
const lastFrameIndex = computed(() => Math.max(totalFrames.value - 1, 0))
const displayFrameIndex = computed(() => Math.round(currentFrame.value))

let rafId: number | null = null
let lastTimestamp: number | null = null

function stopClock(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  lastTimestamp = null
}

function tick(timestamp: number): void {
  const clip = effectiveClip.value
  if (!clip || !isPlaying.value) {
    rafId = null
    return
  }
  const deltaSeconds =
    lastTimestamp === null ? 0 : Math.min(Math.max((timestamp - lastTimestamp) / 1000, 0), 0.1)
  lastTimestamp = timestamp
  currentFrame.value += deltaSeconds * clip.fps * speed.value
  if (currentFrame.value >= lastFrameIndex.value) {
    currentFrame.value = lastFrameIndex.value
    setPlaying(false)
    return
  }
  rafId = requestAnimationFrame(tick)
}

function setPlaying(next: boolean): void {
  if (isPlaying.value === next) return
  isPlaying.value = next
  emit('playback-change', next)
}

watch(isPlaying, (playing) => {
  stopClock()
  if (playing) {
    if (currentFrame.value >= lastFrameIndex.value) currentFrame.value = 0
    rafId = requestAnimationFrame(tick)
  }
})

watch(displayFrameIndex, (index) => {
  emit('frame-change', index)
})

watch(
  () => props.clip,
  () => {
    customClip.value = null
    customError.value = null
    stopClock()
    currentFrame.value = 0
    if (isPlaying.value) {
      isPlaying.value = false
      emit('playback-change', false)
    }
  },
)

onUnmounted(stopClock)

function handleTogglePlay(): void {
  setPlaying(!isPlaying.value)
}

function handleStep(delta: number): void {
  if (!effectiveClip.value) return
  setPlaying(false)
  const next = Math.min(Math.max(Math.round(currentFrame.value) + delta, 0), lastFrameIndex.value)
  currentFrame.value = next
}

function handleSeek(frame: number): void {
  if (!effectiveClip.value) return
  setPlaying(false)
  currentFrame.value = Math.min(Math.max(frame, 0), lastFrameIndex.value)
}

function handleJump(frame: number): void {
  if (!effectiveClip.value) return
  const target = Math.min(Math.max(frame, 0), lastFrameIndex.value)
  currentFrame.value = target
  if (target >= lastFrameIndex.value) {
    setPlaying(false)
    return
  }
  lastTimestamp = null
  setPlaying(true)
}

function handleReset(): void {
  stopClock()
  setPlaying(false)
  currentFrame.value = 0
  resetSignal.value += 1
}

function triggerFileUpload(): void {
  fileInput.value?.click()
}

async function handleCustomFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement | null
  const file = input?.files?.[0]
  if (!file) return

  customError.value = null
  try {
    const rawText = await file.text()
    const parsedJson: unknown = JSON.parse(rawText)
    const clip = parseMocapClip(parsedJson, {
      id: file.name.replace(/\.json$/i, ''),
      trickId: props.clip?.trickId ?? 'custom',
    })
    stopClock()
    setPlaying(false)
    currentFrame.value = 0
    customClip.value = clip
    resetSignal.value += 1
  } catch (error) {
    customError.value =
      error instanceof Error ? error.message : 'Vlastní 3D JSON se nepodařilo načíst.'
  } finally {
    if (input) input.value = ''
  }
}

function restoreDefaultClip(): void {
  stopClock()
  setPlaying(false)
  currentFrame.value = 0
  customClip.value = null
  customError.value = null
  resetSignal.value += 1
}
</script>

<template>
  <section
    class="rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-950 to-slate-900 p-4 text-white shadow-2xl shadow-slate-950/30"
    aria-label="3D model prvku"
  >
    <div v-if="loading" class="flex h-72 flex-col items-center justify-center gap-3 text-sm text-slate-300">
      <span class="h-7 w-7 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" aria-hidden="true" />
      <span>Načítám 3D model…</span>
    </div>

    <div v-else-if="effectiveError" class="flex h-72 flex-col items-center justify-center gap-2 px-4 text-center text-sm text-rose-300">
      <p class="font-display text-base font-bold">3D model se nepodařilo načíst</p>
      <p class="max-w-md text-rose-200/80">{{ effectiveError }}</p>
      <button
        v-if="customError"
        type="button"
        class="mt-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
        @click="restoreDefaultClip"
      >
        Obnovit výchozí model
      </button>
    </div>

    <div v-else-if="!effectiveClip" class="flex h-72 flex-col items-center justify-center gap-1.5 px-4 text-center text-sm text-slate-400">
      <p class="font-display text-base font-bold text-slate-200">3D model není k dispozici</p>
      <p class="max-w-md">Pro tento prvek zatím nemáme motion-capture záznam. Kroky a 2D animace fungují i bez něj.</p>
    </div>

    <template v-else>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex flex-wrap items-center gap-2">
          <div
            class="flex overflow-hidden rounded-xl border border-white/10 bg-white/[0.06] p-0.5"
            role="group"
            aria-label="Režim zobrazení 3D modelu"
          >
            <button
              type="button"
              class="rounded-lg px-3 py-1 font-semibold transition"
              :class="viewMode === 'figure' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
              :aria-pressed="viewMode === 'figure'"
              @click="viewMode = 'figure'"
            >
              Postava
            </button>
            <button
              type="button"
              class="rounded-lg px-3 py-1 font-semibold transition"
              :class="viewMode === 'skeleton' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
              :aria-pressed="viewMode === 'skeleton'"
              @click="viewMode = 'skeleton'"
            >
              Kostra
            </button>
          </div>

          <div
            class="flex overflow-hidden rounded-xl border border-white/10 bg-white/[0.06] p-0.5"
            role="group"
            aria-label="Režim kamery a ledu"
          >
            <button
              type="button"
              class="rounded-lg px-3 py-1 font-semibold transition"
              :class="followSkater ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
              :aria-pressed="followSkater"
              @click="followSkater = true"
            >
              Sledovat bruslaře
            </button>
            <button
              type="button"
              class="rounded-lg px-3 py-1 font-semibold transition"
              :class="!followSkater ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
              :aria-pressed="!followSkater"
              @click="followSkater = false"
            >
              Statický led
            </button>
          </div>
        </div>

        <div v-if="viewMode === 'figure'" class="flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-slate-300">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" aria-hidden="true" />
            Levá brusle
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.8)]" aria-hidden="true" />
            Pravá brusle
          </span>
        </div>
      </div>

      <div class="overflow-hidden rounded-2xl border border-white/10 shadow-inner">
        <SkeletonCanvas
          :clip="effectiveClip"
          :current-frame="currentFrame"
          :reset-signal="resetSignal"
          :view-mode="viewMode"
          :follow-skater="followSkater"
        />
      </div>

      <MocapControls
        :is-playing="isPlaying"
        :current-frame="currentFrame"
        :total-frames="totalFrames"
        :speed="speed"
        :fps="effectiveClip.fps"
        :key-events="effectiveClip.keyEvents"
        @toggle-play="handleTogglePlay"
        @set-speed="speed = $event"
        @step="handleStep"
        @seek="handleSeek"
        @jump="handleJump"
        @reset="handleReset"
      />
    </template>

    <div v-if="!loading" class="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-300">
      <div class="flex flex-wrap items-center gap-2">
        <input
          ref="fileInput"
          type="file"
          accept=".json,application/json"
          class="hidden"
          aria-label="Nahrát vlastní 3D JSON (FS-Jump3D / H36M)"
          @change="handleCustomFile"
        />
        <button
          type="button"
          class="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 font-medium text-slate-200 transition hover:border-sky-400/60 hover:bg-white/10 hover:text-white"
          @click="triggerFileUpload"
        >
          Nahrát vlastní 3D JSON (FS-Jump3D / H36M)
        </button>
        <button
          v-if="customClip"
          type="button"
          class="rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 font-medium text-amber-200 transition hover:bg-amber-500/25"
          @click="restoreDefaultClip"
        >
          Obnovit výchozí model
        </button>
      </div>
      <span v-if="effectiveClip" class="text-[11px] font-medium text-slate-400">
        Zdroj: {{ SOURCE_LABELS[effectiveClip.source] ?? effectiveClip.source }}
      </span>
    </div>
  </section>
</template>
