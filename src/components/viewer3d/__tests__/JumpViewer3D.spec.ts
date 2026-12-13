import { mount } from '@vue/test-utils'
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, shallowRef } from 'vue'

import JumpViewer3D from '../JumpViewer3D.vue'
import MocapControls from '../MocapControls.vue'
import SkeletonCanvas from '../SkeletonCanvas.vue'
import SkeletonRig from '../SkeletonRig.vue'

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

afterEach(() => {
  vi.restoreAllMocks()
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

  it('does not emit spurious playback-change pairs when jumping while playing', async () => {
    const w = mountViewer()
    const playButton = w.findAll('button').find((b) => b.text().includes('Přehrát'))
    await playButton?.trigger('click')
    expect(w.emitted('playback-change')).toEqual([[true]])

    const takeoff = w.findAll('button').find((b) => b.text().trim() === 'Odraz')
    const apex = w.findAll('button').find((b) => b.text().trim() === 'Vrchol')
    await takeoff?.trigger('click')
    await apex?.trigger('click')

    expect(w.emitted('playback-change')).toEqual([[true]])
    expect(w.emitted('frame-change')).toEqual([[2], [5]])
  });

  it('does not wrap back to frame 0 when jumping to lastFrameIndex', async () => {
    const clip = buildClip()
    clip.keyEvents = { takeoffFrame: 2, apexFrame: 5, landingFrame: 9 }
    const w = mountViewer({ clip })

    const landing = w.findAll('button').find((b) => b.text().trim() === 'Dopad')
    await landing?.trigger('click')
    await nextTick()

    expect(w.emitted('frame-change')).toEqual([[9]])
    expect(w.emitted('playback-change')).toBeUndefined()
    expect(w.text()).toContain('Snímek 9 / 9')

    // Jumping to lastFrameIndex while playing stops cleanly on frame 9.
    const playButton = w.findAll('button').find((b) => b.text().includes('Přehrát'))
    await playButton?.trigger('click')
    await landing?.trigger('click')
    await nextTick()
    expect(w.emitted('playback-change')).toEqual([[true], [false]])
    expect(w.text()).toContain('Snímek 9 / 9')
  });

  it('handles t=0 first rAF tick, clamps deltaSeconds to 0.1s, and snaps slow-motion steps', async () => {
    const rafCallbacks: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    const w = mountViewer({ initialSpeed: 0.25 })
    const playButton = w.findAll('button').find((b) => b.text().includes('Přehrát'))
    await playButton?.trigger('click')

    // First tick at timestamp=0 sets lastTimestamp=0; second tick at 5000ms is clamped to 0.1s -> 0.1 * 60 * 0.25 = 1.5 frames.
    rafCallbacks.at(-1)?.(0)
    rafCallbacks.at(-1)?.(5000)
    await nextTick()

    const scrubber = w.find('input[type="range"]')
    expect(Number((scrubber.element as HTMLInputElement).value)).toBeCloseTo(1.5, 5)

    // Stepping +1 snaps from rounded frame (round(1.5) = 2) -> 3.
    const nextButton = w.findAll('button').find((b) => b.attributes('aria-label')?.includes('+1'))
    await nextButton?.trigger('click')
    expect((scrubber.element as HTMLInputElement).value).toBe('3')
  });

  it('uploads a custom H36M JSON clip, shows errors on broken upload, and restores default clip', async () => {
    const w = mountViewer()
    const input = w.find('input[type="file"]')
    const makePose = (y: number) =>
      Array.from({ length: 17 }, (_, i) => [i * 0.01, y + (i === 10 ? 0.7 : 0), 0])

    const validFile = new File([JSON.stringify([makePose(0.05), makePose(0.45), makePose(0.05)])], 'axel-custom.json', {
      type: 'application/json',
    })
    Object.defineProperty(input.element, 'files', { value: [validFile], configurable: true })
    await input.trigger('change')
    await nextTick()
    await new Promise((r) => setTimeout(r, 10))
    await nextTick()

    expect(w.text()).toContain('Snímek 0 / 2')
    expect(w.text()).toContain('Zdroj: FS-Jump3D')
    expect(w.text()).toContain('Obnovit výchozí model')

    const restoreButton = w.findAll('button').find((b) => b.text().includes('Obnovit výchozí model'))
    await restoreButton?.trigger('click')
    expect(w.text()).toContain('Snímek 0 / 9')
    expect(w.text()).toContain('Zdroj: mock')

    const badFile = new File(['{not valid'], 'broken.json', { type: 'application/json' })
    Object.defineProperty(input.element, 'files', { value: [badFile], configurable: true })
    await input.trigger('change')
    await nextTick()
    await new Promise((r) => setTimeout(r, 10))
    await nextTick()
    expect(w.text()).toContain('3D model se nepodařilo načíst')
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

  it('guards fps <= 0 in displayTime and clamps marker percentages to [0, 100]', () => {
    const w = mount(MocapControls, {
      props: {
        isPlaying: false,
        currentFrame: 4,
        totalFrames: 10,
        speed: 1,
        fps: 0,
        keyEvents: { takeoffFrame: -3, landingFrame: 99 },
      },
    })
    expect(w.text()).toContain('0.00 s')
    const markers = w.findAll('div.absolute')
    expect(markers[0]?.attributes('style')).toContain('left: 0%')
    expect(markers[1]?.attributes('style')).toContain('left: 100%')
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

describe('SkeletonCanvas – camera reset & sized container', () => {
  it('wraps TresCanvas in a sized container and resets OrbitControls instance safely', async () => {
    const setPosition = vi.fn()
    const setTarget = vi.fn()
    const update = vi.fn()

    const OrbitControlsStub = defineComponent({
      name: 'OrbitControls',
      setup(_, { expose }) {
        const instance = shallowRef({
          object: { position: { set: setPosition } },
          target: { set: setTarget },
          update,
        })
        expose({ instance })
        return () => null
      },
    })

    const w = mount(SkeletonCanvas, {
      props: { clip: buildClip(), currentFrame: 0, resetSignal: 0 },
      global: {
        stubs: {
          TresCanvas: { template: '<div><slot /></div>' },
          TresPerspectiveCamera: true,
          TresAmbientLight: true,
          TresDirectionalLight: true,
          TresGridHelper: true,
          TresMesh: true,
          TresPlaneGeometry: true,
          TresMeshBasicMaterial: true,
          SkeletonRig: true,
          OrbitControls: OrbitControlsStub,
        },
      },
    })

    const container = w.find('div')
    expect(container.classes()).toContain('h-72')
    expect(container.classes()).toContain('w-full')

    await w.setProps({ resetSignal: 1 })
    expect(setPosition).toHaveBeenCalledWith(2.4, 1.5, 3.4)
    expect(setTarget).toHaveBeenCalledWith(0, 0.9, 0)
    expect(update).toHaveBeenCalledTimes(1)
  });
});

describe('SkeletonRig – lifecycle & guards', () => {
  it('guards empty frames, disables frustum culling, reallocates bones buffer and disposes InstancedMesh', async () => {
    const addedObjects: THREE.Object3D[] = []
    const originalAdd = THREE.Group.prototype.add
    vi.spyOn(THREE.Group.prototype, 'add').mockImplementation(function (this: THREE.Group, ...objects: THREE.Object3D[]) {
      addedObjects.push(...objects)
      return originalAdd.apply(this, objects)
    })
    const disposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose')

    const emptyClip = buildClip()
    emptyClip.frames = []

    const w = mount(SkeletonRig, {
      props: { clip: emptyClip, currentFrame: 0 },
    })

    const jointMesh = addedObjects.find((obj): obj is THREE.InstancedMesh => obj instanceof THREE.InstancedMesh)
    const boneLines = addedObjects.find((obj): obj is THREE.LineSegments => obj instanceof THREE.LineSegments)
    expect(jointMesh).toBeDefined()
    expect(boneLines).toBeDefined()
    expect(jointMesh?.frustumCulled).toBe(false)
    expect(boneLines?.frustumCulled).toBe(false)

    const initialAttr = boneLines?.geometry.getAttribute('position') as THREE.BufferAttribute
    expect(initialAttr.count).toBe(2)

    const nextClip = buildClip()
    nextClip.bones = [
      ['pelvis', 'spine'],
      ['spine', 'neck'],
      ['neck', 'head'],
    ]
    await w.setProps({ clip: nextClip })
    const positionAttr = boneLines?.geometry.getAttribute('position') as THREE.BufferAttribute
    expect(positionAttr).not.toBe(initialAttr)
    expect(positionAttr.count).toBe(6)

    w.unmount()
    expect(disposeSpy).toHaveBeenCalledTimes(1)
  });
});
