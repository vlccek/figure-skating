import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import CurriculumFilters from '../CurriculumFilters.vue'

import type { FilterState } from '@/types'

function defaultFilters(): FilterState {
  return {
    searchQuery: '',
    styles: [],
    levels: [],
    skateTypes: [],
    statuses: [],
    onlyWith3D: false,
    onlyUnlocked: false,
  };
}

function mountFilters(filters: FilterState = defaultFilters()) {
  return mount(CurriculumFilters, {
    props: { modelValue: filters, totalCount: 29, filteredCount: 29 },
  });
}

function findCheckbox(wrapper: ReturnType<typeof mountFilters>, label: string) {
  const labels = wrapper.findAll('label');
  const target = labels.find((l) => l.text().includes(label));
  return target?.find('input');
}

describe('CurriculumFilters', () => {
  it('renders the result count and reset button', () => {
    const wrapper = mountFilters();
    expect(wrapper.text()).toContain('Zobrazuji 29 z 29 prvků');
    expect(wrapper.text()).toContain('Resetovat filtry');
  });

  it('emits a new filter copy on search input', async () => {
    const wrapper = mountFilters();
    await wrapper.find('input[type="search"]').setValue('salchow');
    const emitted = wrapper.emitted('update:modelValue');
    expect(emitted?.[0]?.[0]).toMatchObject({ searchQuery: 'salchow' });
  });

  it('never mutates the modelValue prop object', async () => {
    const filters = defaultFilters();
    const wrapper = mountFilters(filters);
    await findCheckbox(wrapper, 'Freestyle')?.setValue(true);
    expect(filters.styles).toEqual([]);
    const emitted = wrapper.emitted('update:modelValue')?.[0]?.[0] as FilterState;
    expect(emitted.styles).toEqual(['freestyle']);
  });

  it('toggles styles, levels and skate types', async () => {
    const wrapper = mountFilters();
    await findCheckbox(wrapper, 'Krasobruslení')?.setValue(true);
    await findCheckbox(wrapper, 'Úroveň 2')?.setValue(true);
    await findCheckbox(wrapper, 'Hokejové brusle')?.setValue(true);
    const events = wrapper.emitted('update:modelValue') as Array<[FilterState]>;
    expect(events[0]?.[0].styles).toEqual(['figure']);
    expect(events[1]?.[0].levels).toEqual([2]);
    expect(events[2]?.[0].skateTypes).toEqual(['hockey']);
  });

  it('toggles progress status, onlyWith3D and onlyUnlocked', async () => {
    const wrapper = mountFilters();
    await findCheckbox(wrapper, 'Ovládám')?.setValue(true);
    await findCheckbox(wrapper, 'Pouze se skutečným 3D záznamem')?.setValue(true);
    await findCheckbox(wrapper, 'Pouze odemčené')?.setValue(true);
    const events = wrapper.emitted('update:modelValue') as Array<[FilterState]>;
    expect(events[0]?.[0].statuses).toEqual(['mastered']);
    expect(events[1]?.[0].onlyWith3D).toBe(true);
    expect(events[2]?.[0].onlyUnlocked).toBe(true);
  });

  it('emits reset when the reset button is clicked', async () => {
    const wrapper = mountFilters();
    await wrapper.findAll('button').find((b) => b.text().includes('Resetovat'))?.trigger('click');
    expect(wrapper.emitted('reset')).toHaveLength(1);
  });

  it('gives every filter input an accessible label', () => {
    const wrapper = mountFilters();
    const inputs = wrapper.findAll('input');
    expect(inputs.length).toBeGreaterThan(10);
    for (const input of inputs) {
      const id = input.attributes('id');
      const hasLabel = id
        ? wrapper.find(`label[for="${id}"]`).exists()
        : input.element.closest('label') !== null;
      expect(hasLabel, `input without label: ${input.attributes('type')}`).toBe(true);
    }
  });
});
