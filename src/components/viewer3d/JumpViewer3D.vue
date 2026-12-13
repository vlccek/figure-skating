<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'

import type { MocapClip } from '@/types'

import MocapControls from './MocapControls.vue'
import SkeletonCanvas from './SkeletonCanvas.vue'

/**
 * Interactive 3D skeleton viewer for a normalized mocap clip. Owns the
 * playback clock (rAF-driven, respects `fps` and the selected speed), the
 * play/pause + stepping state and clean loading/error/empty states.
 * Rendering itself lives in `SkeletonCanvas` (WebGL), controls in
 * `MocapControls` (pure presentational).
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

const totalFrames = computed(() => props.clip?.frames.length ?? 0)
const lastFrameIndex = computed(() => Math.max(totalFrames.value - 1, 0))
const displayFrameIndex = computed(() => Math.round(currentFrame.value))

let rafId: number | null = null
let lastTimestamp = 0

function stopClock(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

function tick(timestamp: number): void {
  const clip = props.clip
  if (!clip || !isPlaying.value) {
    rafId = null
    return
  }
  const deltaSeconds = lastTimestamp === 0 ? 0 : (timestamp - lastTimestamp) / 1000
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
  lastTimestamp = 0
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
  if (!props.clip) return
  setPlaying(false)
  const next = Math.min(Math.max(currentFrame.value + delta, 0), lastFrameIndex.value)
  currentFrame.value = next
}

function handleSeek(frame: number): void {
  if (!props.clip) return
  setPlaying(false)
  currentFrame.value = Math.min(Math.max(frame, 0), lastFrameIndex.value)
}

function handleJump(frame: number): void {
  if (!props.clip) return
  handleSeek(frame)
  setPlaying(true)
}

function handleReset(): void {
  stopClock()
  setPlaying(false)
  currentFrame.value = 0
  resetSignal.value += 1
}
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-slate-900 p-3 shadow-sm" aria-label="3D model prvku">
    <div v-if="loading" class="flex h-72 items-center justify-center text-sm text-slate-300">
      Načítám 3D model…
    </div>

    <div v-else-if="error" class="flex h-72 flex-col items-center justify-center gap-2 text-center text-sm text-rose-300">
      <p class="text-base font-semibold">3D model se nepodařilo načíst</p>
      <p>{{ error }}</p>
    </div>

    <div v-else-if="!clip" class="flex h-72 flex-col items-center justify-center gap-1 text-center text-sm text-slate-400">
      <p class="text-base font-semibold text-slate-200">3D model není k dispozici</p>
      <p>Pro tento prvek zatím nemáme motion-capture záznam. Videa a kroky níže fungují i bez něj.</p>
    </div>

    <template v-else>
      <SkeletonCanvas :clip="clip" :current-frame="currentFrame" :reset-signal="resetSignal" />
      <MocapControls
        :is-playing="isPlaying"
        :current-frame="currentFrame"
        :total-frames="totalFrames"
        :speed="speed"
        :fps="clip.fps"
        :key-events="clip.keyEvents"
        @toggle-play="handleTogglePlay"
        @set-speed="speed = $event"
        @step="handleStep"
        @seek="handleSeek"
        @jump="handleJump"
        @reset="handleReset"
      />
    </template>
  </section>
</template>
