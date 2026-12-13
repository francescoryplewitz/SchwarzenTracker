import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import AppRoot from '../src/appRoot.vue'
import { createAppRouter } from '../src/router.js'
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
  it('redirects the start path to training', async () => {
    const { wrapper, router } = await mountApp('/')

    expect(router.currentRoute.value.path).toBe('/training')
    expect(pageTitle(wrapper)).toBe('Training')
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
    expect(pageTitle(wrapper)).toBe('Training')
  })
})
