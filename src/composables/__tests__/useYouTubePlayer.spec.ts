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

  calls: FakeCall[] = []
  config: {
    videoId: string
    playerVars?: Record<string, unknown>
    events?: {
      onReady?: (event: { target: FakePlayer }) => void
      onError?: (event: { data: number }) => void
    },
  }

  constructor(
    _element: HTMLElement | string,
    config: ConstructorParameters<NonNullable<typeof window.YT>['Player']>[1],
  ) {
    this.config = config
    FakePlayer.instances.push(this)
    // The real API fires onReady once the iframe is initialized.
    config.events?.onReady?.({ target: this })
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
  resetYouTubeApiLoaderForTests()
  window.YT = {
    Player: FakePlayer as unknown as NonNullable<typeof window.YT>['Player'],
  }
})

afterEach(() => {
  vi.useRealTimers()
  delete window.YT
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
})
