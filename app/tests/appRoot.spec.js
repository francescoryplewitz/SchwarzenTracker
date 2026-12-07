import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from './setup/server.js'
import { apiUrl } from './setup/handlers/session.js'
import { setNetworkConnected } from './mocks/capacitor/network.js'
import apiErrors from './fixtures/apiErrors.json'
import currentUser from './fixtures/currentUser.json'
import exerciseSnapshot from './fixtures/exerciseSnapshot.json'
import AppRoot from '../src/appRoot.vue'
import { createAppRouter } from '../src/router.js'
import { startConnectivity } from '../src/offline/connectivity.js'
import { getValue, setValue } from '../src/offline/kvStore.js'
import { enqueue, hasUnsentEntries } from '../src/offline/outbox.js'
import { stopSync, syncBlocked, syncNow } from '../src/offline/sync.js'
import { deleteExercise, getExercise } from '../src/exercises/exerciseStore.js'
import { refreshFailedCount } from '../src/outbox/unsentEntries.js'
import { mountWithQuasar } from './setup/mountWithQuasar.js'

const mountApp = async (path) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(path)
  await router.isReady()
  const { wrapper } = mountWithQuasar(AppRoot, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

// Side menu and confirm dialog are teleported to the body
const find = selector => document.querySelector(`[data-test="${selector}"]`)

const click = async (selector) => {
  find(selector).click()
  await flushPromises()
}

const openMenu = async (wrapper) => {
  await wrapper.find('[data-test="app-menu-button"]').trigger('click')
  await flushPromises()
}

const failUserLoad = response => server.use(http.get(apiUrl('/user/current'), () => response))

// Lets the server reject the delete of the own exercise because a plan uses it
async function failDeleteOfOwnExercise () {
  await syncNow()
  server.use(http.delete(apiUrl('/exercises/:id'), () => HttpResponse.json(apiErrors.exerciseInUse, { status: 409 })))
  await deleteExercise(await getExercise(exerciseSnapshot[1].id))
  await syncNow()
  await refreshFailedCount()
}

beforeAll(async () => {
  await startConnectivity()
})

beforeEach(async () => {
  syncBlocked.value = null
  await setValue('me', currentUser)
  await refreshFailedCount()
})

afterEach(async () => {
  setNetworkConnected(true)
  await stopSync()
})

describe('AppRoot', () => {
  describe('Frame', () => {
    it('shows the login in the frame without menu, status and nav pill', async () => {
      setNetworkConnected(false)
      const { wrapper } = await mountApp('/login')

      expect(wrapper.find('[data-test="ui-app-frame-page"]').text()).toContain('Anmeldung')
      expect(wrapper.find('[data-test="app-menu-button"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="app-offline"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)
    })

    it('shows menu and nav pill only once the first navigation ended', async () => {
      const router = createAppRouter(createMemoryHistory())
      const { wrapper } = mountWithQuasar(AppRoot, { router })

      expect(wrapper.find('[data-test="ui-app-frame"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="app-menu-button"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)

      await router.isReady()
      await flushPromises()
      expect(wrapper.find('[data-test="app-menu-button"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(true)
    })

    it('shows the page in the frame with the nav pill bound to the route', async () => {
      const { wrapper } = await mountApp('/training')

      expect(wrapper.find('[data-test="ui-app-frame-page"]').text()).toContain('Training')
      expect(wrapper.find('[data-test="ui-nav-pill"]').text()).toContain('Pläne')
      expect(wrapper.find('[data-test="ui-nav-pill-training"]').attributes('aria-current')).toBe('page')
    })

    it('navigates with the nav pill', async () => {
      const { wrapper, router } = await mountApp('/training')

      await wrapper.find('[data-test="ui-nav-pill-exercises"]').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/exercises')
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Übungen')
      expect(wrapper.find('[data-test="ui-nav-pill-exercises"]').attributes('aria-current')).toBe('page')
    })

    it('keeps the exercises section active on the exercise detail', async () => {
      const { wrapper } = await mountApp(`/exercises/${exerciseSnapshot[0].id}`)

      expect(wrapper.find('[data-test="ui-nav-pill-exercises"]').attributes('aria-current')).toBe('page')
      expect(wrapper.find('[data-test="ui-nav-pill-training"]').attributes('aria-current')).toBeUndefined()
    })
  })

  describe('Status', () => {
    it('shows offline while the network is gone', async () => {
      const { wrapper } = await mountApp('/training')
      expect(wrapper.find('[data-test="app-offline"]').exists()).toBe(false)

      setNetworkConnected(false)
      await flushPromises()
      expect(wrapper.find('[data-test="app-offline"]').text()).toBe('Offline')

      setNetworkConnected(true)
      await flushPromises()
      expect(wrapper.find('[data-test="app-offline"]').exists()).toBe(false)
    })

    it('shows the update state while syncing', async () => {
      let answerUser
      server.use(http.get(apiUrl('/user/current'), () => new Promise((resolve) => {
        answerUser = () => resolve(HttpResponse.json(currentUser))
      })))
      const { wrapper } = await mountApp('/training')

      const sync = syncNow()
      await flushPromises()
      expect(wrapper.find('[data-test="app-syncing"]').text()).toBe('Wird aktualisiert …')

      answerUser()
      await sync
      await flushPromises()
      expect(wrapper.find('[data-test="app-syncing"]').exists()).toBe(false)
    })

    it('opens the login when the server session ended', async () => {
      failUserLoad(HttpResponse.json(apiErrors.authenticationRequired, { status: 401 }))
      const { wrapper, router } = await mountApp('/training')

      await expect(syncNow()).rejects.toThrow()
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/login')
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Anmeldung')

      await router.push('/training')
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/login')
    })

    it('asks for an app update instead of the page when the server no longer supports the app', async () => {
      failUserLoad(HttpResponse.json(apiErrors.appContractUnsupported, { status: 426 }))
      const { wrapper } = await mountApp('/training')

      await expect(syncNow()).rejects.toThrow()
      await flushPromises()

      expect(wrapper.find('[data-test="app-update-required"]').text()).toContain('Bitte aktualisiere die App')
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Neue Version')
      expect(wrapper.text()).not.toContain('Kommt bald')
    })
  })

  describe('Side menu', () => {
    it('opens the profile', async () => {
      const { wrapper, router } = await mountApp('/training')

      await openMenu(wrapper)
      await click('ui-side-menu-profile')

      expect(router.currentRoute.value.path).toBe('/profile')
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Profil')
    })

    it('signs out at once without unsent changes', async () => {
      const { wrapper, router } = await mountApp('/training')

      await openMenu(wrapper)
      expect(find('ui-side-menu-logout').innerHTML).toContain('mdi-logout')
      await click('ui-side-menu-logout')

      expect(find('ui-confirm-dialog')).toBe(null)
      expect(router.currentRoute.value.path).toBe('/login')
      expect(await getValue('me')).toBe(null)
    })

    it('asks before unsent changes are deleted and keeps them on cancel', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      const { wrapper, router } = await mountApp('/training')

      await openMenu(wrapper)
      await click('ui-side-menu-logout')
      expect(find('ui-confirm-dialog-message').textContent).toContain('gehen sie verloren')

      await click('ui-confirm-dialog-cancel')

      expect(router.currentRoute.value.path).toBe('/training')
      expect(await hasUnsentEntries()).toBe(true)
    })

    it('deletes unsent changes and signs out after the confirmation', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      const { wrapper, router } = await mountApp('/training')

      await openMenu(wrapper)
      await click('ui-side-menu-logout')
      await click('ui-confirm-dialog-confirm')

      expect(router.currentRoute.value.path).toBe('/login')
      expect(await hasUnsentEntries()).toBe(false)
      expect(await getValue('me')).toBe(null)
    })

    it('shows a failed logout on the profile', async () => {
      server.use(http.post(apiUrl('/dev/logout'), () => HttpResponse.error()))
      const { wrapper, router } = await mountApp('/training')

      await openMenu(wrapper)
      await click('ui-side-menu-logout')

      expect(router.currentRoute.value.path).toBe('/profile')
      expect(wrapper.find('[data-test="profile-logout-error"]').text()).toContain('Keine Verbindung zum Server.')
      expect(await getValue('me')).toEqual(currentUser)
    })

    it('forgets the failed logout once the profile is left', async () => {
      server.use(http.post(apiUrl('/dev/logout'), () => HttpResponse.error()))
      const { wrapper } = await mountApp('/training')
      await openMenu(wrapper)
      await click('ui-side-menu-logout')

      await wrapper.find('[data-test="ui-nav-pill-training"]').trigger('click')
      await flushPromises()
      await openMenu(wrapper)
      await click('ui-side-menu-profile')

      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Profil')
      expect(wrapper.find('[data-test="profile-logout-error"]').exists()).toBe(false)
    })
  })

  describe('Unsent entries', () => {
    it('shows neither counter nor menu entry while every change was sent', async () => {
      const { wrapper } = await mountApp('/training')

      expect(wrapper.find('[data-test="ui-icon-button-count"]').exists()).toBe(false)
      await openMenu(wrapper)
      expect(find('ui-side-menu-unsent')).toBe(null)
    })

    it('counts rejected changes at the menu button and in the side menu', async () => {
      await failDeleteOfOwnExercise()
      const { wrapper } = await mountApp('/training')

      expect(wrapper.find('[data-test="ui-icon-button-count"]').text()).toBe('1')
      await openMenu(wrapper)
      expect(find('ui-side-menu-unsent').textContent).toContain('Nicht übertragen')
      expect(find('ui-side-menu-unsent-count').textContent.trim()).toBe('1')
    })

    it('opens the unsent entries from the side menu without nav pill', async () => {
      await failDeleteOfOwnExercise()
      const { wrapper, router } = await mountApp('/training')

      await openMenu(wrapper)
      await click('ui-side-menu-unsent')

      expect(router.currentRoute.value.path).toBe('/unsent')
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Nicht übertragen')
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)
    })
  })
})
