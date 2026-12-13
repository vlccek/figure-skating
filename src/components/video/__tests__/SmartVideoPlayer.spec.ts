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
    playerVars?: Record<string, unknown>
    events?: {
      onReady?: (event: { target: FakePlayer }) => void
      onStateChange?: (event: { target: FakePlayer; data: number }) => void
      onError?: (event: { data: number }) => void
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

  it('handles offline -> online -> offline -> online transitions cleanly', async () => {
    wrapper = mount(SmartVideoPlayer, {
      props: { segments: SEGMENTS, isOnline: false },
    })
    await wrapper.vm.$nextTick()
    expect(FakePlayer.instances).toHaveLength(0)

    await wrapper.setProps({ isOnline: true })
    await vi.waitFor(() => {
      expect(FakePlayer.instances).toHaveLength(1)
    })
    const firstPlayer = FakePlayer.instances[0]
    expect(firstPlayer?.config.videoId).toBe('AAAAAAAAAAA')

    await wrapper.setProps({ isOnline: false })
    expect(firstPlayer?.methodCalls('destroy').length).toBe(1)
    expect(wrapper.text()).toContain('video není dostupné')

    await wrapper.setProps({ isOnline: true })
    await vi.waitFor(() => {
      expect(FakePlayer.instances).toHaveLength(2)
    })
    expect(FakePlayer.instances[1]?.config.videoId).toBe('AAAAAAAAAAA')
  });

  it('resets active segment, loop, and playbackRate when segments or initialSegmentId change', async () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: SEGMENTS } })
    await flushAsync()

    const otherSegments: VideoSegment[] = [
      {
        id: 'axel-slowmo',
        youtubeId: 'CCCCCCCCCCC',
        title: 'Zpomalený Axel',
        label: 'Zpomalená ukázka',
        startSec: 10,
        endSec: 25,
        type: 'slowmo',
        defaultPlaybackRate: 0.5,
      },
      {
        id: 'axel-demo',
        youtubeId: 'DDDDDDDDDDD',
        title: 'Ukázka Axel',
        label: 'Ukázka v plné rychlosti',
        startSec: 5,
        endSec: 20,
        type: 'demo',
      },
    ]

    await wrapper.setProps({ segments: otherSegments })
    await wrapper.vm.$nextTick()

    const player = FakePlayer.instances[0]
    expect(player?.methodCalls('loadVideoById').at(-1)).toEqual([
      { videoId: 'CCCCCCCCCCC', startSeconds: 10 },
    ])
    expect(player?.methodCalls('setPlaybackRate').at(-1)).toEqual([0.5])

    const loopButton = wrapper.findAll('button').find((b) => b.text().includes('A-B smyčka'))
    expect(loopButton?.attributes('aria-pressed')).toBe('true')
    const rateHalfButton = wrapper.findAll('button').find((b) => b.text().trim() === '0.5×')
    expect(rateHalfButton?.attributes('aria-pressed')).toBe('true')

    // Changing initialSegmentId switches to the demo chapter and resets loop & rate.
    await wrapper.setProps({ initialSegmentId: 'axel-demo' })
    await wrapper.vm.$nextTick()
    expect(player?.methodCalls('loadVideoById').at(-1)).toEqual([
      { videoId: 'DDDDDDDDDDD', startSeconds: 5 },
    ])
    expect(player?.methodCalls('setPlaybackRate').at(-1)).toEqual([1])
    expect(loopButton?.attributes('aria-pressed')).toBe('false')

    // Emptying segments destroys the player; repopulating re-initializes it.
    await wrapper.setProps({ segments: [] })
    expect(player?.methodCalls('destroy').length).toBe(1)
    expect(wrapper.text()).toContain('nejsou přidané video kapitoly')

    await wrapper.setProps({ segments: SEGMENTS, initialSegmentId: undefined })
    await vi.waitFor(() => {
      expect(FakePlayer.instances).toHaveLength(2)
    })
  });

  it('resets playbackRate to 1 before playSegment when switching from slowmo to explanation', async () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: SEGMENTS } })
    await flushAsync()

    const chapterButtons = wrapper.findAll('li button')
    // Switch to slowmo (0.5x)
    await chapterButtons[1]?.trigger('click')
    const player = FakePlayer.instances[0]
    expect(player?.methodCalls('setPlaybackRate').at(-1)).toEqual([0.5])

    // Switch back to explanation (defaultPlaybackRate is undefined -> must reset to 1x)
    await chapterButtons[0]?.trigger('click')
    const rateCalls = player?.methodCalls('setPlaybackRate') ?? []
    expect(rateCalls.at(-1)).toEqual([1])
    // Ensure rate was updated BEFORE playSegment (no stale 0.5x call after switching to explanation).
    expect(rateCalls.filter(([rate]) => rate === 0.5)).toHaveLength(1)

    const rateOneButton = wrapper.findAll('button').find((b) => b.text().trim() === '1×')
    expect(rateOneButton?.attributes('aria-pressed')).toBe('true')
  });

  it('renders an inline Czech error banner when player error occurs and emits player-error', async () => {
    wrapper = mount(SmartVideoPlayer, { props: { segments: SEGMENTS } })
    await flushAsync()

    const player = FakePlayer.instances[0]
    player?.config.events?.onError?.({ data: 101 })
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('player-error')).toEqual([
      ['Autor videa nepovoluje přehrávání ve vloženém přehrávači.'],
    ])
    const alert = wrapper.find('[role="alert"]')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain('Video se nepodařilo přehrát')
    expect(alert.text()).toContain('Autor videa nepovoluje přehrávání ve vloženém přehrávači.')

    // Selecting another chapter clears the error banner.
    const chapterButtons = wrapper.findAll('li button')
    await chapterButtons[1]?.trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  });
});
