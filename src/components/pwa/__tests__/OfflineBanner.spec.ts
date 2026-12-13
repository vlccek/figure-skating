import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import OfflineBanner from '../OfflineBanner.vue'

function setNavigatorOnLine(value: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { value, configurable: true });
}

afterEach(() => {
  setNavigatorOnLine(true);
});

describe('OfflineBanner', () => {
  it('is hidden while online', () => {
    setNavigatorOnLine(true);
    const wrapper = mount(OfflineBanner);
    expect(wrapper.find('[data-testid="offline-banner"]').exists()).toBe(false);
  });

  it('is shown when the browser goes offline', async () => {
    setNavigatorOnLine(true);
    const wrapper = mount(OfflineBanner);
    window.dispatchEvent(new Event('offline'));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="offline-banner"]').exists()).toBe(true);
  });

  it('explains what keeps working offline', () => {
    setNavigatorOnLine(false);
    const wrapper = mount(OfflineBanner);
    const text = wrapper.text();
    expect(text).toContain('Jsi offline');
    expect(text).toContain('poznámky');
    expect(text).toContain('3D modely');
    expect(text).toContain('YouTube videa');
  });

  it('disappears again when the connection returns', async () => {
    setNavigatorOnLine(false);
    const wrapper = mount(OfflineBanner);
    expect(wrapper.find('[data-testid="offline-banner"]').exists()).toBe(true);
    window.dispatchEvent(new Event('online'));
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="offline-banner"]').exists()).toBe(false);
  });
});
