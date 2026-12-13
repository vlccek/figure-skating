import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import router from '@/router'

import { mountApp, readStoredProgress, setupIntegrationEnvironment, waitForRoute } from './helpers'

setupIntegrationEnvironment()

const NOTE = 'Dnes mi vyšel bezpečný pád'

function curriculumCards(wrapper: Awaited<ReturnType<typeof mountApp>>) {
  return wrapper.findAll('section[aria-label="Seznam prvků kurikula"] button')
}

describe('curriculum flow', () => {
  it('filters the curriculum to 3D tricks and opens Salchow', async () => {
    const wrapper = await mountApp()
    await flushPromises()

    // All 29 tricks are rendered on the home view.
    expect(curriculumCards(wrapper).length).toBe(29)

    // Enable "Pouze s 3D modelem" → only Salchow remains.
    const only3d = wrapper.findAll('label').find((label) => label.text().includes('Pouze s 3D modelem'))
    await only3d?.find('input').setValue(true)
    await flushPromises()
    const filtered = curriculumCards(wrapper)
    expect(filtered.length).toBe(1)
    expect(filtered[0]?.text()).toContain('Salchow')

    // Open the trick → the router navigates to the detail route.
    await filtered[0]?.trigger('click')
    await waitForRoute('/trick/salchow-jump')
    expect(wrapper.find('h1').text()).toBe('Salchow')

    // The mocap file is fetched and parsed; the 3D controls are shown (WebGL canvas is stubbed).
    await vi.waitFor(() => {
      if (!wrapper.text().includes('Snímek 0 / 89')) throw new Error('mocap not loaded yet')
    })
    expect(wrapper.text()).toContain('Odraz')
    expect(wrapper.text()).toContain('Dopad')
    wrapper.unmount()
  })

  it('persists progress to localStorage and unlocks the next trick after a reload', async () => {
    let wrapper = await mountApp()
    await flushPromises()
    await routerPush('/trick/basic-stance-fall')
    await waitForRoute('/trick/basic-stance-fall')
    expect(wrapper.find('h1').text()).toContain('Základní postoj')

    // Change the status and write a note through the UI.
    const landedPill = wrapper
      .findAll('button[aria-pressed]')
      .find((button) => button.text() === 'Skočeno / Zvládnuto')
    await landedPill?.trigger('click')
    const notes = wrapper.find('textarea')
    await notes.setValue(NOTE)
    await notes.trigger('blur')
    await flushPromises()

    expect(readStoredProgress()['basic-stance-fall']).toMatchObject({ status: 'landed', notes: NOTE })
    wrapper.unmount()

    // Simulate a page reload: brand-new Pinia instance, same localStorage.
    wrapper = await mountApp()
    await flushPromises()
    const marchingCard = curriculumCards(wrapper).find((card) => card.text().includes('Chůze na ledě'))
    expect(marchingCard?.text()).not.toContain('Vyžaduje prerekvizity')
    expect(wrapper.text()).toContain('1 / 29 prvků')

    await routerPush('/trick/basic-stance-fall')
    await waitForRoute('/trick/basic-stance-fall')
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe(NOTE)
    expect(
      wrapper.findAll('button[aria-pressed]').find((button) => button.text() === 'Skočeno / Zvládnuto')?.attributes('aria-pressed'),
    ).toBe('true')
    wrapper.unmount()
  })

  it('shows a 404 state for a non-existing trick without crashing', async () => {
    const wrapper = await mountApp()
    await routerPush('/trick/neexistujici-prvek')
    await waitForRoute('/trick/neexistujici-prvek')
    expect(wrapper.text()).toContain('Prvek nebyl nalezen')

    await wrapper.findAll('button').find((button) => button.text().includes('Zpět na kurikulum'))?.trigger('click')
    await waitForRoute('/')
    expect(curriculumCards(wrapper).length).toBe(29)
    wrapper.unmount()
  })
})

async function routerPush(path: string): Promise<void> {
  await router.push(path)
}
