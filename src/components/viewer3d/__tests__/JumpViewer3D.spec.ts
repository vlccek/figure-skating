import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import JumpViewer3D from '../JumpViewer3D.vue'
import MocapControls from '../MocapControls.vue'

import type { MocapClip } from '@/types'

// WebGL is unavailable in happy-dom: stub the canvas component in all tests.
const stubs = { SkeletonCanvas: true, teleport: true }

function buildClip(): MocapClip {
  return {
    id: 'test-clip',
    trickId: 'salchow-jump',
    source: 'mock',
    fps: 60,
    coordinateSystem: 'y-up',
    bones: [['pelvis', 'spine']],
    frames: Array.from({ length: 10 }, (_, frameIndex) => ({
      frameIndex,
      timestampSec: frameIndex / 60,
      joints: {
        pelvis: { x: 0, y: 1, z: 0 },
        spine: { x: 0, y: 1.3, z: 0 },
        neck: { x: 0, y: 1.5, z: 0 },
        head: { x: 0, y: 1.65, z: 0 },
        left_shoulder: { x: 0.2, y: 1.45, z: 0 },
        left_elbow: { x: 0.3, y: 1.25, z: 0 },
        left_wrist: { x: 0.35, y: 1.05, z: 0 },
        right_shoulder: { x: -0.2, y: 1.45, z: 0 },
        right_elbow: { x: -0.3, y: 1.25, z: 0 },
        right_wrist: { x: -0.35, y: 1.05, z: 0 },
        left_hip: { x: 0.14, y: 0.98, z: 0 },
        left_knee: { x: 0.18, y: 0.55, z: 0 },
        left_ankle: { x: 0.2, y: 0.08, z: 0 },
        left_toe: { x: 0.2, y: 0.03, z: 0.2 },
        right_hip: { x: -0.14, y: 0.98, z: 0 },
        right_knee: { x: -0.18, y: 0.55, z: 0 },
        right_ankle: { x: -0.2, y: 0.08, z: 0 },
        right_toe: { x: -0.2, y: 0.03, z: 0.2 },
      },
    })),
    keyEvents: { takeoffFrame: 2, apexFrame: 5, landingFrame: 8 },
  }
}

let wrapper: ReturnType<typeof mount> | null = null

function mountViewer(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  wrapper = mount(JumpViewer3D, {
    props: { clip: buildClip(), ...props },
    global: { stubs },
  })
  return wrapper
}

beforeEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('JumpViewer3D – fallback states', () => {
  it('shows the loading state', () => {
    const w = mountViewer({ clip: null, loading: true })
    expect(w.text()).toContain('Načítám 3D model')
  });

  it('shows the error state with the given message', () => {
    const w = mountViewer({ clip: null, error: 'JSON je poškozený' })
    expect(w.text()).toContain('nepodařilo načíst')
    expect(w.text()).toContain('JSON je poškozený')
  });

  it('shows the empty state when no clip is available', () => {
    const w = mountViewer({ clip: null })
    expect(w.text()).toContain('3D model není k dispozici')
    expect(w.findComponent(MocapControls).exists()).toBe(false)
  });
});

describe('JumpViewer3D – playback controls', () => {
  it('emits playback-change on play and pause', async () => {
    const w = mountViewer()
    const playButton = w.findAll('button').find((b) => b.text().includes('Přehrát'))
    expect(playButton).toBeDefined();
    await playButton?.trigger('click')
    expect(w.emitted('playback-change')).toEqual([[true]])
    const pauseButton = w.findAll('button').find((b) => b.text().includes('Pozastavit'))
    await pauseButton?.trigger('click')
    expect(w.emitted('playback-change')).toEqual([[true], [false]])
  });

  it('steps frames ±1 and emits frame-change', async () => {
    const w = mountViewer()
    const nextButton = w.findAll('button').find((b) => b.attributes('aria-label')?.includes('+1'))
    await nextButton?.trigger('click')
    const prevButton = w.findAll('button').find((b) => b.attributes('aria-label')?.includes('-1'))
    await prevButton?.trigger('click')
    const events = w.emitted('frame-change')
    expect(events?.at(-2)).toEqual([1])
    expect(events?.at(-1)).toEqual([0])
  });

  it('changes the speed via 0.25x / 0.5x / 1x buttons', async () => {
    const w = mountViewer()
    const speedHalf = w.findAll('button').find((b) => b.text().trim() === '0.5×')
    await speedHalf?.trigger('click')
    expect(speedHalf?.attributes('aria-pressed')).toBe('true')
    const speedFull = w.findAll('button').find((b) => b.text().trim() === '1×')
    await speedFull?.trigger('click')
    expect(speedFull?.attributes('aria-pressed')).toBe('true')
  });

  it('jumps to key events (takeoff, apex, landing) and emits frame-change', async () => {
    const w = mountViewer()
    const takeoff = w.findAll('button').find((b) => b.text().trim() === 'Odraz')
    await takeoff?.trigger('click')
    const apex = w.findAll('button').find((b) => b.text().trim() === 'Vrchol')
    await apex?.trigger('click')
    const landing = w.findAll('button').find((b) => b.text().trim() === 'Dopad')
    await landing?.trigger('click')
    const events = w.emitted('frame-change')
    expect(events).toEqual([[2], [5], [8]])
  });

  it('seeks via the scrubber and resets to frame 0', async () => {
    const w = mountViewer()
    const scrubber = w.find('input[type="range"]')
    expect((scrubber.element as HTMLInputElement).max).toBe('9')
    await scrubber.setValue('4')
    expect(w.emitted('frame-change')).toEqual([[4]])
    const reset = w.findAll('button').find((b) => b.text().includes('Reset'))
    await reset?.trigger('click')
    expect(w.emitted('frame-change')).toEqual([[4], [0]])
  });
});

describe('MocapControls – key event markers', () => {
  it('renders scrubber markers for takeoff, apex and landing', () => {
    const w = mount(MocapControls, {
      props: {
        isPlaying: false,
        currentFrame: 0,
        totalFrames: 10,
        speed: 1,
        fps: 60,
        keyEvents: { takeoffFrame: 2, apexFrame: 5, landingFrame: 8 },
      },
    })
    expect(w.text()).toContain('Snímek 0 / 9');
    // marker elements positioned absolutely above the scrubber
    expect(w.findAll('div.absolute').length).toBeGreaterThanOrEqual(3)
  });

  it('disables controls when disabled prop is set', async () => {
    const w = mount(MocapControls, {
      props: { isPlaying: false, currentFrame: 0, totalFrames: 10, speed: 1, fps: 60, disabled: true },
    })
    const play = w.findAll('button')[0]
    expect(play?.attributes('disabled')).toBeDefined()
    await play?.trigger('click')
    expect(w.emitted('toggle-play')).toBeUndefined()
  });
});
