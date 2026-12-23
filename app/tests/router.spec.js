import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import AppRoot from '../src/appRoot.vue'
import { createAppRouter, scrollBehavior } from '../src/router.js'
import { syncBlocked } from '../src/offline/sync.js'
import { mountWithQuasar } from './setup/mountWithQuasar.js'

const mountApp = async (path) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(path)
  await router.isReady()
  const { wrapper } = mountWithQuasar(AppRoot, { router })
  await flushPromises()
  return { wrapper, router }
}

const pageTitle = wrapper => wrapper.find('[data-test="ui-app-page-header-title"]').text()

beforeEach(() => {
  syncBlocked.value = null
})

describe('router', () => {
  it('starts a new page at the top', async () => {
    expect(await scrollBehavior({}, {}, null)).toEqual({ top: 0 })
  })

  it('returns to the saved position on back once the page is tall enough', async () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: 3000, configurable: true })

    expect(await scrollBehavior({}, {}, { left: 0, top: 640 })).toEqual({ left: 0, top: 640 })
    delete document.documentElement.scrollHeight
  })

  it('gives up waiting for the height after one second', async () => {
    vi.useFakeTimers()
    const position = scrollBehavior({}, {}, { left: 0, top: 5000 })

    await vi.advanceTimersByTimeAsync(1100)

    expect(await position).toEqual({ left: 0, top: 5000 })
    vi.useRealTimers()
  })

  it('redirects the start path to training', async () => {
    const { wrapper, router } = await mountApp('/')

    expect(router.currentRoute.value.path).toBe('/training')
    expect(pageTitle(wrapper)).toBe('Workouts')
  })

  // No stored user before the first sync: the pages open from the local store
  it.each([
    ['/plans', 'Pläne'],
    ['/exercises', 'Übungen'],
    ['/statistics', 'Statistik'],
    ['/profile', 'Profil']
  ])('renders the page for %s', async (path, title) => {
    const { wrapper } = await mountApp(path)

    expect(pageTitle(wrapper)).toBe(title)
  })

  it('stays on the page when the server rejected the user', async () => {
    syncBlocked.value = 'auth'

    const { wrapper, router } = await mountApp('/training')

    expect(router.currentRoute.value.path).toBe('/training')
    expect(pageTitle(wrapper)).toBe('Workouts')
  })
})
