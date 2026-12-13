import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import App from '@/App.vue'
import appRouter from '@/router'
import { PROGRESS_STORAGE_KEY } from '@/stores'

import type { VueWrapper } from '@vue/test-utils'
import type { Router } from 'vue-router'

export interface MountedApp {
  wrapper: VueWrapper
  router: Router
}

/**
 * Shared harness for integration tests: mounts the whole `App` with a fresh
 * Pinia and a fresh memory-history Router, stubs the WebGL canvas and `fetch`
 * for mocap files so the flows run deterministically without network or GPU.
 */
export async function mountApp(initialPath = '/'): Promise<MountedApp> {
  const pinia = createPinia()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: appRouter.options.routes,
  })
  await router.push(initialPath)
  await router.isReady()

  const wrapper = mount(App, {
    global: {
      plugins: [pinia, router],
      stubs: { SkeletonCanvas: true, Transition: false },
    },
  })

  return { wrapper, router }
}

export function stubMocapFetch(): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const match = url.match(/\/mocap\/([a-z0-9-]+\.json)$/)
    if (match && match[1]) {
      try {
        const content = readFileSync(resolve(process.cwd(), 'public/mocap', match[1]), 'utf-8')
        return new Response(content, { status: 200, headers: { 'Content-Type': 'application/json' } })
      } catch {
        return new Response('Not found', { status: 404 })
      }
    }
    return new Response('Not found', { status: 404 })
  })
}

export function setupIntegrationEnvironment(): void {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', stubMocapFetch())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
}

export async function waitForRoute(router: Router, path: string): Promise<void> {
  await vi.waitFor(() => {
    if (router.currentRoute.value.path !== path) throw new Error(`not on ${path} yet`)
  })
  await flushPromises()
}

export function readStoredProgress(): Record<string, unknown> {
  const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
}
