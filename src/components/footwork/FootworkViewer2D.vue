<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'

import type { FootworkAnimation } from '@/types'
import {
  airborneRotationDeg,
  canFollowAnimation,
  findActivePhase,
  findActivePhaseIndex,
  interpolateFootPose,
  mirrorFootworkAnimation,
} from '@/utils/footworkMath'

import FootStatusPanel from './FootStatusPanel.vue'
import FootworkControls from './FootworkControls.vue'
import FootworkLegend from './FootworkLegend.vue'
import IceTraceSvg from './IceTraceSvg.vue'

/**
 * Interactive offline 2D footwork player. Owns playback timing (`rAF`), slow motion,
 * L/R mirroring, phase stepping (buttons, keyboard, optional pause after each phase),
 * camera mode (follow the skater / whole pattern) and the body overlay; shows the
 * plain-language status of both skates. Emits progress, playback and mirror changes.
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
const cameraMode = ref<'follow' | 'full'>('follow')
const showBody = ref(true)
const pauseAfterPhase = ref(false)
const legendOpen = ref(false)

const displayedAnimation = computed<FootworkAnimation | null>(() => {
  if (!props.animation) return null
  return mirrored.value ? mirrorFootworkAnimation(props.animation) : props.animation
})

const canFollow = computed(() =>
  displayedAnimation.value ? canFollowAnimation(displayedAnimation.value) : false,
)
const hasBody = computed(() => (displayedAnimation.value?.body?.length ?? 0) > 0)

const activePhase = computed(() => {
  if (!displayedAnimation.value) return null
  return findActivePhase(displayedAnimation.value.phases, progress.value)
})

const leftPose = computed(() =>
  interpolateFootPose(displayedAnimation.value?.leftFoot ?? [], progress.value),
)
const rightPose = computed(() =>
  interpolateFootPose(displayedAnimation.value?.rightFoot ?? [], progress.value),
)
const airRotation = computed(() =>
  displayedAnimation.value ? airborneRotationDeg(displayedAnimation.value, progress.value) : null,
)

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
  const current = progress.value
  const next = current + (deltaSeconds * speed.value) / duration

  if (pauseAfterPhase.value) {
    const phase = findActivePhase(anim.phases, current)
    if (phase && phase.endT < 1 && current < phase.endT && next >= phase.endT) {
      progress.value = phase.endT
      setPlaying(false)
      return
    }
  }

  if (next >= 1) {
    if (anim.loop && !pauseAfterPhase.value) {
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
  if (!isPlaying.value && progress.value >= 1) {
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

function handleNextPhase(): void {
  const anim = displayedAnimation.value
  if (!anim || anim.phases.length === 0) return
  setPlaying(false)
  const idx = findActivePhaseIndex(anim.phases, progress.value)
  const next = anim.phases[idx + 1]
  progress.value = next ? next.startT : 1
}

function handlePrevPhase(): void {
  const anim = displayedAnimation.value
  if (!anim || anim.phases.length === 0) return
  setPlaying(false)
  const idx = findActivePhaseIndex(anim.phases, progress.value)
  const current = anim.phases[idx]
  if (current && progress.value - current.startT > 0.02) {
    progress.value = current.startT
    return
  }
  const prev = anim.phases[Math.max(0, idx - 1)]
  progress.value = prev ? prev.startT : 0
}

function stepFrames(direction: 1 | -1): void {
  const anim = props.animation
  if (!anim) return
  setPlaying(false)
  const duration = anim.durationSec > 0 ? anim.durationSec : 1
  progress.value = clamp01(progress.value + direction * (1 / 30) / duration)
}

function handleKeydown(event: KeyboardEvent): void {
  if (!props.animation) return
  const target = event.target as HTMLElement | null
  if (target && target.tagName === 'INPUT') return
  switch (event.key) {
    case ' ':
    case 'k':
      event.preventDefault()
      handleTogglePlay()
      break
    case 'ArrowRight':
      event.preventDefault()
      handleNextPhase()
      break
    case 'ArrowLeft':
      event.preventDefault()
      handlePrevPhase()
      break
    case '.':
      stepFrames(1)
      break
    case ',':
      stepFrames(-1)
      break
    default:
      break
  }
}
</script>

<template>
  <section
    class="rounded-3xl border border-slate-200/80 bg-white/95 p-4 shadow-md shadow-slate-900/5 outline-none backdrop-blur-sm focus-visible:ring-2 focus-visible:ring-sky-500 sm:p-5"
    tabindex="0"
    aria-label="Přehrávač animace práce nohou (mezerník = přehrát, šipky = fáze)"
    @keydown="handleKeydown"
  >
    <div
      v-if="!displayedAnimation"
      data-empty-state
      class="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-6 py-10 text-center"
    >
      <p class="font-display text-sm font-semibold text-slate-700">
        Pro tento prvek zatím není k dispozici 2D animace práce nohou.
      </p>
      <p class="mt-1 text-xs text-slate-500">
        Vyber prvek z kurikula se záznamem stop bruslí.
      </p>
    </div>

    <template v-else>
      <header class="mb-3.5 flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          <h3 class="font-display text-base font-bold text-slate-900 sm:text-lg">
            {{ displayedAnimation.title }}
          </h3>
          <p v-if="displayedAnimation.notes" class="mt-0.5 text-xs leading-relaxed text-slate-500">
            {{ displayedAnimation.notes }}
          </p>
        </div>
        <span
          v-if="mirrored"
          class="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800 ring-1 ring-sky-200"
        >
          Zrcadleno (L/P)
        </span>
      </header>

      <!-- View options -->
      <div class="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <div
          v-if="canFollow"
          class="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-100/80 p-0.5"
          role="group"
          aria-label="Pohled kamery"
        >
          <button
            type="button"
            data-camera="follow"
            class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition"
            :class="cameraMode === 'follow' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
            :aria-pressed="cameraMode === 'follow'"
            @click="cameraMode = 'follow'"
          >
            <span
              class="h-2 w-2 rounded-full"
              :class="cameraMode === 'follow' ? 'bg-sky-400' : 'bg-slate-400'"
              aria-hidden="true"
            />
            <span>Sledovat bruslaře</span>
          </button>
          <button
            type="button"
            data-camera="full"
            class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition"
            :class="cameraMode === 'full' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
            :aria-pressed="cameraMode === 'full'"
            @click="cameraMode = 'full'"
          >
            <span
              class="h-2 w-2 rounded-sm border"
              :class="cameraMode === 'full' ? 'border-sky-400' : 'border-slate-400'"
              aria-hidden="true"
            />
            <span>Celá dráha</span>
          </button>
        </div>

        <label
          v-if="hasBody"
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-sm transition hover:border-slate-300"
        >
          <input v-model="showBody" type="checkbox" data-toggle="body" class="accent-sky-600" />
          Zobrazit tělo
        </label>

        <label
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-sm transition hover:border-slate-300"
          title="Přehrávání se zastaví na konci každé fáze, abys stihl/a číst instrukci"
        >
          <input v-model="pauseAfterPhase" type="checkbox" data-toggle="pause-after-phase" class="accent-sky-600" />
          Zastavit po každé fázi
        </label>
      </div>

      <div class="overflow-hidden rounded-2xl border border-sky-200/70 shadow-inner">
        <IceTraceSvg
          :animation="displayedAnimation"
          :progress="progress"
          :mirrored="mirrored"
          :camera="cameraMode"
          :show-body="showBody"
        />
      </div>

      <div class="mt-4 space-y-3.5">
        <FootStatusPanel :left="leftPose" :right="rightPose" :air-rotation-deg="airRotation" />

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
          @prev-phase="handlePrevPhase"
          @next-phase="handleNextPhase"
        />

        <div class="rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2.5">
          <button
            type="button"
            class="flex w-full items-center gap-2 text-left text-xs font-semibold text-slate-700 transition hover:text-sky-700"
            data-toggle="legend"
            :aria-expanded="legendOpen"
            aria-controls="footwork-legend"
            @click="legendOpen = !legendOpen"
          >
            <svg
              viewBox="0 0 16 16"
              class="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-200"
              :class="legendOpen ? 'rotate-90' : ''"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M6 4l5 4-5 4V4Z" />
            </svg>
            <span>Legenda a ovládání</span>
          </button>
          <div v-if="legendOpen" id="footwork-legend" class="mt-2.5 space-y-2.5 border-t border-slate-200/70 pt-2.5">
            <FootworkLegend :show-body="hasBody && showBody" />
            <p class="text-xs leading-relaxed text-slate-500">
              Klávesy: <kbd class="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 shadow-sm">mezerník</kbd> přehrát/pozastavit,
              <kbd class="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 shadow-sm">←</kbd>/<kbd class="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 shadow-sm">→</kbd> předchozí/další fáze,
              <kbd class="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 shadow-sm">,</kbd>/<kbd class="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 shadow-sm">.</kbd> krok po snímku.
              Pohled je shora<template v-if="displayedAnimation.unitCm">, čtverce mřížky mají 1 × 1 m</template>.
            </p>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
