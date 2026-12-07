import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import apiErrors from '../fixtures/apiErrors.json'
import currentUser from '../fixtures/currentUser.json'
import DevLoginPage from '../../src/pages/devLoginPage.vue'
import { createAppRouter } from '../../src/router.js'
import { getValue } from '../../src/offline/kvStore.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const mountPage = async () => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/login')
  await router.isReady()
  const { wrapper } = mountWithQuasar(DevLoginPage, { router })
  await flushPromises()
  return { wrapper, router }
}

const failDevUsers = response => server.use(http.get(apiUrl('/dev/users'), () => response))

describe('DevLoginPage', () => {
  describe('User list', () => {
    it('shows a loading state, then every dev user with name and email', async () => {
      const router = createAppRouter(createMemoryHistory())
      const { wrapper } = mountWithQuasar(DevLoginPage, { router })

      expect(wrapper.find('[data-test="dev-login-loading"]').exists()).toBe(true)
      await flushPromises()

      expect(wrapper.find('[data-test="dev-login-loading"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="dev-login-user-1-label"]').text()).toBe('Standard User')
      expect(wrapper.find('[data-test="dev-login-user-1-value"]').text()).toBe('user@example.com')
      expect(wrapper.find('[data-test="dev-login-user-2-label"]').text()).toBe('Admin User')
    })

    it('shows an empty state without dev users', async () => {
      failDevUsers(HttpResponse.json([]))

      const { wrapper } = await mountPage()

      expect(wrapper.find('[data-test="ui-empty-state"]').text()).toContain('Keine Nutzer gefunden')
    })

    it('shows the error and loads again on retry', async () => {
      failDevUsers(HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'Database down' }, { status: 500 }))
      const { wrapper } = await mountPage()

      const banner = wrapper.find('[data-test="dev-login-load-error"]')
      expect(banner.text()).toContain('Die Nutzer konnten nicht geladen werden.')
      expect(banner.text()).toContain('Auf dem Server ist ein Fehler aufgetreten.')
      expect(banner.text()).not.toContain('Database down')

      server.resetHandlers()
      await wrapper.find('[data-test="dev-login-retry"]').trigger('click')
      await flushPromises()

      expect(wrapper.find('[data-test="dev-login-load-error"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="dev-login-user-1"]').exists()).toBe(true)
    })

    it('shows the connection error when the server is not reachable', async () => {
      failDevUsers(HttpResponse.error())

      const { wrapper } = await mountPage()

      expect(wrapper.find('[data-test="dev-login-load-error"]').text()).toContain('Keine Verbindung zum Server.')
    })
  })

  describe('Login', () => {
    it('signs in as the chosen user, stores me and opens the training', async () => {
      let body
      server.use(http.post(apiUrl('/dev/config'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(body)
      }))
      const { wrapper, router } = await mountPage()

      await wrapper.find('[data-test="dev-login-user-1"]').trigger('click')
      await flushPromises()

      expect(body).toEqual({ userId: currentUser.id, roles: currentUser.roles })
      expect(await getValue('me')).toEqual(currentUser)
      expect(router.currentRoute.value.path).toBe('/training')
    })

    it('stays on the login with the error when the server is not reachable', async () => {
      server.use(http.post(apiUrl('/dev/config'), () => HttpResponse.error()))
      const { wrapper, router } = await mountPage()

      await wrapper.find('[data-test="dev-login-user-1"]').trigger('click')
      await flushPromises()

      const banner = wrapper.find('[data-test="dev-login-error"]')
      expect(banner.text()).toContain('Die Anmeldung hat nicht geklappt.')
      expect(banner.text()).toContain('Keine Verbindung zum Server.')
      expect(router.currentRoute.value.path).toBe('/login')
      expect(await getValue('me')).toBe(null)
    })

    it('asks for an app update when the server no longer supports the app', async () => {
      server.use(http.get(apiUrl('/user/current'), () => HttpResponse.json(apiErrors.appContractUnsupported, { status: 426 })))
      const { wrapper, router } = await mountPage()

      await wrapper.find('[data-test="dev-login-user-1"]').trigger('click')
      await flushPromises()

      expect(wrapper.find('[data-test="dev-login-error"]').text()).toContain('Bitte aktualisiere die App.')
      expect(router.currentRoute.value.path).toBe('/login')
    })
  })
})
