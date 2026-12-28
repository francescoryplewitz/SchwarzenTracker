import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from './setup/server.js'
import { apiUrl } from './setup/handlers/session.js'
import { fireBackButton } from './mocks/capacitor/app.js'
import { setNetworkConnected } from './mocks/capacitor/network.js'
import apiErrors from './fixtures/apiErrors.json'
import currentUser from './fixtures/currentUser.json'
import exerciseSnapshot from './fixtures/exerciseSnapshot.json'
import AppRoot from '../src/appRoot.vue'
import { createAppRouter } from '../src/router.js'
import { startConnectivity } from '../src/offline/connectivity.js'
import { setValue } from '../src/offline/kvStore.js'
import { stopSync, syncBlocked, syncNow } from '../src/offline/sync.js'
import { deleteExercise, getExercise } from '../src/exercises/exerciseStore.js'
import { refreshFailedCount } from '../src/outbox/unsentEntries.js'
import { mountWithQuasar } from './setup/mountWithQuasar.js'
import { testSession } from './setup/signedIn.js'
import { session } from '../src/session/session.js'
import { refreshCurrentUser } from '../src/session/currentUser.js'

const mountApp = async (path) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(path)
  await router.isReady()
  const { wrapper } = mountWithQuasar(AppRoot, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

// Dialogs are teleported to the body
const find = selector => document.querySelector(`[data-test="${selector}"]`)

const click = async (selector) => {
  find(selector).click()
  await flushPromises()
}

// Swipe from the left edge to the right, like a finger on the phone
const edgeSwipe = async (wrapper) => {
  const frame = wrapper.find('[data-test="ui-app-frame"]')
  await frame.trigger('touchstart', { touches: [{ clientX: 5, clientY: 300 }] })
  await frame.trigger('touchmove', { touches: [{ clientX: 150, clientY: 300 }] })
  await frame.trigger('touchend', { changedTouches: [{ clientX: 150, clientY: 300 }] })
  await flushPromises()
}

const openMenu = edgeSwipe
const isMenuOpen = wrapper => wrapper.find('[data-test="ui-app-frame-stage"]').attributes('inert') === 'true'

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
  await refreshCurrentUser()
  await refreshFailedCount()
})

afterEach(async () => {
  setNetworkConnected(true)
  await stopSync()
})

describe('AppRoot', () => {
  describe('Frame', () => {
    it('shows the nav pill only once the first navigation ended', async () => {
      const router = createAppRouter(createMemoryHistory())
      const { wrapper } = mountWithQuasar(AppRoot, { router })

      expect(wrapper.find('[data-test="ui-app-frame"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)

      await router.isReady()
      await flushPromises()
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(true)
    })

    it('opens the side menu with a swipe from the left edge on a main page', async () => {
      const { wrapper } = await mountApp('/training')
      expect(isMenuOpen(wrapper)).toBe(false)

      await edgeSwipe(wrapper)

      expect(isMenuOpen(wrapper)).toBe(true)
      expect(find('account-name').textContent).toContain('Standard User')
    })

    it('presses back with a swipe from the left edge on a sub page', async () => {
      await syncNow()
      const { wrapper, router } = await mountApp(`/exercises/${exerciseSnapshot[0].id}`)
      expect(wrapper.find('[data-test="ui-action-bar-start"] [data-test="exercise-back"]').exists()).toBe(true)

      await edgeSwipe(wrapper)

      expect(router.currentRoute.value.path).toBe('/exercises')
      expect(isMenuOpen(wrapper)).toBe(false)
    })

    it('shows the page in the frame with the nav pill bound to the route', async () => {
      const { wrapper } = await mountApp('/training')

      expect(wrapper.find('[data-test="ui-app-frame-page"]').text()).toContain('Workouts')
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

    it('hides the nav pill on a detail page', async () => {
      const { wrapper } = await mountApp(`/exercises/${exerciseSnapshot[0].id}`)

      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)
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

    it('leaves for the start page when the server rejects the session', async () => {
      failUserLoad(HttpResponse.json(apiErrors.authenticationRequired, { status: 401 }))
      const { wrapper, router } = await mountApp('/training')
      await openMenu(wrapper)

      await expect(syncNow()).rejects.toThrow()

      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/start'))
      await flushPromises()
      expect(wrapper.find('[data-test="start-session-expired"]').text()).toContain('Deine Sitzung ist abgelaufen')
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)
      expect(isMenuOpen(wrapper)).toBe(false)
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

  describe('Start page', () => {
    beforeEach(() => {
      session.value = null
    })

    it('shows neither nav pill, status nor side menu', async () => {
      setNetworkConnected(false)
      const { wrapper } = await mountApp('/start')

      await edgeSwipe(wrapper)

      expect(wrapper.find('[data-test="login-card-apple"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="app-offline"]').exists()).toBe(false)
      expect(find('ui-side-menu')).toBe(null)
    })

    it('opens the app after the sign-in', async () => {
      const { wrapper, router } = await mountApp('/start')

      await wrapper.find('[data-test="login-card-apple"]').trigger('click')

      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/training'))
      await flushPromises()
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(true)
    })

    it('shows the start page after the sign-out', async () => {
      session.value = testSession
      const { wrapper, router } = await mountApp('/training')
      await openMenu(wrapper)

      await click('ui-side-menu-signOut')
      await click('account-sign-out-dialog-confirm')

      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/start'))
      await flushPromises()
      expect(wrapper.find('[data-test="login-card-apple"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="start-session-expired"]').exists()).toBe(false)
    })
  })

  describe('Android back gesture', () => {
    it('closes the menu instead of leaving the page', async () => {
      const { wrapper, router } = await mountApp('/training')
      await router.push('/exercises')
      await flushPromises()
      await openMenu(wrapper)

      fireBackButton(true)
      router.back()
      await vi.waitFor(() => expect(isMenuOpen(wrapper)).toBe(false))
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/exercises')

      router.back()
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/training'))
    })

    it('closes only the dialog above the menu', async () => {
      const { wrapper } = await mountApp('/training')
      await openMenu(wrapper)
      await click('ui-side-menu-signOut')

      fireBackButton(false)
      await flushPromises()

      expect(isMenuOpen(wrapper)).toBe(true)
    })

    it('closes the menu on the first page', async () => {
      const { wrapper } = await mountApp('/training')
      await openMenu(wrapper)

      fireBackButton(false)
      await flushPromises()

      expect(isMenuOpen(wrapper)).toBe(false)
    })
  })

  describe('Unsent entries', () => {
    it('shows neither counter nor menu entry while every change was sent', async () => {
      const { wrapper } = await mountApp('/training')

      await openMenu(wrapper)
      expect(find('ui-side-menu-unsent')).toBe(null)
    })

    it('counts rejected changes in the side menu', async () => {
      await failDeleteOfOwnExercise()
      const { wrapper } = await mountApp('/training')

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
      expect(isMenuOpen(wrapper)).toBe(false)
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Nicht übertragen')
      expect(wrapper.find('[data-test="ui-nav-pill"]').exists()).toBe(false)
    })
  })
})
