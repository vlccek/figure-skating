import { mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import type { Ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetYouTubeApiLoaderForTests, useYouTubePlayer } from '../useYouTubePlayer'

import type { VideoSegment } from '@/types'

interface FakeCall {
  readonly method: string
  readonly args: unknown[]
}

class FakePlayer {
  static instances: FakePlayer[] = []
  static autoReady = true

  calls: FakeCall[] = []
  element: HTMLElement | string
  config: {
    videoId: string
    playerVars?: Record<string, unknown>
    events?: {
      onReady?: (event: { target: FakePlayer }) => void
      onStateChange?: (event: { target: FakePlayer; data: number }) => void
      onError?: (event: { data: number }) => void
    },
  }

  constructor(
    element: HTMLElement | string,
    config: ConstructorParameters<NonNullable<typeof window.YT>['Player']>[1],
  ) {
    this.element = element
    this.config = config
    FakePlayer.instances.push(this)
    if (FakePlayer.autoReady) {
      // The real API fires onReady once the iframe is initialized.
      config.events?.onReady?.({ target: this })
    }
  }

  record(method: string, args: unknown[]): void {
    this.calls.push({ method, args })
  }

  seekTo(seconds: number, allowSeekAhead: boolean): void {
    this.record('seekTo', [seconds, allowSeekAhead])
  }

  playVideo(): void {
    this.record('playVideo', [])
  }

  pauseVideo(): void {
    this.record('pauseVideo', [])
  }

  destroy(): void {
    this.record('destroy', [])
  }

  loadVideoById(options: { videoId: string; startSeconds: number }): void {
    this.record('loadVideoById', [options])
  }

  setPlaybackRate(rate: number): void {
    this.record('setPlaybackRate', [rate])
  }

  getCurrentTime(): number {
    return 0
  }

  methodCalls(method: string): unknown[][] {
    return this.calls.filter((call) => call.method === method).map((call) => call.args)
  }
}

function buildSegment(overrides: Partial<VideoSegment> = {}): VideoSegment {
  return {
    id: 'seg-1',
    youtubeId: 'AAAAAAAAAAA',
    title: 'Kapitola 1',
    label: 'Ukázka',
    startSec: 12.5,
    endSec: 30,
    type: 'demo',
    ...overrides,
  }
}

function mountHost(): {
  api: ReturnType<typeof useYouTubePlayer>
  unmount: () => void
  container: HTMLElement
} {
  let api!: ReturnType<typeof useYouTubePlayer>
  let container!: HTMLElement

  const Host = defineComponent({
    setup() {
      const containerRef = ref<HTMLElement | null>(null)
      container = document.createElement('div')
      containerRef.value = container

      const segment = ref<VideoSegment>(buildSegment())
      const loopEnabled = ref(false)
      const playbackRate = ref(1)
      api = useYouTubePlayer({
        container: containerRef,
        segment,
        loopEnabled,
        playbackRate,
      })
      return () => null
    },
  })

  const wrapper = mount(Host)
  return { api, unmount: () => wrapper.unmount(), container }
}

beforeEach(() => {
  vi.useFakeTimers()
  FakePlayer.instances = []
  FakePlayer.autoReady = true
  resetYouTubeApiLoaderForTests()
  for (const script of [...document.querySelectorAll('script')]) script.remove()
  window.YT = {
    PlayerState: { PLAYING: 1 },
    Player: FakePlayer as unknown as NonNullable<typeof window.YT>['Player'],
  }
})

afterEach(() => {
  vi.useRealTimers()
  delete window.YT
  delete window.onYouTubeIframeAPIReady
})

describe('useYouTubePlayer', () => {
  it('skips the intro: seeks to startSec and applies rate on ready', async () => {
    const { api } = mountHost()
    await api.initialize()

    const player = FakePlayer.instances[0]
    expect(player).toBeDefined()
    expect(player?.config.videoId).toBe('AAAAAAAAAAA')
    expect(player?.config.playerVars?.['start']).toBe(12)
    expect(player?.methodCalls('seekTo')[0]).toEqual([12.5, true])
    expect(player?.methodCalls('playVideo').length).toBeGreaterThan(0)
    expect(api.ready.value).toBe(true)
  });

  it('loops back to startSec when the end is reached with A-B loop on', async () => {
    const onSegmentEnd = vi.fn()
    let api!: ReturnType<typeof useYouTubePlayer>
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        const containerEl = document.createElement('div')
        containerRef.value = containerEl
        const segment = ref<VideoSegment>(buildSegment())
        const loopEnabled = ref(true)
        const playbackRate = ref(1)
        api = useYouTubePlayer({ container: containerRef, segment, loopEnabled, playbackRate, onSegmentEnd })
        return () => null
      },
    }))

    await api.initialize()
    const player = FakePlayer.instances[0]
    if (!player) throw new Error('player missing')
    player.getCurrentTime = () => 31

    vi.advanceTimersByTime(350)
    const seeks = player.methodCalls('seekTo')
    expect(seeks.filter(([seconds]) => seconds === 12.5).length).toBeGreaterThanOrEqual(2)
    expect(player.methodCalls('pauseVideo')).toHaveLength(0)
    expect(onSegmentEnd).not.toHaveBeenCalled()
    // Loop keeps running after more time passes.
    const seekCount = player.methodCalls('seekTo').length
    vi.advanceTimersByTime(300)
    expect(player.methodCalls('seekTo').length).toBeGreaterThan(seekCount)
    wrapper.unmount()
  });

  it('stops at endSec without loop and clears the watch interval', async () => {
    const onSegmentEnd = vi.fn()
    let api!: ReturnType<typeof useYouTubePlayer>
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        const containerEl = document.createElement('div')
        containerRef.value = containerEl
        const segment = ref<VideoSegment>(buildSegment())
        const loopEnabled = ref(false)
        const playbackRate = ref(1)
        api = useYouTubePlayer({ container: containerRef, segment, loopEnabled, playbackRate, onSegmentEnd })
        return () => null
      },
    }))

    await api.initialize()
    const player = FakePlayer.instances[0]
    if (!player) throw new Error('player missing')
    player.getCurrentTime = () => 35

    vi.advanceTimersByTime(350)
    const pauses = player.methodCalls('pauseVideo')
    expect(pauses.length).toBeGreaterThan(0)
    expect(onSegmentEnd).toHaveBeenCalled()
    // watch interval must be stopped: no additional pauses after unpausing
    const pauseCount = pauses.length
    vi.advanceTimersByTime(500)
    expect(player.methodCalls('pauseVideo')).toHaveLength(pauseCount)
    wrapper.unmount()
  });

  it('switching chapters within the same video seeks without reloading', async () => {
    let api!: ReturnType<typeof useYouTubePlayer>
    let segmentRef!: Ref<VideoSegment>
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        const containerEl = document.createElement('div')
        containerRef.value = containerEl
        segmentRef = ref<VideoSegment>(buildSegment())
        const loopEnabled = ref(true)
        const playbackRate = ref(1)
        api = useYouTubePlayer({ container: containerRef, segment: segmentRef, loopEnabled, playbackRate })
        return () => null
      },
    }))

    await api.initialize()
    api.playSegment(buildSegment({ id: 'seg-2', startSec: 45, endSec: 60, type: 'slowmo' }))
    const player = FakePlayer.instances[0]
    expect(player?.methodCalls('loadVideoById')).toHaveLength(0)
    expect(player?.methodCalls('seekTo').at(-1)).toEqual([45, true])
    expect(player?.methodCalls('playVideo').length).toBeGreaterThanOrEqual(2)
    wrapper.unmount()
  });

  it('switching chapters to a different video calls loadVideoById with startSeconds', async () => {
    let api!: ReturnType<typeof useYouTubePlayer>
    let segmentRef!: Ref<VideoSegment>
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        const containerEl = document.createElement('div')
        containerRef.value = containerEl
        segmentRef = ref<VideoSegment>(buildSegment())
        const loopEnabled = ref(true)
        const playbackRate = ref(1)
        api = useYouTubePlayer({ container: containerRef, segment: segmentRef, loopEnabled, playbackRate })
        return () => null
      },
    }))

    await api.initialize()
    api.playSegment(buildSegment({ id: 'seg-3', youtubeId: 'BBBBBBBBBBB', startSec: 5, endSec: 20 }))
    const player = FakePlayer.instances[0]
    expect(player?.methodCalls('loadVideoById').at(-1)).toEqual([
      { videoId: 'BBBBBBBBBBB', startSeconds: 5 },
    ])
    wrapper.unmount()
  });

  it('destroy() destroys the player and unmount cleans the interval', async () => {
    const { api, unmount } = mountHost()
    await api.initialize()
    const player = FakePlayer.instances[0]
    api.destroy()
    expect(player?.methodCalls('destroy').length).toBe(1)
    expect(api.ready.value).toBe(false)

    await api.initialize()
    unmount()
    expect(FakePlayer.instances[1]?.methodCalls('destroy').length).toBe(1)
  });

  it('injects the IFrame API script only once across calls', async () => {
    const { api, unmount } = mountHost()
    await api.initialize()
    unmount()
    // Without window.YT the loader must insert exactly one script tag.
    delete window.YT
    resetYouTubeApiLoaderForTests()

    const loadPromise = import('../useYouTubePlayer').then((mod) => {
      const promise = mod.loadYouTubeIframeApi()
      // Resolve the loader the same way the YouTube script would.
      window.onYouTubeIframeAPIReady?.()
      return promise
    })
    const second = import('../useYouTubePlayer').then((mod) => mod.loadYouTubeIframeApi())
    const [a, b] = await Promise.all([loadPromise, second])
    expect(a).toBe(b)
    const scripts = document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]')
    expect(scripts.length).toBe(1)
  });

  it('mounts YT.Player onto a disposable child div inside container and clears it on destroy', async () => {
    const { api, container, unmount } = mountHost()
    await api.initialize()

    const player = FakePlayer.instances[0]
    expect(player?.element).not.toBe(container)
    expect((player?.element as HTMLElement).parentElement).toBe(container)
    expect(container.children.length).toBe(1)

    api.destroy()
    expect(container.children.length).toBe(0)
    unmount()
  });

  it('removes failed script tag on error so retries can insert a fresh script', async () => {
    delete window.YT
    resetYouTubeApiLoaderForTests()

    const { loadYouTubeIframeApi } = await import('../useYouTubePlayer')
    const firstAttempt = loadYouTubeIframeApi()
    const firstScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]')
    expect(firstScript).not.toBeNull()

    firstScript?.dispatchEvent(new Event('error'))
    await expect(firstAttempt).rejects.toThrow('YouTube IFrame API se nepodařilo načíst.')
    expect(document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]').length).toBe(0)

    const retryAttempt = loadYouTubeIframeApi()
    const retryScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]')
    expect(retryScript).not.toBeNull()
    expect(retryScript).not.toBe(firstScript)
    window.onYouTubeIframeAPIReady?.()
    await expect(retryAttempt).resolves.toBeUndefined()
  });

  it('guards playSegment, restartSegment, and applyPlaybackRate until player is ready and reads latest segment in onReady', async () => {
    FakePlayer.autoReady = false
    let api!: ReturnType<typeof useYouTubePlayer>
    let segmentRef!: Ref<VideoSegment>
    let rateRef!: Ref<number>

    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(document.createElement('div'))
        segmentRef = ref<VideoSegment>(buildSegment())
        const loopEnabled = ref(false)
        rateRef = ref(1)
        api = useYouTubePlayer({ container: containerRef, segment: segmentRef, loopEnabled, playbackRate: rateRef })
        return () => null
      },
    }))

    await api.initialize()
    const player = FakePlayer.instances[0]
    if (!player) throw new Error('player missing')
    expect(api.ready.value).toBe(false)

    const next = buildSegment({ id: 'seg-2', youtubeId: 'BBBBBBBBBBB', startSec: 20, endSec: 40 })
    rateRef.value = 0.5
    api.playSegment(next)
    api.restartSegment()
    api.applyPlaybackRate()

    // Unready player must not receive imperative calls.
    expect(player.calls).toHaveLength(0)

    // When onReady fires later, it picks up the latest segment dynamically.
    player.config.events?.onReady?.({ target: player })
    expect(api.ready.value).toBe(true)
    expect(player.methodCalls('loadVideoById')).toEqual([
      [{ videoId: 'BBBBBBBBBBB', startSeconds: 20 }],
    ])
    expect(player.methodCalls('setPlaybackRate')).toEqual([[0.5]])
    expect(player.methodCalls('playVideo')).toHaveLength(1)
    wrapper.unmount()
  });

  it('ignores stale async initialization and late callbacks after destroy()', async () => {
    delete window.YT
    resetYouTubeApiLoaderForTests()

    const onError = vi.fn()
    let api!: ReturnType<typeof useYouTubePlayer>
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(document.createElement('div'))
        api = useYouTubePlayer({
          container: containerRef,
          segment: ref<VideoSegment>(buildSegment()),
          loopEnabled: ref(false),
          playbackRate: ref(1),
          onError,
        })
        return () => null
      },
    }))

    const initPromise = api.initialize()
    api.destroy()

    window.YT = {
      PlayerState: { PLAYING: 1 },
      Player: FakePlayer as unknown as NonNullable<typeof window.YT>['Player'],
    }
    window.onYouTubeIframeAPIReady?.()
    await initPromise

    expect(FakePlayer.instances).toHaveLength(0)
    expect(api.ready.value).toBe(false)

    // Also ignore late onReady/onError from a destroyed player instance.
    FakePlayer.autoReady = false
    await api.initialize()
    const player = FakePlayer.instances[0]
    if (!player) throw new Error('player missing')
    api.destroy()

    player.config.events?.onReady?.({ target: player })
    player.config.events?.onError?.({ data: 101 })
    expect(api.ready.value).toBe(false)
    expect(api.error.value).toBeNull()
    expect(onError).not.toHaveBeenCalled()
    wrapper.unmount()
  });

  it('holds off stale >= endSec checks briefly after seekTo and re-applies rate on PLAYING', async () => {
    let api!: ReturnType<typeof useYouTubePlayer>
    let rateRef!: Ref<number>
    const onSegmentEnd = vi.fn()
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(document.createElement('div'))
        rateRef = ref(0.5)
        api = useYouTubePlayer({
          container: containerRef,
          segment: ref<VideoSegment>(buildSegment()),
          loopEnabled: ref(false),
          playbackRate: rateRef,
          onSegmentEnd,
        })
        return () => null
      },
    }))

    await api.initialize()
    const player = FakePlayer.instances[0]
    if (!player) throw new Error('player missing')

    // Simulate stale getCurrentTime >= endSec during initial async buffering.
    player.getCurrentTime = () => 35
    vi.advanceTimersByTime(200)
    expect(player.methodCalls('pauseVideo')).toHaveLength(0)
    expect(onSegmentEnd).not.toHaveBeenCalled()

    // Once seek settles inside the segment, playback continues normally and stops at endSec.
    player.getCurrentTime = () => 14
    vi.advanceTimersByTime(100)
    expect(player.methodCalls('pauseVideo')).toHaveLength(0)

    player.getCurrentTime = () => 30.5
    vi.advanceTimersByTime(100)
    expect(player.methodCalls('pauseVideo')).toHaveLength(1)
    expect(onSegmentEnd).toHaveBeenCalledTimes(1)

    // Re-applying playback rate on PLAYING state change.
    rateRef.value = 0.75
    player.config.events?.onStateChange?.({ target: player, data: 1 })
    expect(player.methodCalls('setPlaybackRate').at(-1)).toEqual([0.75])
    wrapper.unmount()
  });

  it('setLoop(true) resumes watch and restarts segment when already paused at or past endSec', async () => {
    let api!: ReturnType<typeof useYouTubePlayer>
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(document.createElement('div'))
        api = useYouTubePlayer({
          container: containerRef,
          segment: ref<VideoSegment>(buildSegment()),
          loopEnabled: ref(false),
          playbackRate: ref(1),
        })
        return () => null
      },
    }))

    await api.initialize()
    const player = FakePlayer.instances[0]
    if (!player) throw new Error('player missing')
    player.getCurrentTime = () => 32

    vi.advanceTimersByTime(350)
    expect(player.methodCalls('pauseVideo')).toHaveLength(1)
    const seeksBefore = player.methodCalls('seekTo').length

    api.setLoop(true)
    expect(player.methodCalls('seekTo').length).toBe(seeksBefore + 1)
    expect(player.methodCalls('seekTo').at(-1)).toEqual([12.5, true])
    expect(player.methodCalls('playVideo').length).toBeGreaterThanOrEqual(2)

    // Watch interval resumed and keeps looping.
    vi.advanceTimersByTime(300)
    expect(player.methodCalls('seekTo').length).toBeGreaterThan(seeksBefore + 1)
    wrapper.unmount()
  });

  it('exposes fixed Czech error message on error and clears it on playSegment', async () => {
    const onError = vi.fn()
    let api!: ReturnType<typeof useYouTubePlayer>
    const wrapper = mount(defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(document.createElement('div'))
        api = useYouTubePlayer({
          container: containerRef,
          segment: ref<VideoSegment>(buildSegment()),
          loopEnabled: ref(false),
          playbackRate: ref(1),
          onError,
        })
        return () => null
      },
    }))

    await api.initialize()
    const player = FakePlayer.instances[0]
    if (!player) throw new Error('player missing')
    player.config.events?.onError?.({ data: 101 })

    expect(api.error.value).toBe('Autor videa nepovoluje přehrávání ve vloženém přehrávači.')
    expect(onError).toHaveBeenCalledWith('Autor videa nepovoluje přehrávání ve vloženém přehrávači.')

    api.playSegment(buildSegment({ id: 'seg-2', startSec: 40, endSec: 55 }))
    expect(api.error.value).toBeNull()
    wrapper.unmount()
  });
})
