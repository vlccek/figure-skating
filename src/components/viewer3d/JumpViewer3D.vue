<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'

import type { MocapClip } from '@/types'
import { parseMocapClip } from '@/utils/mocapParser'

import MocapControls from './MocapControls.vue'
import SkeletonCanvas from './SkeletonCanvas.vue'

/**
 * Interactive 3D skeleton viewer for a normalized mocap clip. Owns the
 * playback clock (rAF-driven, respects `fps` and the selected speed), the
 * play/pause + stepping state, local custom JSON upload (FS-Jump3D / H36M),
 * and clean loading/error/empty states.
 */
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
  <section class="rounded-2xl border border-slate-200 bg-slate-900 p-3 shadow-sm" aria-label="3D model prvku">
    <div v-if="loading" class="flex h-72 items-center justify-center text-sm text-slate-300">
      Načítám 3D model…
    </div>

    <div v-else-if="effectiveError" class="flex h-72 flex-col items-center justify-center gap-2 text-center text-sm text-rose-300">
      <p class="text-base font-semibold">3D model se nepodařilo načíst</p>
      <p>{{ effectiveError }}</p>
      <button
        v-if="customError"
        type="button"
        class="mt-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        @click="restoreDefaultClip"
      >
        Obnovit výchozí model
      </button>
    </div>

    <div v-else-if="!effectiveClip" class="flex h-72 flex-col items-center justify-center gap-1 text-center text-sm text-slate-400">
      <p class="text-base font-semibold text-slate-200">3D model není k dispozici</p>
      <p>Pro tento prvek zatím nemáme motion-capture záznam. Kroky a 2D animace fungují i bez něj.</p>
    </div>

    <template v-else>
      <SkeletonCanvas :clip="effectiveClip" :current-frame="currentFrame" :reset-signal="resetSignal" />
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

    <div v-if="!loading" class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-xs text-slate-300">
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
          class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 font-medium text-slate-200 transition hover:border-sky-500 hover:text-white"
          @click="triggerFileUpload"
        >
          Nahrát vlastní 3D JSON (FS-Jump3D / H36M)
        </button>
        <button
          v-if="customClip"
          type="button"
          class="rounded-lg border border-amber-600/60 bg-amber-950/50 px-2.5 py-1 font-medium text-amber-200 transition hover:bg-amber-900/60"
          @click="restoreDefaultClip"
        >
          Obnovit výchozí model
        </button>
      </div>
      <span v-if="effectiveClip" class="text-[11px] text-slate-400">
        Zdroj: {{ effectiveClip.source }}
      </span>
    </div>
  </section>
</template>
