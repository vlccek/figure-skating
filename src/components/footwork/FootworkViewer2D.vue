<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'

import type { FootworkAnimation } from '@/types'
import { findActivePhase, mirrorFootworkAnimation } from '@/utils/footworkMath'

import FootworkControls from './FootworkControls.vue'
import IceTraceSvg from './IceTraceSvg.vue'

/**
 * Interactive offline 2D SVG footwork player. Owns playback timing (`rAF`),
 * slow-motion speed, L/R mirroring for CW/CCW skaters, phase jumping, and
 * emits progress, playback, and mirror state changes.
 */
const props = withDefaults(
  defineProps<{
    animation: FootworkAnimation | null
    initialSpeed?: number
    initialMirrored?: boolean
  }>(),
  {
    initialSpeed: 1,
    initialMirrored: false,
  },
)

const emit = defineEmits<{
  'progress-change': [t: number]
  'playback-change': [isPlaying: boolean]
  'mirror-change': [mirrored: boolean]
}>()

const isPlaying = ref(false)
const speed = ref(props.initialSpeed)
const mirrored = ref(props.initialMirrored)
const progress = ref(0)

const displayedAnimation = computed<FootworkAnimation | null>(() => {
  if (!props.animation) return null
  return mirrored.value ? mirrorFootworkAnimation(props.animation) : props.animation
})

const activePhase = computed(() => {
  if (!displayedAnimation.value) return null
  return findActivePhase(displayedAnimation.value.phases, progress.value)
})

let rafId: number | null = null
let lastTimestamp: number | null = null

function stopClock(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  lastTimestamp = null
}

function setPlaying(next: boolean): void {
  if (isPlaying.value === next) return
  isPlaying.value = next
  emit('playback-change', next)
}

function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0
  return Math.min(Math.max(t, 0), 1)
}

function tick(timestamp: number): void {
  const anim = props.animation
  if (!anim || !isPlaying.value) {
    rafId = null
    return
  }

  const deltaSeconds =
    lastTimestamp === null ? 0 : Math.min(Math.max((timestamp - lastTimestamp) / 1000, 0), 0.1)
  lastTimestamp = timestamp

  const duration = anim.durationSec > 0 && Number.isFinite(anim.durationSec) ? anim.durationSec : 1
  const next = progress.value + (deltaSeconds * speed.value) / duration

  if (next >= 1) {
    if (anim.loop) {
      progress.value = next % 1
    } else {
      progress.value = 1
      setPlaying(false)
      return
    }
  } else {
    progress.value = next
  }

  rafId = requestAnimationFrame(tick)
}

watch(isPlaying, (playing) => {
  stopClock()
  if (playing && props.animation) {
    rafId = requestAnimationFrame(tick)
  }
})

watch(progress, (t) => {
  emit('progress-change', t)
})

watch(
  () => props.animation?.trickId,
  () => {
    stopClock()
    setPlaying(false)
    progress.value = 0
  },
)

onUnmounted(() => {
  stopClock()
})

function handleTogglePlay(): void {
  if (!props.animation) return
  if (!isPlaying.value && !props.animation.loop && progress.value >= 1) {
    progress.value = 0
  }
  setPlaying(!isPlaying.value)
}

function handleSetSpeed(nextSpeed: number): void {
  if (!Number.isFinite(nextSpeed) || nextSpeed <= 0) return
  speed.value = nextSpeed
}

function handleSeek(t: number): void {
  if (!props.animation) return
  progress.value = clamp01(t)
}

function handleToggleMirror(): void {
  mirrored.value = !mirrored.value
  emit('mirror-change', mirrored.value)
}

function handleReset(): void {
  stopClock()
  setPlaying(false)
  progress.value = 0
}
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div
      v-if="!displayedAnimation"
      data-empty-state
      class="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center"
    >
      <p class="text-sm font-medium text-slate-700">
        Pro tento prvek zatím není k dispozici 2D animace práce nohou.
      </p>
      <p class="mt-1 text-xs text-slate-500">
        Vyber prvek z kurikula se záznamem stop bruslí.
      </p>
    </div>

    <template v-else>
      <header class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-base font-semibold text-slate-900">
            {{ displayedAnimation.title }}
          </h3>
          <p v-if="displayedAnimation.notes" class="mt-0.5 text-xs text-slate-500">
            {{ displayedAnimation.notes }}
          </p>
        </div>
        <span
          v-if="mirrored"
          class="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800"
        >
          Zrcadleno (L/P)
        </span>
      </header>

      <IceTraceSvg
        :animation="displayedAnimation"
        :progress="progress"
        :mirrored="mirrored"
      />

      <FootworkControls
        :is-playing="isPlaying"
        :progress="progress"
        :speed="speed"
        :mirrored="mirrored"
        :phases="displayedAnimation.phases"
        :active-phase="activePhase"
        :duration-sec="displayedAnimation.durationSec"
        @toggle-play="handleTogglePlay"
        @set-speed="handleSetSpeed"
        @seek="handleSeek"
        @toggle-mirror="handleToggleMirror"
        @reset="handleReset"
      />
    </template>
  </section>
</template>
