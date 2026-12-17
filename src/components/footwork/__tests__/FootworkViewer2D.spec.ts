import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import { FootworkViewer2D } from '../index'

import type { FootworkAnimation } from '@/types'

function buildAnimation(overrides: Partial<FootworkAnimation> = {}): FootworkAnimation {
  return {
    trickId: 'waltz-jump',
    title: 'Valčíkový skok',
    source: 'original',
    viewBox: { width: 400, height: 300 },
    durationSec: 2,
    loop: false,
    leftFoot: [
      {
        t: 0,
        x: 60,
        y: 150,
        angleDeg: 0,
        edge: 'outside',
        direction: 'forward',
        onIce: true,
        weight: 1,
      },
      {
        t: 0.4,
        x: 160,
        y: 150,
        angleDeg: 0,
        edge: 'air',
        direction: 'forward',
        onIce: false,
        weight: 0,
      },
      {
        t: 0.8,
        x: 260,
        y: 150,
        angleDeg: -180,
        edge: 'air',
        direction: 'backward',
        onIce: false,
        weight: 0,
      },
      {
        t: 1,
        x: 340,
        y: 150,
        angleDeg: -180,
        edge: 'outside',
        direction: 'backward',
        onIce: true,
        weight: 0.3,
      },
    ],
    rightFoot: [
      {
        t: 0,
        x: 50,
        y: 180,
        angleDeg: 0,
        edge: 'air',
        direction: 'forward',
        onIce: false,
        weight: 0,
      },
      {
        t: 0.4,
        x: 150,
        y: 180,
        angleDeg: 0,
        edge: 'toepick',
        direction: 'forward',
        onIce: true,
        weight: 0.5,
      },
      {
        t: 0.8,
        x: 260,
        y: 180,
        angleDeg: -180,
        edge: 'outside',
        direction: 'backward',
        onIce: true,
        weight: 1,
      },
      {
        t: 1,
        x: 340,
        y: 180,
        angleDeg: -180,
        edge: 'outside',
        direction: 'backward',
        onIce: true,
        weight: 1,
      },
    ],
    phases: [
      { label: 'Nájezd', startT: 0, endT: 0.4, cue: 'Klidný nájezd na levé vnější hraně.' },
      { label: 'Let', startT: 0.4, endT: 0.8, cue: 'Půl otáčky ve vzduchu.' },
      { label: 'Dopad', startT: 0.8, endT: 1, cue: 'Čistý výjezd na pravé vnější hraně.' },
    ],
    notes: 'Ukázkový nácvik.',
    ...overrides,
  }
}

let wrapper: ReturnType<typeof mount> | null = null

function mountViewer(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  wrapper = mount(FootworkViewer2D, {
    props: { animation: buildAnimation(), ...props },
  })
  return wrapper
}

beforeEach(() => {
  wrapper?.unmount()
  wrapper = null
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('FootworkViewer2D', () => {
  it('renders Czech empty state when animation is null', () => {
    const w = mountViewer({ animation: null })
    expect(w.find('[data-empty-state]').exists()).toBe(true)
    expect(w.text()).toContain('není k dispozici 2D animace')
    expect(w.find('svg').exists()).toBe(false)
  })

  it('renders SVG surface, skate silhouettes, trace styles, toepicks, and Czech legend', async () => {
    const w = mountViewer()
    const svg = w.find('svg')
    expect(svg.exists()).toBe(true)
    // 400×300 is widened to the 16:10 canvas around the animation.
    expect(svg.attributes('viewBox')).toBe('-40.0 0.0 480.0 300.0')
    expect(w.find('[data-skate="left"]').exists()).toBe(true)
    expect(w.find('[data-skate="right"]').exists()).toBe(true)

    // Jump to t=1 so all trace segments & toepicks are visible
    const scrubber = w.find('input[type="range"]')
    await scrubber.setValue('1000')

    const leftPaths = w.findAll('[data-trace="left"] path')
    expect(leftPaths.some((p) => p.attributes('data-on-ice') === 'true' && !p.attributes('stroke-dasharray'))).toBe(true)
    expect(leftPaths.some((p) => p.attributes('data-on-ice') === 'false' && Boolean(p.attributes('stroke-dasharray')))).toBe(true)

    expect(w.find('[data-toepick="right"]').exists()).toBe(true)
    expect(w.text()).toContain('Levá brusle')
    expect(w.text()).toContain('Pravá brusle')
    await w.find('[data-toggle="legend"]').trigger('click')
    expect(w.text()).toContain('Vnější hrana')
    expect(w.text()).toContain('Ve vzduchu')
    expect(w.text()).toContain('Zoubek')
  })

  it('jumps to phase startT and updates active coaching cue when phase pill is clicked', async () => {
    const w = mountViewer()
    expect(w.find('[data-active-cue]').text()).toContain('Klidný nájezd na levé vnější hraně.')

    const pills = w.findAll('[data-phase-pill]')
    expect(pills).toHaveLength(3)
    await pills[1]!.trigger('click')

    expect(w.find('[data-active-cue]').text()).toContain('Půl otáčky ve vzduchu.')
    const emitted = w.emitted('progress-change')
    expect(emitted).toBeTruthy()
    expect(emitted![emitted!.length - 1]).toEqual([0.4])
  })

  it('toggles L/P mirroring, mirrors skate coordinates, and emits mirror-change', async () => {
    const w = mountViewer()
    const beforeLeftTransform = w.find('[data-skate="left"]').attributes('transform')
    expect(beforeLeftTransform).toContain('translate(60.00, 150.00)')

    await w.find('[data-control="mirror-toggle"]').trigger('click')
    expect(w.emitted('mirror-change')).toEqual([[true]])
    expect(w.text()).toContain('Zrcadleno (L/P)')

    // Original right foot was at (50, 180) -> mirrored left foot is at (400 - 50 = 350, 180)
    const afterLeftTransform = w.find('[data-skate="left"]').attributes('transform')
    expect(afterLeftTransform).toContain('translate(350.00, 180.00)')
  })

  it('respects initialSpeed and initialMirrored props', () => {
    const w = mountViewer({ initialSpeed: 0.5, initialMirrored: true })
    expect(w.find('[data-speed="0.5"]').attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-control="mirror-toggle"]').attributes('aria-pressed')).toBe('true')
  })

  it('drives rAF playback with clamped deltaSeconds, respects speed and loop=false, and cleans up on unmount', async () => {
    const rafCallbacks: FrameRequestCallback[] = []
    let nextId = 1
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        rafCallbacks.push(cb)
        return nextId++
      })
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    const w = mountViewer()

    await w.find('[data-speed="0.5"]').trigger('click')
    await w.find('[data-control="play-toggle"]').trigger('click')
    expect(w.emitted('playback-change')).toEqual([[true]])
    expect(rafSpy).toHaveBeenCalledTimes(1)

    // First frame initializes timestamp (delta = 0)
    rafCallbacks.shift()!(1000)
    await nextTick()

    // Large 500ms jump must be clamped to 0.1s -> progress += (0.1 * 0.5) / 2 = 0.025
    rafCallbacks.shift()!(1500)
    await nextTick()
    const progressEmits = w.emitted('progress-change') ?? []
    expect(progressEmits[progressEmits.length - 1]![0]).toBeCloseTo(0.025)

    // Unmount must cancel pending animation frame
    w.unmount()
    expect(cancelSpy).toHaveBeenCalled()
  })

  it('stops at 1 when loop=false and wraps around when loop=true', async () => {
    const rafCallbacks: FrameRequestCallback[] = []
    let nextId = 1
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      rafCallbacks.push(cb)
      return nextId++
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    const wNonLoop = mountViewer({
      animation: buildAnimation({ durationSec: 0.1, loop: false }),
    })
    await wNonLoop.find('[data-control="play-toggle"]').trigger('click')
    rafCallbacks.shift()!(0)
    rafCallbacks.shift()!(100)
    await nextTick()

    expect(wNonLoop.emitted('playback-change')).toEqual([[true], [false]])
    const nonLoopProgress = wNonLoop.emitted('progress-change') ?? []
    expect(nonLoopProgress[nonLoopProgress.length - 1]).toEqual([1])
    wNonLoop.unmount()

    const wLoop = mountViewer({
      animation: buildAnimation({ durationSec: 0.1, loop: true }),
    })
    await wLoop.find('[data-control="play-toggle"]').trigger('click')
    rafCallbacks.shift()!(0)
    rafCallbacks.shift()!(50)
    await nextTick()
    rafCallbacks.shift()!(120)
    await nextTick()

    const loopProgress = wLoop.emitted('progress-change') ?? []
    expect(loopProgress[loopProgress.length - 1]![0]).toBeCloseTo(0.2)
  })

  it('resets progress to 0 and pauses when animation.trickId changes', async () => {
    const w = mountViewer()
    await w.find('input[type="range"]').setValue('600')
    expect(w.text()).toContain('Průběh: 60 %')

    await w.setProps({
      animation: buildAnimation({ trickId: 'toe-loop', title: 'Toeloop' }),
    })
    await nextTick()

    expect(w.text()).toContain('Toeloop')
    expect(w.text()).toContain('Průběh: 0 %')
  })
})
