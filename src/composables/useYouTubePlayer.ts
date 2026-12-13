import { onUnmounted, readonly, ref, watch } from 'vue'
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
  PlayerState?: {
    PLAYING?: number
  }
  Player: new (
    element: HTMLElement | string,
    config: {
      videoId: string
      host?: string
      playerVars?: Record<string, unknown>
      events?: {
        onReady?: (event: { target: YTPlayer }) => void
        onStateChange?: (event: { target: YTPlayer; data: number }) => void
        onError?: (event: { data: number }) => void
      }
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
const PENDING_SEEK_GRACE_MS = 250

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
    script.addEventListener(
      'error',
      () => {
        apiLoaderPromise = null
        script.remove()
        reject(new Error('YouTube IFrame API se nepodařilo načíst.'))
      },
      { once: true },
    )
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
  101: 'Autor videa nepovoluje přehrávání ve vloženém přehrávači.',
  150: 'Autor videa nepovoluje přehrávání ve vloženém přehrávači.',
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
  /** Whether the underlying YT.Player has finished initializing (`onReady` fired). */
  ready: Readonly<Ref<boolean>>
  /** Human-readable Czech error message when loading or playback fails, or `null`. */
  error: Readonly<Ref<string | null>>
  /** Creates (or re-creates) the player for the current segment. */
  initialize: () => Promise<void>
  /** Switches to another segment without playing unrelated intros. */
  playSegment: (segment: VideoSegment) => void
  /** Seeks back to the start of the active segment. */
  restartSegment: () => void
  /** Updates A-B loop state and resumes playback watch if needed. */
  setLoop: (enabled: boolean) => void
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
  const error = ref<string | null>(null)
  let player: YTPlayer | null = null
  let watchInterval: ReturnType<typeof setInterval> | null = null
  /** Video id currently loaded in the player (may differ from `segment.value` mid-update). */
  let currentVideoId: string | null = null
  /** Monotonic token invalidating stale async initializations or late player callbacks. */
  let initToken = 0
  /** Timestamp until which stale `getCurrentTime() >= endSec` values after a seek are ignored. */
  let pendingSeekUntil = 0

  const { container, segment, loopEnabled, playbackRate, onSegmentEnd, onError } = options

  function markPendingSeek(): void {
    pendingSeekUntil = Date.now() + PENDING_SEEK_GRACE_MS
  }

  function reportError(message: string): void {
    error.value = message
    onError?.(message)
  }

  function handlePlayerError(data: number): void {
    reportError(YOUTUBE_ERROR_MESSAGES[data] ?? 'Video nelze přehrát (neznámá chyba přehrávače).')
  }

  async function initialize(): Promise<void> {
    if (!container.value) return
    destroy()
    const token = ++initToken
    try {
      await loadYouTubeIframeApi()
    } catch (err) {
      if (token !== initToken) return
      reportError(err instanceof Error ? err.message : 'YouTube IFrame API se nepodařilo načíst.')
      return
    }
    if (token !== initToken) return
    const YT = window.YT
    if (!YT?.Player || !container.value) return

    // Real YT.Player replaces its target DOM element with an <iframe>; mount on a disposable child.
    container.value.replaceChildren()
    const mountTarget = document.createElement('div')
    mountTarget.className = 'h-full w-full'
    container.value.appendChild(mountTarget)

    const initialSegment = segment.value
    let loadedVideoId = initialSegment.youtubeId
    currentVideoId = loadedVideoId

    player = new YT.Player(mountTarget, {
      videoId: loadedVideoId,
      playerVars: {
        start: Math.floor(initialSegment.startSec),
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
      },
      events: {
        onReady: (event) => {
          if (token !== initToken) return
          const active = segment.value
          markPendingSeek()
          if (active.youtubeId !== loadedVideoId) {
            event.target.loadVideoById({ videoId: active.youtubeId, startSeconds: active.startSec })
            loadedVideoId = active.youtubeId
          } else {
            // Exact seek supports fractional start seconds.
            event.target.seekTo(active.startSec, true)
          }
          currentVideoId = active.youtubeId
          event.target.setPlaybackRate(playbackRate.value)
          event.target.playVideo()
          ready.value = true
          startPlaybackWatch()
        },
        onStateChange: (event) => {
          if (token !== initToken) return
          const playingState = window.YT?.PlayerState?.PLAYING ?? 1
          if (event.data === playingState) {
            event.target.setPlaybackRate(playbackRate.value)
          }
        },
        onError: (event) => {
          if (token !== initToken) return
          handlePlayerError(event.data)
        },
      },
    })
  }

  function playSegment(next: VideoSegment): void {
    segment.value = next
    error.value = null
    if (!player || !ready.value) return
    markPendingSeek()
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
    if (!player || !ready.value) return
    error.value = null
    markPendingSeek()
    player.seekTo(segment.value.startSec, true)
    player.playVideo()
    startPlaybackWatch()
  }

  function resumeLoopWatchIfNeeded(): void {
    if (!player || !ready.value || !loopEnabled.value) return
    if (watchInterval !== null) return
    if (Date.now() >= pendingSeekUntil && player.getCurrentTime() >= segment.value.endSec) {
      restartSegment()
      return
    }
    startPlaybackWatch()
  }

  function setLoop(enabled: boolean): void {
    loopEnabled.value = enabled
    if (enabled) {
      resumeLoopWatchIfNeeded()
    }
  }

  watch(loopEnabled, (enabled) => {
    if (enabled) {
      resumeLoopWatchIfNeeded()
    }
  })

  /** Applies the current playback rate to a live player. */
  function applyPlaybackRate(): void {
    if (!player || !ready.value) return
    player.setPlaybackRate(playbackRate.value)
  }

  function checkPlaybackTime(): void {
    if (!player || !ready.value) return
    const current = segment.value
    if (player.getCurrentTime() < current.endSec) {
      pendingSeekUntil = 0
      return
    }
    if (Date.now() < pendingSeekUntil) return
    if (loopEnabled.value) {
      markPendingSeek()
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
    initToken += 1
    pendingSeekUntil = 0
    stopPlaybackWatch()
    if (player) {
      try {
        player.destroy()
      } catch {
        // Player may already be gone (e.g. iframe removed by the framework).
      }
      player = null
    }
    if (container.value) {
      container.value.replaceChildren()
    }
    currentVideoId = null
    ready.value = false
    error.value = null
  }

  onUnmounted(destroy)

  return {
    ready: readonly(ready),
    error: readonly(error),
    initialize,
    playSegment,
    restartSegment,
    setLoop,
    startPlaybackWatch,
    stopPlaybackWatch,
    applyPlaybackRate,
    destroy,
  }
}
