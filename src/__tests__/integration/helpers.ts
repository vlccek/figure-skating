import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import App from '@/App.vue'
import router from '@/router'
import { PROGRESS_STORAGE_KEY, useProgressStore } from '@/stores'

import type { VueWrapper } from '@vue/test-utils'

/**
 * Shared harness for integration tests: mounts the whole `App` with a fresh
 * Pinia and the real router, stubs the WebGL canvas and `fetch` for mocap
 * files so the flows run deterministically without network or GPU.
 */
export async function mountApp(): Promise<VueWrapper> {
  const pinia = createPinia();
  router.push('/');
  await router.isReady();
  return mount(App, {
    global: {
      plugins: [pinia, router],
      stubs: { SkeletonCanvas: true, Transition: false },
    },
  });
}

export function useFreshProgressStore() {
  return useProgressStore(createPinia());
}

export function stubMocapFetch(): ReturnType<typeof vi.fn> {
  const salchow = readFileSync(resolve(process.cwd(), 'public/mocap/salchow-mock.json'), 'utf-8');
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('/mocap/salchow-mock.json')) {
      return new Response(salchow, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('Not found', { status: 404 });
  });
}

export function setupIntegrationEnvironment(): void {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('fetch', stubMocapFetch());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}

export async function waitForRoute(path: string): Promise<void> {
  await vi.waitFor(() => {
    if (router.currentRoute.value.path !== path) throw new Error(`not on ${path} yet`);
  });
  await flushPromises();
}

export function readStoredProgress(): Record<string, unknown> {
  const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}
