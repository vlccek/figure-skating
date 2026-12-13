import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ProgressBackupPanel from '../ProgressBackupPanel.vue'

import type { TrickProgress } from '@/types'

const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
const originalRevokeObjectUrl = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')

function restoreUrlProperty(
  key: 'createObjectURL' | 'revokeObjectURL',
  descriptor: PropertyDescriptor | undefined,
): void {
  if (descriptor) {
    Object.defineProperty(URL, key, descriptor)
  } else {
    Reflect.deleteProperty(URL, key)
  }
}

afterEach(() => {
  restoreUrlProperty('createObjectURL', originalCreateObjectUrl)
  restoreUrlProperty('revokeObjectURL', originalRevokeObjectUrl)
  vi.restoreAllMocks()
})

const records: Record<string, TrickProgress> = {
  'salchow-jump': {
    trickId: 'salchow-jump',
    status: 'learning',
    notes: 'Poznámka',
    updatedAt: '2026-05-01T10:00:00.000Z',
  },
}

function validBackup(): string {
  return JSON.stringify({
    schemaVersion: 1,
    exportedAt: '2026-06-01T10:00:00.000Z',
    app: 'figure-skating-trainer',
    records: {
      'waltz-jump': { trickId: 'waltz-jump', status: 'mastered', notes: '', updatedAt: '2026-06-01T10:00:00.000Z' },
    },
  });
}

function mountPanel() {
  return mount(ProgressBackupPanel, { props: { records } });
}

async function uploadFile(wrapper: ReturnType<typeof mountPanel>, content: string): Promise<void> {
  const input = wrapper.find('input[type="file"]');
  const file = new File([content], 'backup.json', { type: 'application/json' });
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
  await input.trigger('change');
  await flushPromises();
}

describe('ProgressBackupPanel', () => {
  it('exports a JSON backup on click', async () => {
    Object.defineProperty(URL, 'createObjectURL', { value: () => 'blob:mock', configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: () => undefined, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const wrapper = mountPanel();
    const exportButton = wrapper.findAll('button').find((b) => b.text().includes('Stáhnout zálohu'));
    await exportButton?.trigger('click');
    expect(clickSpy).toHaveBeenCalled();
    expect(wrapper.text()).toContain('Záloha s 1 záznamy byla stažena');
  });

  it('imports a backup in merge mode and emits merge', async () => {
    const wrapper = mountPanel();
    await uploadFile(wrapper, validBackup());
    expect(wrapper.emitted('merge')).toHaveLength(1);
    const emittedRecords = wrapper.emitted('merge')?.[0]?.[0] as Record<string, TrickProgress>;
    expect(emittedRecords['waltz-jump']?.status).toBe('mastered');
    expect(wrapper.text()).toContain('Sloučeno 1 záznamů');
  });

  it('requires confirmation before replacing', async () => {
    const wrapper = mountPanel();
    await wrapper.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'replace')?.setValue(true);
    await uploadFile(wrapper, validBackup());
    expect(wrapper.emitted('replace')).toBeUndefined();
    expect(wrapper.text()).toContain('Nahradit všechny současné záznamy');

    const confirm = wrapper.findAll('button').find((b) => b.text().includes('Ano, nahradit'));
    await confirm?.trigger('click');
    expect(wrapper.emitted('replace')).toHaveLength(1);
    expect(wrapper.text()).toContain('Nahrazeno 1 záznamy');
  });

  it('cancel keeps the current data untouched', async () => {
    const wrapper = mountPanel();
    await wrapper.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'replace')?.setValue(true);
    await uploadFile(wrapper, validBackup());
    const cancel = wrapper.findAll('button').find((b) => b.text() === 'Zrušit');
    await cancel?.trigger('click');
    expect(wrapper.emitted('replace')).toBeUndefined();
    expect(wrapper.text()).not.toContain('Nahradit všechny');
  });

  it('clears pendingReplace when switching import mode to merge', async () => {
    const wrapper = mountPanel();
    await wrapper.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'replace')?.setValue(true);
    await uploadFile(wrapper, validBackup());
    expect(wrapper.text()).toContain('Nahradit všechny současné záznamy');

    await wrapper.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'merge')?.setValue(true);
    expect(wrapper.text()).not.toContain('Nahradit všechny současné záznamy');
  });

  it('clears pendingReplace at the start of handling a new file', async () => {
    const wrapper = mountPanel();
    await wrapper.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'replace')?.setValue(true);
    await uploadFile(wrapper, validBackup());
    expect(wrapper.text()).toContain('Nahradit všechny současné záznamy');

    await uploadFile(wrapper, '{"schemaVersion": 9}');
    expect(wrapper.text()).not.toContain('Nahradit všechny současné záznamy');
    expect(wrapper.text()).toContain('Nepodporovaná verze zálohy');
  });

  it('shows an error for an invalid backup and emits nothing', async () => {
    const wrapper = mountPanel();
    await uploadFile(wrapper, '{"schemaVersion": 9}');
    expect(wrapper.emitted('merge')).toBeUndefined();
    expect(wrapper.emitted('replace')).toBeUndefined();
    expect(wrapper.text()).toContain('Nepodporovaná verze zálohy');
  });

  it('resets progress only after the two-step confirmation', async () => {
    const wrapper = mountPanel();
    const danger = wrapper.findAll('button').find((b) => b.text().includes('Smazat veškerý'));
    await danger?.trigger('click');
    expect(wrapper.emitted('reset')).toBeUndefined();
    expect(wrapper.text()).toContain('Opravdu smazat');

    const confirm = wrapper.findAll('button').find((b) => b.text().includes('Ano, smazat'));
    await confirm?.trigger('click');
    expect(wrapper.emitted('reset')).toHaveLength(1);
    expect(wrapper.text()).toContain('Veškerý lokální progres byl smazán');
  });
});
