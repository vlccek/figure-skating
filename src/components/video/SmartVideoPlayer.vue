<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import type { VideoSegment } from '@/types'

import { useYouTubePlayer } from '@/composables/useYouTubePlayer'

import ChapterList from './ChapterList.vue'
import LoopControls from './LoopControls.vue'

/**
 * Smart YouTube player for trick video chapters:
 * – skips the intro by seeking straight to `segment.startSec`,
 * – guards `segment.endSec` (stops or A-B loops back),
 * – switches chapters without replaying unrelated intros,
 * – shows a clean offline placeholder when `isOnline === false` and never
 *   loads the external IFrame API script in that state.
 */
const props = withDefaults(
  defineProps<{
    segments: VideoSegment[]
    initialSegmentId?: string
    isOnline?: boolean
  }>(),
  {
    initialSegmentId: undefined,
    isOnline: true,
  },
)

const emit = defineEmits<{
  'segment-change': [segment: VideoSegment]
  'loop-change': [enabled: boolean]
  'player-error': [message: string]
}>()

const container = ref<HTMLElement | null>(null)

function buildFallbackSegment(): VideoSegment {
  return {
    id: '',
    youtubeId: '',
    title: '',
    label: '',
    startSec: 0,
    endSec: 0,
    type: 'demo',
  };
}

function resolveInitialSegment(segments: VideoSegment[], initialSegmentId?: string): VideoSegment {
  return (
    (initialSegmentId
      ? segments.find((segment) => segment.id === initialSegmentId)
      : undefined) ??
    segments[0] ??
    buildFallbackSegment()
  )
}

// Writable ref owned by the player composable; mirrors the selected chapter.
const activeSegment = ref<VideoSegment>(
  resolveInitialSegment(props.segments, props.initialSegmentId),
)
const activeSegmentId = ref(activeSegment.value.id)

const loopEnabled = ref(activeSegment.value.type === 'slowmo')
const playbackRate = ref(activeSegment.value.defaultPlaybackRate ?? 1)

const youtube = useYouTubePlayer({
  container,
  segment: activeSegment,
  loopEnabled,
  playbackRate,
  onSegmentEnd: () => {
    // Segment finished without a loop: stop cleanly, keep the chapter active.
  },
  onError: (message) => emit('player-error', message),
})

const hasSegments = computed(() => props.segments.length > 0)

onMounted(() => {
  // The container element only exists after mount; `initialize` needs it.
  if (props.isOnline && hasSegments.value && !youtube.ready.value) {
    void youtube.initialize()
  }
})

watch(
  () => props.isOnline,
  (online) => {
    if (!online) {
      youtube.destroy()
      return
    }
    if (hasSegments.value && !youtube.ready.value) {
      void youtube.initialize()
    }
  },
  { flush: 'post' },
)

watch(
  [() => props.segments, () => props.initialSegmentId],
  ([nextSegments, nextInitialId]) => {
    const next = resolveInitialSegment(nextSegments, nextInitialId)
    activeSegment.value = next
    activeSegmentId.value = next.id
    loopEnabled.value = next.type === 'slowmo'
    playbackRate.value = next.defaultPlaybackRate ?? 1

    if (nextSegments.length === 0) {
      youtube.destroy()
      return
    }
    if (!props.isOnline) {
      return
    }
    if (youtube.ready.value) {
      youtube.playSegment(next)
    } else {
      void youtube.initialize()
    }
  },
  { flush: 'post' },
)

function selectSegment(segment: VideoSegment): void {
  activeSegmentId.value = segment.id
  activeSegment.value = segment
  playbackRate.value = segment.defaultPlaybackRate ?? 1
  youtube.playSegment(segment)
  emit('segment-change', segment)
}

function setLoop(enabled: boolean): void {
  youtube.setLoop(enabled)
  emit('loop-change', enabled)
}

function setRate(rate: number): void {
  playbackRate.value = rate
  youtube.applyPlaybackRate()
}

function restart(): void {
  youtube.restartSegment()
}
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Video prvku">
    <div v-if="!hasSegments" class="py-8 text-center text-sm text-slate-500">
      Pro tento prvek zatím nejsou přidané video kapitoly.
    </div>

    <template v-else-if="!isOnline">
      <div class="flex flex-col items-center gap-2 rounded-xl bg-amber-50 p-8 text-center text-amber-900">
        <p class="text-lg font-semibold">📦 Offline režim – video není dostupné</p>
        <p class="text-sm">
          YouTube video vyžaduje internetové připojení. Kroky, tipy, poznámky i 3D model fungují i offline.
        </p>
      </div>
    </template>

    <template v-else>
      <div
        v-if="youtube.error.value"
        class="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        role="alert"
      >
        <p class="font-semibold">Video se nepodařilo přehrát</p>
        <p class="mt-0.5">{{ youtube.error.value }}</p>
      </div>
      <div class="aspect-video w-full overflow-hidden rounded-xl bg-slate-900">
        <div ref="container" class="h-full w-full" role="region" aria-label="Přehrávač YouTube videa"></div>
      </div>
      <div class="mt-4">
        <LoopControls
          :segment="activeSegment"
          :loop-enabled="loopEnabled"
          :playback-rate="playbackRate"
          @set-loop="setLoop"
          @set-rate="setRate"
          @restart="restart"
        />
      </div>
      <div class="mt-4">
        <ChapterList
          :segments="segments"
          :active-segment-id="activeSegmentId"
          @select="selectSegment"
        />
      </div>
    </template>
  </section>
</template>
