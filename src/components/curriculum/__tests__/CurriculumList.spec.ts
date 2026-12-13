import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import CurriculumList from '../CurriculumList.vue'
import ProgressSummaryBar from '../ProgressSummaryBar.vue'
import TrickCard from '../TrickCard.vue'

import type { Trick, TrickProgress } from '@/types'

function trick(overrides: Partial<Trick> = {}): Trick {
  return {
    id: 'basic-stance-fall',
    name: 'Základní postoj',
    englishName: 'Basic Stance',
    summary: 'Stabilní postoj a bezpečný pád na ledě.',
    style: 'basics',
    level: 0,
    skateType: 'both',
    prerequisites: [],
    steps: ['a', 'b', 'c'],
    tips: ['a', 'b'],
    commonMistakes: [
      { mistake: 'x', cause: 'y', fix: 'z' },
      { mistake: 'x', cause: 'y', fix: 'z' },
    ],
    videoSegments: [],
    ...overrides,
  };
}

const progress = (status: TrickProgress['status'], trickId: string): TrickProgress => ({
  trickId,
  status,
  notes: '',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('CurriculumList', () => {
  it('shows a friendly empty state', () => {
    const wrapper = mount(CurriculumList, {
      props: { tricks: [], progressMap: {}, unlockedIds: new Set<string>() },
    });
    expect(wrapper.text()).toContain('Žádné prvky neodpovídají zvoleným filtrům');
  });

  it('renders one card per trick grouped by level', () => {
    const wrapper = mount(CurriculumList, {
      props: {
        tricks: [trick(), trick({ id: 'salchow-jump', name: 'Salchow', level: 2, style: 'figure' })],
        progressMap: {},
        unlockedIds: new Set(['basic-stance-fall']),
      },
    });
    expect(wrapper.findAllComponents(TrickCard).length).toBe(2);
    expect(wrapper.text()).toContain('Úroveň 0');
    expect(wrapper.text()).toContain('Úroveň 2');
  });

  it('emits select-trick with the trick id when a card is clicked', async () => {
    const wrapper = mount(CurriculumList, {
      props: { tricks: [trick()], progressMap: {}, unlockedIds: new Set(['basic-stance-fall']) },
    });
    await wrapper.findComponent(TrickCard).trigger('click');
    expect(wrapper.emitted('select-trick')).toEqual([['basic-stance-fall']]);
  });

  it('accepts unlockedIds as an array of ids', () => {
    const wrapper = mount(CurriculumList, {
      props: { tricks: [trick()], progressMap: {}, unlockedIds: ['basic-stance-fall'] },
    });
    expect(wrapper.text()).not.toContain('Vyžaduje prerekvizity');
  });

  it('marks locked tricks and still lets the user open them', async () => {
    const wrapper = mount(CurriculumList, {
      props: {
        tricks: [trick({ id: 'marching-gliding', name: 'Chůze na ledě', prerequisites: ['basic-stance-fall'] })],
        progressMap: {},
        unlockedIds: new Set<string>(),
      },
    });
    expect(wrapper.text()).toContain('Vyžaduje prerekvizity');
    await wrapper.findComponent(TrickCard).trigger('click');
    expect(wrapper.emitted('select-trick')).toEqual([['marching-gliding']]);
  });
});

describe('TrickCard', () => {
  it('shows level, style, skate type and status', () => {
    const wrapper = mount(TrickCard, {
      props: {
        trick: trick(),
        progress: progress('learning', 'basic-stance-fall'),
        isUnlocked: true,
      },
    });
    expect(wrapper.text()).toContain('Úroveň 0');
    expect(wrapper.text()).toContain('Základy');
    expect(wrapper.text()).toContain('Kraso i hokej');
    expect(wrapper.text()).toContain('Učím se');
  });

  it('shows the 3D badge only when a mocap file exists', () => {
    const with3d = mount(TrickCard, {
      props: {
        trick: trick({ id: 'salchow-jump', mocapFile: '/mocap/salchow-mock.json', videoSegments: [
          { id: 's', youtubeId: 'AAAAAAAAAAA', title: 't', label: 'l', startSec: 0, endSec: 1, type: 'demo' },
        ] }),
        isUnlocked: true,
      },
    });
    expect(with3d.text()).toContain('3D');
    expect(with3d.text()).toContain('1 kap.');

    const without = mount(TrickCard, { props: { trick: trick(), isUnlocked: true } });
    expect(without.text()).not.toContain('3D');
  });

  it('shows the default status for untouched tricks', () => {
    const wrapper = mount(TrickCard, { props: { trick: trick(), isUnlocked: true } });
    expect(wrapper.text()).toContain('Nezačato');
  });

  it('emits select with the trick id', async () => {
    const wrapper = mount(TrickCard, { props: { trick: trick(), isUnlocked: true } });
    await wrapper.trigger('click');
    expect(wrapper.emitted('select')).toEqual([['basic-stance-fall']]);
  });

  it('uses valid phrasing elements inside the button and keeps sr-only lock label', () => {
    const locked = mount(TrickCard, { props: { trick: trick(), isUnlocked: false } });
    const button = locked.find('button');
    expect(button.attributes('aria-label')).toBeUndefined();
    expect(button.findAll('h3, p, div')).toHaveLength(0);
    expect(button.find('.sr-only').text()).toContain('(uzamčeno)');

    const unlocked = mount(TrickCard, { props: { trick: trick(), isUnlocked: true } });
    expect(unlocked.find('.sr-only').exists()).toBe(false);
  });
});

describe('ProgressSummaryBar', () => {
  it('renders overall completion, counts and progressbar attributes', () => {
    const wrapper = mount(ProgressSummaryBar, {
      props: {
        totalTricks: 29,
        masteredCount: 4,
        landedCount: 6,
        learningCount: 5,
        overallPercent: 34,
      },
    });
    expect(wrapper.text()).toContain('10 / 29 prvků (34 %)');
    expect(wrapper.text()).toContain('5 učím se');
    expect(wrapper.text()).toContain('6 skočeno / zvládnuto');
    expect(wrapper.text()).toContain('4 ovládám');

    const progressbar = wrapper.find('[role="progressbar"]');
    expect(progressbar.attributes('aria-valuenow')).toBe('34');
    expect(progressbar.find('div').attributes('style')).toContain('width: 34%');
  });

  it('clamps progress bar width between 0% and 100%', () => {
    const over = mount(ProgressSummaryBar, {
      props: { totalTricks: 10, masteredCount: 10, landedCount: 0, learningCount: 0, overallPercent: 140 },
    });
    expect(over.find('[role="progressbar"] div').attributes('style')).toContain('width: 100%');

    const under = mount(ProgressSummaryBar, {
      props: { totalTricks: 10, masteredCount: 0, landedCount: 0, learningCount: 0, overallPercent: -15 },
    });
    expect(under.find('[role="progressbar"] div').attributes('style')).toContain('width: 0%');
  });

  it('renders optional per-level breakdown when provided', () => {
    const wrapper = mount(ProgressSummaryBar, {
      props: {
        totalTricks: 10,
        masteredCount: 2,
        landedCount: 1,
        learningCount: 1,
        overallPercent: 30,
        levelBreakdown: [
          { level: 0, total: 5, completed: 3, percent: 60 },
          { level: 1, total: 5, completed: 0, percent: 0 },
        ],
      },
    });
    expect(wrapper.text()).toContain('Úroveň 0');
    expect(wrapper.text()).toContain('3 / 5');
    expect(wrapper.text()).toContain('Úroveň 1');
    expect(wrapper.text()).toContain('0 / 5');
  });
});
