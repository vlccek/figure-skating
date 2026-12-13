import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import TrickDetail from '../TrickDetail.vue'

import type { Trick, TrickProgress } from '@/types'

const trick: Trick = {
  id: 'salchow-jump',
  name: 'Salchow',
  englishName: 'Salchow Jump',
  summary: 'Jednootáčkový skok z levé vnitřní hrany vzad.',
  style: 'figure',
  level: 2,
  skateType: 'figure',
  prerequisites: ['waltz-jump', 'three-turn'],
  steps: ['Najeď trojkou na vnitřní hranu.', 'Švihni pravým kolenem vpřed.', 'Odraz a dopad na pravou nohu.'],
  tips: ['Nespěchej s rameny.', 'Pohled na horizont.'],
  commonMistakes: [
    { mistake: 'Předčasné utržení ramen', cause: 'Rotace horní polovinou těla.', fix: 'Počítej jedna–dva.' },
    { mistake: 'Pád dovnitř', cause: 'Váha mimo pravou stranu.', fix: 'Trénuj výjezd samostatně.' },
  ],
  videoSegments: [
    { id: 's1', youtubeId: 'AAAAAAAAAAA', title: 'T', label: 'L', startSec: 1, endSec: 2, type: 'demo' },
  ],
  mocapFile: '/mocap/salchow-mock.json',
};

const progress: TrickProgress = {
  trickId: 'salchow-jump',
  status: 'learning',
  notes: 'Stará poznámka',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const prerequisiteTricks = [
  { id: 'waltz-jump', name: 'Kadet', status: 'landed' as const },
  { id: 'three-turn', name: 'Trojkový obrat', status: 'learning' as const },
];

function mountDetail(overrides: Partial<{ trick: Trick; isUnlocked: boolean }> = {}) {
  return mount(TrickDetail, {
    props: {
      trick: overrides.trick ?? trick,
      progress,
      prerequisiteTricks,
      isUnlocked: overrides.isUnlocked ?? true,
    },
    slots: {
      video: '<div data-testid="video-slot">video</div>',
      viewer3d: '<div data-testid="viewer3d-slot">viewer</div>',
    },
  });
}

describe('TrickDetail', () => {
  it('renders header, steps, tips and mistakes', () => {
    const wrapper = mountDetail();
    expect(wrapper.find('h1').text()).toBe('Salchow');
    expect(wrapper.text()).toContain('Salchow Jump');
    expect(wrapper.text()).toContain('Najeď trojkou na vnitřní hranu.');
    expect(wrapper.text()).toContain('Nespěchej s rameny.');
    expect(wrapper.text()).toContain('Předčasné utržení ramen');
    expect(wrapper.text()).toContain('Rotace horní polovinou těla.');
    expect(wrapper.text()).toContain('Počítej jedna–dva.');
  });

  it('renders the #video and #viewer3d slots', () => {
    const wrapper = mountDetail();
    expect(wrapper.find('[data-testid="video-slot"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="viewer3d-slot"]').exists()).toBe(true);
  });

  it('shows fallbacks when there are no videos and no 3D model', () => {
    const wrapper = mountDetail({
      trick: { ...trick, videoSegments: [], mocapFile: undefined },
    });
    expect(wrapper.find('[data-testid="video-slot"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="viewer3d-slot"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Pro tento prvek zatím nejsou přidané video kapitoly');
    expect(wrapper.text()).toContain('3D motion-capture model je dostupný primárně pro vybrané skoky');
  });

  it('emits select-trick when a prerequisite is clicked', async () => {
    const wrapper = mountDetail();
    const prerequisite = wrapper.findAll('button').find((b) => b.text().includes('Kadet'));
    await prerequisite?.trigger('click');
    expect(wrapper.emitted('select-trick')).toEqual([['waltz-jump']]);
  });

  it('emits back from the back button', async () => {
    const wrapper = mountDetail();
    await wrapper.findAll('button').find((b) => b.text().includes('Zpět na kurikulum'))?.trigger('click');
    expect(wrapper.emitted('back')).toHaveLength(1);
  });

  it('shows the prerequisite warning only when locked', () => {
    expect(mountDetail().text()).not.toContain('Doporučujeme nejprve zvládnout prerekvizity');
    expect(mountDetail({ isUnlocked: false }).text()).toContain('Doporučujeme nejprve zvládnout prerekvizity');
  });

  it('emits update-status when a status pill is clicked', async () => {
    const wrapper = mountDetail();
    const mastered = wrapper.findAll('button[aria-pressed]').find((b) => b.text() === 'Ovládám');
    await mastered?.trigger('click');
    expect(wrapper.emitted('update-status')).toEqual([['mastered']]);
  });

  it('emits update-notes after the debounce and on blur', async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountDetail();
      const textarea = wrapper.find('textarea');
      expect((textarea.element as HTMLTextAreaElement).value).toBe('Stará poznámka');
      await textarea.setValue('Nová poznámka');
      expect(wrapper.emitted('update-notes')).toBeUndefined();
      vi.advanceTimersByTime(300);
      expect(wrapper.emitted('update-notes')).toEqual([['Nová poznámka']]);

      await textarea.setValue('Rychlá poznámka');
      await textarea.trigger('blur');
      expect(wrapper.emitted('update-notes')?.at(-1)).toEqual(['Rychlá poznámka']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('resets the textarea when switching to another trick', async () => {
    const wrapper = mountDetail();
    await wrapper.find('textarea').setValue('Lokální rozpracovaná poznámka');
    await flushPromises();
    await wrapper.setProps({
      trick: { ...trick, id: 'waltz-jump', name: 'Kadet', prerequisites: [] },
      progress: { trickId: 'waltz-jump', status: 'not_started', notes: '', updatedAt: '' },
      prerequisiteTricks: [],
    });
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('');
  });
});
