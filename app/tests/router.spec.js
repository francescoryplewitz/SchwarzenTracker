import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import currentUser from './fixtures/currentUser.json'
import AppRoot from '../src/appRoot.vue'
import { createAppRouter } from '../src/router.js'
import { setValue } from '../src/offline/kvStore.js'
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
  describe('Signed in', () => {
    beforeEach(async () => {
      await setValue('me', currentUser)
    })

    it('redirects the start path to training', async () => {
      const { wrapper, router } = await mountApp('/')

      expect(router.currentRoute.value.path).toBe('/training')
      expect(pageTitle(wrapper)).toBe('Training')
    })

    it.each([
      ['/plans', 'Pläne'],
      ['/exercises', 'Übungen'],
      ['/statistics', 'Statistik'],
      ['/profile', 'Profil'],
      ['/login', 'Anmeldung']
    ])('renders the page for %s', async (path, title) => {
      const { wrapper } = await mountApp(path)

      expect(pageTitle(wrapper)).toBe(title)
    })
  })

  describe('Session ended on the server', () => {
    beforeEach(async () => {
      await setValue('me', currentUser)
      syncBlocked.value = 'auth'
    })

    it.each(['/training', '/profile'])('sends %s to the login although the user is stored', async (path) => {
      const { router } = await mountApp(path)

      expect(router.currentRoute.value.path).toBe('/login')
    })
  })

  describe('Signed out', () => {
    it.each(['/', '/training', '/profile'])('sends %s to the login', async (path) => {
      const { wrapper, router } = await mountApp(path)

      expect(router.currentRoute.value.path).toBe('/login')
      expect(pageTitle(wrapper)).toBe('Anmeldung')
    })
  })
})
