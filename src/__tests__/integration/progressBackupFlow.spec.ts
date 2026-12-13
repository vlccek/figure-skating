import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PROGRESS_STORAGE_KEY } from '@/stores'
import { parseBackupJson, serializeBackup } from '@/utils/progressBackup'

import { mountApp, setupIntegrationEnvironment, waitForRoute } from './helpers'

import type { VueWrapper } from '@vue/test-utils'
import type { MountedApp } from './helpers'
import type { TrickProgress } from '@/types'

setupIntegrationEnvironment()

const INITIAL: Record<string, TrickProgress> = {
  'basic-stance-fall': { trickId: 'basic-stance-fall', status: 'mastered', notes: 'Základ', updatedAt: '2026-03-01T10:00:00.000Z' },
  'salchow-jump': { trickId: 'salchow-jump', status: 'learning', notes: 'Švih kolena', updatedAt: '2026-03-02T10:00:00.000Z' },
  't-stop': { trickId: 't-stop', status: 'landed', notes: '', updatedAt: '2026-03-03T10:00:00.000Z' },
}

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')

afterEach(() => {
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL)
  } else {
    Reflect.deleteProperty(URL, 'createObjectURL')
  }
  if (originalRevokeObjectURL) {
    Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL)
  } else {
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  }
})

async function openProgressWithRecords(
  /** Records to seed before mounting; `null` leaves the existing storage untouched. */
  records: Record<string, TrickProgress> | null,
): Promise<MountedApp> {
  if (records !== null) {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(records))
  }
  const app = await mountApp('/progress')
  await flushPromises()
  return app
}

async function uploadBackup(wrapper: VueWrapper, content: string): Promise<void> {
  const input = wrapper.find('input[type="file"]')
  const file = new File([content], 'backup.json', { type: 'application/json' })
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

function selectImportMode(wrapper: VueWrapper, mode: 'merge' | 'replace'): Promise<void> {
  const radio = wrapper.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === mode)
  return radio!.setValue(true)
}

describe('progress backup flow', () => {
  it('exports a backup, resets progress and restores it in replace mode', async () => {
    let capturedBlob: Blob | null = null
    Object.defineProperty(URL, 'createObjectURL', {
      value: (blob: Blob) => {
        capturedBlob = blob
        return 'blob:mock'
      },
      configurable: true,
    })
    Object.defineProperty(URL, 'revokeObjectURL', { value: () => undefined, configurable: true })
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)

    const { wrapper } = await openProgressWithRecords(INITIAL)
    expect(wrapper.text()).toContain('2 / 41 prvků')
    expect(wrapper.text()).toContain('(3 záznamů)')

    // Export: capture the actual Blob passed to URL.createObjectURL and verify its payload.
    await wrapper.findAll('button').find((b) => b.text().includes('Stáhnout zálohu'))?.trigger('click')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(capturedBlob).not.toBeNull()
    const exportedJson = await capturedBlob!.text()
    const exported = parseBackupJson(exportedJson)
    expect(exported.records).toEqual(INITIAL)

    // Reset through the two-step confirmation in the panel.
    await wrapper.findAll('button').find((b) => b.text().includes('Smazat veškerý'))?.trigger('click')
    await wrapper.findAll('button').find((b) => b.text().includes('Ano, smazat'))?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('0 / 41 prvků')
    expect(wrapper.text()).toContain('(0 záznamů)')
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBe('{}')

    // Import in replace mode: confirmation required.
    await selectImportMode(wrapper, 'replace')
    await uploadBackup(wrapper, exportedJson)
    expect(wrapper.text()).toContain('Nahradit všechny současné záznamy')
    expect(wrapper.text()).toContain('(0 záznamů)')
    await wrapper.findAll('button').find((b) => b.text().includes('Ano, nahradit'))?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('2 / 41 prvků')
    expect(wrapper.text()).toContain('(3 záznamů)')
    expect(wrapper.text()).toContain('Nahrazeno 3 záznamy')

    // Persisted: a fresh app instance sees the restored records and notes without overwriting localStorage.
    wrapper.unmount()
    const restored = await openProgressWithRecords(null)
    expect(restored.wrapper.text()).toContain('2 / 41 prvků')
    expect(restored.wrapper.text()).toContain('(3 záznamů)')

    await restored.router.push('/trick/salchow-jump')
    await waitForRoute(restored.router, '/trick/salchow-jump')
    expect((restored.wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('Švih kolena')
    restored.wrapper.unmount()
  })

  it('merges a backup keeping the newer local record on conflict', async () => {
    const { wrapper } = await openProgressWithRecords(INITIAL)

    // Local record for t-stop is newer (2026-03-03) than the backup one (2026-01-01);
    // the backup adds a new record for waltz-jump (status: landed -> completed count 2 -> 3).
    const backup = serializeBackup({
      ...INITIAL,
      't-stop': { trickId: 't-stop', status: 'learning', notes: 'stará záloha', updatedAt: '2026-01-01T10:00:00.000Z' },
      'waltz-jump': { trickId: 'waltz-jump', status: 'landed', notes: 'z importu', updatedAt: '2026-02-01T10:00:00.000Z' },
    })

    await uploadBackup(wrapper, backup)
    expect(wrapper.text()).toContain('Sloučeno 4 záznamů')

    const stored = JSON.parse(window.localStorage.getItem(PROGRESS_STORAGE_KEY) ?? '{}') as Record<string, TrickProgress>
    expect(stored['t-stop']).toEqual(INITIAL['t-stop'])
    expect(stored['waltz-jump']?.notes).toBe('z importu')
    expect(Object.keys(stored)).toHaveLength(4)
    expect(wrapper.text()).toContain('3 / 41 prvků')
    expect(wrapper.text()).toContain('(4 záznamů)')
    wrapper.unmount()
  })

  it('rejects a corrupted backup without touching the stored progress', async () => {
    const { wrapper } = await openProgressWithRecords(INITIAL)
    await uploadBackup(wrapper, '{"schemaVersion": 1, "app": "someone-else", "records": {}}')
    expect(wrapper.text()).toContain('není záloha aplikace')
    expect(wrapper.text()).toContain('2 / 41 prvků')
    expect(wrapper.text()).toContain('(3 záznamů)')
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toContain('salchow-jump')
    wrapper.unmount()
  })
})
