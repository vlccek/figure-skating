import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import { buildFootworkAnimation, type MoveSpec } from '@/utils/footworkBuilder'

import { FootworkViewer2D } from '../index'

const GLIDE_AND_JUMP: MoveSpec = {
  trickId: 'test-glide-jump',
  title: 'Testovací skok',
  source: 'original',
  durationSec: 4,
  loop: false,
  path: [
    { kind: 'line', len: 500, time: 0.4 },
    { kind: 'line', len: 150, time: 0.2 },
    { kind: 'line', len: 400, time: 0.4 },
  ],
  body: [
    { t: 0, hipYaw: 0 },
    { t: 0.42, hipYaw: 0 },
    { t: 0.58, hipYaw: -180 },
    { t: 1, hipYaw: -180 },
  ],
  left: [
    { t: 0, n: -12, contact: 'blade' },
    { t: 0.4, frame: 'body', a: 0, n: -12, lift: 30, contact: 'air' },
    { t: 1, a: -30, lift: 20 },
  ],
  right: [
    { t: 0, frame: 'body', a: -30, n: 12, lift: 15, contact: 'air' },
    { t: 0.6, frame: 'path', a: 0, n: -12, yaw: -180, lift: 0, contact: 'blade' },
    { t: 1, n: -12, yaw: -180 },
  ],
  phases: [
    { label: 'Nájezd', startT: 0, endT: 0.4, cue: 'Jeď po levé noze.' },
    { label: 'Let', startT: 0.4, endT: 0.6, cue: 'Půl otáčky ve vzduchu.' },
    { label: 'Výjezd', startT: 0.6, endT: 1, cue: 'Vyjeď vzad na pravé.' },
  ],
}

let wrapper: ReturnType<typeof mount> | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

function mountViewer(): ReturnType<typeof mount> {
  wrapper = mount(FootworkViewer2D, { props: { animation: buildFootworkAnimation(GLIDE_AND_JUMP) } })
  return wrapper
}

function lastProgress(w: ReturnType<typeof mount>): number {
  const emitted = w.emitted('progress-change') ?? []
  return (emitted[emitted.length - 1]?.[0] as number | undefined) ?? 0
}

describe('FootworkViewer2D – learner UX', () => {
  it('steps through phases with the buttons and the keyboard', async () => {
    const w = mountViewer()
    await w.find('[data-control="next-phase"]').trigger('click')
    expect(lastProgress(w)).toBe(0.4)
    expect(w.find('[data-active-cue]').text()).toContain('Fáze 2 / 3')

    await w.find('section').trigger('keydown', { key: 'ArrowRight' })
    expect(lastProgress(w)).toBe(0.6)

    await w.find('section').trigger('keydown', { key: 'ArrowLeft' })
    expect(lastProgress(w)).toBe(0.4)
  })

  it('shows plain-language foot status and the rotation while airborne', async () => {
    const w = mountViewer()
    const left = w.find('[data-foot-status-side="left"]')
    expect(left.text()).toContain('Na ledě')
    expect(left.text()).toContain('vpřed')
    expect(w.find('[data-foot-status-side="right"]').text()).toContain('Volná noha')

    await w.find('input[type="range"]').setValue('500')
    expect(w.find('[data-air-rotation]').exists()).toBe(true)
    expect(w.find('[data-air-rotation]').text()).toContain('Ve vzduchu')
  })

  it('offers a follow camera with a minimap for metric animations, and a whole-pattern view', async () => {
    const w = mountViewer()
    expect(w.find('[data-camera="follow"]').exists()).toBe(true)
    expect(w.find('[data-minimap]').exists()).toBe(true)
    expect(w.find('[data-scale-bar]').exists()).toBe(true)

    await w.find('[data-camera="full"]').trigger('click')
    expect(w.find('[data-minimap]').exists()).toBe(false)
  })

  it('numbers the phases on the ice and highlights the current one', async () => {
    const w = mountViewer()
    const markers = w.findAll('[data-phase-marker]')
    expect(markers.map((m) => m.attributes('data-phase-marker'))).toEqual(['1', '2', '3'])
    await w.find('input[type="range"]').setValue('500')
    const active = w.find('[data-phase-marker="2"] circle')
    expect(active.attributes('fill')).toBe('#0f172a')
  })

  it('keeps the skater centred and shows the lifted foot only as a short trail', async () => {
    const w = mountViewer()
    await w.find('input[type="range"]').setValue('950')
    const [x, y, width, height] = w.find('svg').attributes('viewBox')!.split(' ').map(Number) as [number, number, number, number]
    const anim = buildFootworkAnimation(GLIDE_AND_JUMP)
    const body = anim.body!.find((b) => b.t >= 0.95)!
    expect(Math.abs(x + width / 2 - body.x)).toBeLessThan(40)
    expect(Math.abs(y + height / 2 - body.y)).toBeLessThan(40)
    // The left foot has been in the air since t = 0.4 (2.2 s ago); only ~0.35 s of its swing remains.
    const airPaths = w.findAll('[data-trace="left"] path[data-on-ice="false"]')
    expect(airPaths.length).toBe(1)
    const xs = airPaths[0]!.attributes('d')!.match(/-?\d+(\.\d+)?/g)!.map(Number).filter((_, i) => i % 2 === 0)
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(120)
  })

  it('draws the body overlay and lets the learner hide it', async () => {
    const w = mountViewer()
    expect(w.find('[data-body]').exists()).toBe(true)
    await w.find('[data-toggle="body"]').setValue(false)
    expect(w.find('[data-body]').exists()).toBe(false)
  })

  it('pauses at the end of each phase when "Zastavit po každé fázi" is on', async () => {
    const callbacks: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      callbacks.push(cb)
      return callbacks.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined)

    const w = mountViewer()
    await w.find('[data-toggle="pause-after-phase"]').setValue(true)
    await w.find('[data-control="play-toggle"]').trigger('click')

    let time = 0
    for (let i = 0; i < 40 && callbacks.length > 0; i += 1) {
      const cb = callbacks.shift()!
      cb(time)
      time += 100
      await nextTick()
    }
    expect(lastProgress(w)).toBe(0.4)
    expect(w.emitted('playback-change')?.at(-1)).toEqual([false])
  })
})
