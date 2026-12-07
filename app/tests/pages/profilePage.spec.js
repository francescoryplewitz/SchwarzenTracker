import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import apiErrors from '../fixtures/apiErrors.json'
import currentUser from '../fixtures/currentUser.json'
import ProfilePage from '../../src/pages/profilePage.vue'
import { createAppRouter } from '../../src/router.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import { refreshCurrentUser } from '../../src/session/currentUser.js'
import { stopSync } from '../../src/offline/sync.js'
import '../../src/exercises/exerciseStore.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const mountPage = async () => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/profile')
  await router.isReady()
  const { wrapper } = mountWithQuasar(ProfilePage, { router })
  await flushPromises()
  return { wrapper, router }
}

const isSelected = (wrapper, locale) => wrapper.find(`[data-test="profile-locale-${locale}"]`).attributes('aria-current') === 'true'

beforeEach(async () => {
  await setValue('me', currentUser)
  await refreshCurrentUser()
})

// Cancels a sync the language change started
afterEach(async () => {
  await stopSync()
})

describe('ProfilePage', () => {
  it('shows name and email of the signed-in user', async () => {
    const { wrapper } = await mountPage()

    expect(wrapper.find('[data-test="profile-user-title"]').text()).toBe('Standard User')
    expect(wrapper.find('[data-test="profile-user-meta"]').text()).toBe('user@example.com')
  })

  describe('Language', () => {
    it('marks the language of the profile', async () => {
      const { wrapper } = await mountPage()

      expect(isSelected(wrapper, 'de')).toBe(true)
      expect(isSelected(wrapper, 'en')).toBe(false)
    })

    it('saves the chosen language, switches the texts and reloads the snapshot', async () => {
      let body
      let snapshotRequested = false
      server.use(
        http.patch(apiUrl('/user/locale'), async ({ request }) => {
          body = await request.json()
          return HttpResponse.json({ ...currentUser, locale: body.locale })
        }),
        // The server answers with the stored profile language from now on
        http.get(apiUrl('/user/current'), () => HttpResponse.json({ ...currentUser, locale: body.locale })),
        http.get(apiUrl('/exercises/snapshot'), () => {
          snapshotRequested = true
          return HttpResponse.json([])
        })
      )
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="profile-locale-en"]').trigger('click')
      await vi.waitFor(() => expect(snapshotRequested).toBe(true))
      await flushPromises()

      expect(body).toEqual({ locale: 'en' })
      expect(isSelected(wrapper, 'en')).toBe(true)
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Profile')
      expect(wrapper.find('[data-test="profile-logout"]').text()).toBe('Sign out')
    })

    it('keeps the language and shows the error when saving fails', async () => {
      server.use(http.patch(apiUrl('/user/locale'), () => HttpResponse.json(apiErrors.localeValidationFailed, { status: 422 })))
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="profile-locale-en"]').trigger('click')
      await flushPromises()

      const banner = wrapper.find('[data-test="profile-locale-error"]')
      expect(banner.text()).toContain('Die Sprache konnte nicht gespeichert werden.')
      expect(banner.text()).toContain('Bitte prüfe Deine Eingaben.')
      expect(isSelected(wrapper, 'de')).toBe(true)
      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Profil')
    })

    it('shows the connection error offline', async () => {
      server.use(http.patch(apiUrl('/user/locale'), () => HttpResponse.error()))
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="profile-locale-en"]').trigger('click')
      await flushPromises()

      expect(wrapper.find('[data-test="profile-locale-error"]').text()).toContain('Keine Verbindung zum Server.')
    })
  })

  describe('Logout', () => {
    it('signs out, deletes the local data and opens the login', async () => {
      const { wrapper, router } = await mountPage()

      await wrapper.find('[data-test="profile-logout"]').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/login')
      expect(await getValue('me')).toBe(null)
    })

    it('stays on the profile with the error when the server is not reachable', async () => {
      server.use(http.post(apiUrl('/dev/logout'), () => HttpResponse.error()))
      const { wrapper, router } = await mountPage()

      await wrapper.find('[data-test="profile-logout"]').trigger('click')
      await flushPromises()

      const banner = wrapper.find('[data-test="profile-logout-error"]')
      expect(banner.text()).toContain('Die Abmeldung hat nicht geklappt.')
      expect(banner.text()).toContain('Keine Verbindung zum Server.')
      expect(router.currentRoute.value.path).toBe('/profile')
      expect(await getValue('me')).toEqual(currentUser)
    })
  })
})
