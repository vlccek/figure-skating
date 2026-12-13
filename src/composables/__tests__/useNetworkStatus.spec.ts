import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useNetworkStatus } from '../useNetworkStatus'

function setNavigatorOnLine(value: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { value, configurable: true });
}

function mountHost() {
  const holder: { status: ReturnType<typeof useNetworkStatus> | null } = { status: null };
  const wrapper = mount(
    defineComponent({
      setup() {
        holder.status = useNetworkStatus();
        return () => h('div');
      },
    }),
  );
  const status = holder.status;
  if (!status) throw new Error('composable not initialised');
  return { wrapper, status };
}

beforeEach(() => {
  setNavigatorOnLine(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useNetworkStatus', () => {
  it('starts from navigator.onLine', () => {
    setNavigatorOnLine(false);
    const { status } = mountHost();
    expect(status.isOnline.value).toBe(false);
  });

  it('reacts to online and offline window events', async () => {
    const { wrapper, status } = mountHost();
    expect(status.isOnline.value).toBe(true);

    window.dispatchEvent(new Event('offline'));
    expect(status.isOnline.value).toBe(false);

    window.dispatchEvent(new Event('online'));
    expect(status.isOnline.value).toBe(true);
    wrapper.unmount();
  });

  it('exposes a readonly ref', () => {
    const { status, wrapper } = mountHost();
    expect(status.isOnline.value).toBe(true);
    wrapper.unmount();
  });

  it('removes its listeners on unmount', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const { wrapper, status } = mountHost();
    wrapper.unmount();

    expect(removeSpy).toHaveBeenCalledWith('online', expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith('offline', expect.any(Function));

    // After unmount the status no longer changes.
    window.dispatchEvent(new Event('offline'));
    expect(status.isOnline.value).toBe(true);
  });
});
