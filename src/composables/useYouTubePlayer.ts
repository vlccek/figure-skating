import { onUnmounted, readonly, ref } from 'vue'
import type { Ref } from 'vue'

import type { VideoSegment } from '@/types'

/**
 * Minimal typings for the YouTube IFrame Player API surface used here.
 * Declared locally on purpose (T05 must not touch `src/vite-env.d.ts`).
 */
interface YTPlayer {
  seekTo(seconds: number, allowSeekAhead: boolean): void
  playVideo(): void
  pauseVideo(): void
  destroy(): void
  loadVideoById(options: { videoId: string; startSeconds: number }): void
  setPlaybackRate(rate: number): void
  getCurrentTime(): number
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    config: {
      videoId: string
      host?: string
      playerVars?: Record<string, unknown>
      events?: {
        onReady?: (event: { target: YTPlayer }) => void
        onError?: (event: { data: number }) => void
      },
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

const IFRAME_API_URL = 'https://www.youtube.com/iframe_api'

let apiLoaderPromise: Promise<void> | null = null

/**
 * Loads the YouTube IFrame API script at most once per page and returns a
 * shared promise resolved as soon as `window.YT.Player` is available.
 */
export function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window !== 'undefined' && window.YT?.Player) {
    return Promise.resolve()
  }
  if (apiLoaderPromise) return apiLoaderPromise

  apiLoaderPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${IFRAME_API_URL}"]`)
    const script = existing ?? document.createElement('script')
    if (!existing) {
      script.src = IFRAME_API_URL
      script.async = true
      document.head.appendChild(script)
    }
    window.onYouTubeIframeAPIReady = () => resolve()
    script.addEventListener('error', () => {
      apiLoaderPromise = null
      reject(new Error('YouTube IFrame API se nepodařilo načíst.'))
    })
  })
  return apiLoaderPromise
}

/** Test-only helper: forgets the shared loader state between tests. */
export function resetYouTubeApiLoaderForTests(): void {
  apiLoaderPromise = null
}

/** Player errors reported to the UI as plain Czech messages. */
const YOUTUBE_ERROR_MESSAGES: Record<number, string> = {
  2: 'Video obsahuje neplatný identifikátor.',
  5: 'Přehrávač HTML5 tento obsah nepodporuje.',
  100: 'Video neexistuje nebo bylo smazáno.',
  101: 'Autor videa nepovoluje přehrávání v vloženém přehrávači.',
  150: 'Autor videa nepovoluje přehrávání v vloženém přehrávači.',
}

export interface UseYouTubePlayerOptions {
  /** Root element the iframe player is mounted into. */
  container: Ref<HTMLElement | null>
  /** Active segment (chapter). */
  segment: Ref<VideoSegment>
  /** Whether A-B looping is enabled. */
  loopEnabled: Ref<boolean>
  /** Playback rate applied to the player. */
  playbackRate: Ref<number>
  /** Called when the segment end is reached (after loop handling). */
  onSegmentEnd?: () => void
  /** Called with a human-readable message when the player fails. */
  onError?: (message: string) => void
}

export interface UseYouTubePlayerReturn {
  /** Resolves when the player is ready; `null` while initializing. */
  ready: Readonly<Ref<boolean>>
  /** Creates (or re-creates) the player for the current segment. */
  initialize: () => Promise<void>
  /** Switches to another segment without playing unrelated intros. */
  playSegment: (segment: VideoSegment) => void
  /** Seeks back to the start of the active segment. */
  restartSegment: () => void
  /** Starts a 100 ms supervision interval for the A-B loop / end guard. */
  startPlaybackWatch: () => void
  /** Stops the supervision interval. */
  stopPlaybackWatch: () => void
  /** Applies the current playback rate to a live player. */
  applyPlaybackRate: () => void
  /** Destroys the player and all timers (called automatically on unmount). */
  destroy: () => void
}

/**
 * Thin, well-typed wrapper over the YouTube IFrame Player API implementing:
 * – intro skipping (`seekTo(segment.startSec)` right after `onReady`),
 * – end-of-segment guarding (`endSec`) with optional A-B loop,
 * – chapter switching (same video → seek, different video → `loadVideoById`),
 * – playback rate control and full lifecycle cleanup.
 */
export function useYouTubePlayer(options: UseYouTubePlayerOptions): UseYouTubePlayerReturn {
  const ready = ref(false)
  let player: YTPlayer | null = null
  let watchInterval: ReturnType<typeof setInterval> | null = null
  /** Video id currently loaded in the player (may differ from `segment.value` mid-update). */
  let currentVideoId: string | null = null

  const { container, segment, loopEnabled, playbackRate, onSegmentEnd, onError } = options

  function reportError(message: string): void {
    onError?.(message)
  }

  function handlePlayerError(data: number): void {
    reportError(YOUTUBE_ERROR_MESSAGES[data] ?? 'Video nelze přehrát (neznámá chyba přehrávače).')
  }

  async function initialize(): Promise<void> {
    if (!container.value) return
    destroy()
    try {
      await loadYouTubeIframeApi()
    } catch (error) {
      reportError(error instanceof Error ? error.message : 'YouTube IFrame API se nepodařilo načíst.')
      return
    }
    const YT = window.YT
    if (!YT?.Player || !container.value) return
    const current = segment.value
    currentVideoId = current.youtubeId
    player = new YT.Player(container.value, {
      videoId: current.youtubeId,
      playerVars: {
        start: Math.floor(current.startSec),
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
      },
      events: {
        onReady: (event) => {
          // Exact seek supports fractional start seconds.
          event.target.seekTo(current.startSec, true)
          event.target.setPlaybackRate(playbackRate.value)
          event.target.playVideo()
          ready.value = true
          startPlaybackWatch()
        },
        onError: (event) => handlePlayerError(event.data),
      },
    })
  }

  function playSegment(next: VideoSegment): void {
    segment.value = next
    if (!player) return
    if (next.youtubeId === currentVideoId) {
      player.seekTo(next.startSec, true)
      player.setPlaybackRate(playbackRate.value)
      player.playVideo()
    } else {
      player.loadVideoById({ videoId: next.youtubeId, startSeconds: next.startSec })
      player.setPlaybackRate(playbackRate.value)
      player.playVideo()
      currentVideoId = next.youtubeId
    }
    // The end guard may have stopped itself after a previous segment ended.
    startPlaybackWatch()
  }

  function restartSegment(): void {
    player?.seekTo(segment.value.startSec, true)
    player?.playVideo()
    startPlaybackWatch()
  }

  /** Applies the current playback rate to a live player. */
  function applyPlaybackRate(): void {
    player?.setPlaybackRate(playbackRate.value)
  }

  function checkPlaybackTime(): void {
    if (!player) return
    const current = segment.value
    if (player.getCurrentTime() < current.endSec) return
    if (loopEnabled.value) {
      player.seekTo(current.startSec, true)
      player.playVideo()
      return
    }
    player.pauseVideo()
    stopPlaybackWatch()
    onSegmentEnd?.()
  }

  function startPlaybackWatch(): void {
    stopPlaybackWatch()
    watchInterval = setInterval(checkPlaybackTime, 100)
  }

  function stopPlaybackWatch(): void {
    if (watchInterval !== null) {
      clearInterval(watchInterval)
      watchInterval = null
    }
  }

  function destroy(): void {
    stopPlaybackWatch()
    if (player) {
      try {
        player.destroy()
      } catch {
        // Player may already be gone (e.g. iframe removed by the framework).
      }
      player = null
    }
    currentVideoId = null
    ready.value = false
  }

  onUnmounted(destroy)

  return {
    ready: readonly(ready),
    initialize,
    playSegment,
    restartSegment,
    startPlaybackWatch,
    stopPlaybackWatch,
    applyPlaybackRate,
    destroy,
  }
}
