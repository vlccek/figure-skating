import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { mountApp, readStoredProgress, setupIntegrationEnvironment, waitForRoute } from './helpers'

import type { VueWrapper } from '@vue/test-utils'

setupIntegrationEnvironment()

const NOTE = 'Dnes mi vyšel bezpečný pád'

function curriculumCards(wrapper: VueWrapper) {
  return wrapper.findAll('section[aria-label="Seznam prvků kurikula"] button')
}

describe('curriculum flow', () => {
  it('filters the curriculum to 3D tricks, opens Salchow with primary 2D footwork, and navigates to a prerequisite', async () => {
    const { wrapper, router } = await mountApp('/')
    await flushPromises()

    // All 44 tricks (29 core + 3 turns + 12 FSIKS) are rendered on the home view.
    expect(curriculumCards(wrapper).length).toBe(44)

    // Enable "Pouze se skutečným 3D záznamem" → the 5 jumps with real FS-Jump3D motion capture remain.
    const only3d = wrapper.findAll('label').find((label) => label.text().includes('Pouze se skutečným 3D záznamem'))
    await only3d?.find('input').setValue(true)
    await flushPromises()
    const filtered = curriculumCards(wrapper)
    expect(filtered.length).toBe(5)
    const salchowCard = filtered.find((card) => card.text().includes('Salchow'))
    expect(salchowCard).toBeDefined()

    // Open Salchow → router navigates to detail route with primary 2D footwork & 3D viewer, no irrelevant video.
    await salchowCard?.trigger('click')
    await waitForRoute(router, '/trick/salchow-jump')
    expect(wrapper.find('h1').text()).toBe('Salchow')
    expect(wrapper.text()).toContain('Animace práce nohou')
    expect(wrapper.text()).toContain('Zrcadlit L/P')
    expect(wrapper.find('details').exists()).toBe(false)

    // The real FS-Jump3D mocap file (101 frames) is fetched and parsed; the 3D controls are shown.
    await vi.waitFor(() => {
      if (!wrapper.text().includes('Snímek 0 / 100')) throw new Error('mocap not loaded yet')
    })
    expect(wrapper.text()).toContain('Odraz')
    expect(wrapper.text()).toContain('Dopad')

    // Clicking a prerequisite pill navigates cleanly; Waltz jump has no recorded 3D, so it gets the
    // 3D skater generated from its 2D footwork.
    const waltzPrereq = wrapper
      .findAll('button')
      .find((button) => button.text().includes('Kadet (Valčíkový skok)'))
    await waltzPrereq?.trigger('click')
    await waitForRoute(router, '/trick/waltz-jump')
    expect(wrapper.find('h1').text()).toBe('Kadet (Valčíkový skok)')
    expect(wrapper.text()).toContain('Animace práce nohou')
    await vi.waitFor(() => {
      if (!wrapper.text().includes('vypočteno z 2D animace')) throw new Error('generated 3D skater not shown yet')
    })
    expect(wrapper.text()).toMatch(/Snímek 0 \/ \d+/)
    wrapper.unmount()
  })

  it('persists progress to localStorage and unlocks the next trick after a reload', async () => {
    let app = await mountApp('/trick/basic-stance-fall')
    await flushPromises()
    expect(app.wrapper.find('h1').text()).toContain('Základní postoj')

    // Change the status and write a note through the UI.
    const landedPill = app.wrapper
      .findAll('button[aria-pressed]')
      .find((button) => button.text() === 'Skočeno / Zvládnuto')
    await landedPill?.trigger('click')
    const notes = app.wrapper.find('textarea')
    await notes.setValue(NOTE)
    await notes.trigger('blur')
    await flushPromises()

    expect(readStoredProgress()['basic-stance-fall']).toMatchObject({ status: 'landed', notes: NOTE })
    app.wrapper.unmount()

    // Simulate a page reload: brand-new Pinia & Router instances, same localStorage.
    app = await mountApp('/')
    await flushPromises()
    const marchingCard = curriculumCards(app.wrapper).find((card) => card.text().includes('Chůze na ledě'))
    expect(marchingCard?.text()).not.toContain('Vyžaduje prerekvizity')
    expect(app.wrapper.text()).toContain('1 / 44 prvků')

    await app.router.push('/trick/basic-stance-fall')
    await waitForRoute(app.router, '/trick/basic-stance-fall')
    expect((app.wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe(NOTE)
    expect(
      app.wrapper.findAll('button[aria-pressed]').find((button) => button.text() === 'Skočeno / Zvládnuto')?.attributes('aria-pressed'),
    ).toBe('true')
    app.wrapper.unmount()
  })

  it('shows a 404 state for a non-existing trick without crashing', async () => {
    const { wrapper, router } = await mountApp('/trick/neexistujici-prvek')
    await flushPromises()
    expect(wrapper.text()).toContain('Prvek nebyl nalezen')

    await wrapper.findAll('button').find((button) => button.text().includes('Zpět na kurikulum'))?.trigger('click')
    await waitForRoute(router, '/')
    expect(curriculumCards(wrapper).length).toBe(44)
    wrapper.unmount()
  })
})
