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
import { setValue } from '../../src/offline/kvStore.js'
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
  return { wrapper }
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
  it('shows the page without user data before the first sync', async () => {
    await setValue('me', null)
    await refreshCurrentUser()

    const { wrapper } = await mountPage()

    expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Profil')
    expect(wrapper.find('[data-test="profile-user-title"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="profile-locale-error"]').exists()).toBe(false)
  })

  it('shows name and email of the current user', async () => {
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
})
