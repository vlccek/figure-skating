import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetYouTubeApiLoaderForTests } from '@/composables/useYouTubePlayer'

import SmartVideoPlayer from '../SmartVideoPlayer.vue'

import type { VideoSegment } from '@/types'

interface FakeCall {
  readonly method: string
  readonly args: unknown[]
}

class FakePlayer {
  static instances: FakePlayer[] = []

  calls: FakeCall[] = []

  constructor(
    _element: HTMLElement | string,
    config: ConstructorParameters<NonNullable<typeof window.YT>['Player']>[1],
  ) {
    this.config = config
    FakePlayer.instances.push(this)
    config.events?.onReady?.({ target: this })
  }

  config: {
    videoId: string
    playerVars?: Record<string, unknown>,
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

const SEGMENTS: VideoSegment[] = [
  {
    id: 'salchow-explanation',
    youtubeId: 'AAAAAAAAAAA',
    title: 'Technika nájezdu',
    label: 'Vysvětlení odrazu',
    startSec: 48,
    endSec: 115,
    type: 'explanation',
  },
  {
    id: 'salchow-slowmo',
    youtubeId: 'BBBBBBBBBBB',
    title: 'Zpomalený rozbor',
    label: 'Zpomalená ukázka',
    startSec: 122,
    endSec: 144,
    type: 'slowmo',
    defaultPlaybackRate: 0.5,
  },
]

let wrapper: ReturnType<typeof mount> | null = null

async function flushAsync(): Promise<void> {
  await vi.waitFor(() => {
    if (FakePlayer.instances.length === 0) throw new Error('player not ready yet')
  })
}

beforeEach(() => {
  FakePlayer.instances = []
  resetYouTubeApiLoaderForTests()
  window.YT = {
    Player: FakePlayer as unknown as NonNullable<typeof window.YT>['Player'],
  }
  for (const script of [...document.querySelectorAll('script')]) script.remove()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  delete window.YT
})

describe('SmartVideoPlayer', () => {
  it('shows the empty state when no segments exist', () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: [] } })
    expect(wrapper.text()).toContain('nejsou přidané video kapitoly')
    expect(document.querySelectorAll('script[src*="youtube"]').length).toBe(0)
  });

  it('shows the offline placeholder and never loads the IFrame API', async () => {
    wrapper = mount(SmartVideoPlayer, {
      props: { segments: SEGMENTS, isOnline: false },
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('video není dostupné')
    expect(wrapper.text()).toContain('internetové připojení')
    expect(document.querySelectorAll('script[src*="youtube"]').length).toBe(0)
    expect(FakePlayer.instances).toHaveLength(0)
  });

  it('initializes the player and renders chapters when online', async () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: SEGMENTS } })
    await flushAsync()

    const player = FakePlayer.instances[0]
    expect(player?.config.videoId).toBe('AAAAAAAAAAA')
    expect(wrapper.findAll('li').length).toBe(SEGMENTS.length)
    expect(wrapper.text()).toContain('Vysvětlení')
  });

  it('switching chapters emits segment-change and seeks/loads without intro', async () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: SEGMENTS } })
    await flushAsync()

    const chapterButtons = wrapper.findAll('li button')
    await chapterButtons[1]?.trigger('click')
    expect(wrapper.emitted('segment-change')?.[0]?.[0]).toMatchObject({ id: 'salchow-slowmo' })

    // Different youtubeId → loadVideoById with the chapter start position.
    const player = FakePlayer.instances[0]
    expect(player?.methodCalls('loadVideoById').at(-1)).toEqual([
      { videoId: 'BBBBBBBBBBB', startSeconds: 122 },
    ])
    expect(player?.methodCalls('setPlaybackRate').at(-1)).toEqual([0.5])
  });

  it('toggling the A-B loop emits loop-change', async () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: SEGMENTS } })
    await flushAsync()

    const loopButton = wrapper.findAll('button').find((b) => b.text().includes('A-B smyčka'))
    expect(loopButton?.attributes('aria-pressed')).toBe('false')
    await loopButton?.trigger('click')
    expect(wrapper.emitted('loop-change')).toEqual([[true]])
    expect(loopButton?.attributes('aria-pressed')).toBe('true')
  });

  it('destroys the player on unmount', async () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: SEGMENTS } })
    await flushAsync()
    const player = FakePlayer.instances[0]
    wrapper.unmount()
    wrapper = null
    expect(player?.methodCalls('destroy').length).toBe(1)
  });
});
