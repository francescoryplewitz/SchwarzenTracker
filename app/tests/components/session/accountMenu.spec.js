import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import { cancelAppleSignIn } from '../../mocks/capacitor/appleSignIn.js'
import { failSecureStorage } from '../../mocks/capacitor/secureStorage.js'
import { setNetworkConnected } from '../../mocks/capacitor/network.js'
import apiErrors from '../../fixtures/apiErrors.json'
import currentUser from '../../fixtures/currentUser.json'
import AccountMenu from '../../../src/components/session/accountMenu.vue'
import { getValue, setValue } from '../../../src/offline/kvStore.js'
import { startConnectivity } from '../../../src/offline/connectivity.js'
import { enqueue } from '../../../src/offline/outbox.js'
import { session } from '../../../src/session/session.js'
import { refreshCurrentUser } from '../../../src/session/currentUser.js'
import { stopSync } from '../../../src/offline/sync.js'
import '../../../src/exercises/exerciseStore.js'
import { appleAccountDeletion } from '../../setup/handlers/auth.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import '../../setup/signedIn.js'

const mountMenu = async () => {
  const { wrapper } = mountWithQuasar(AccountMenu, { props: { open: true, items: [] }, attachTo: document.body })
  await flushPromises()
  return { wrapper }
}

// The dialogs are teleported to the body
const find = selector => document.querySelector(`[data-test="${selector}"]`)

const click = async (selector) => {
  find(selector).click()
  await flushPromises()
}

const isSelected = (wrapper, locale) => wrapper.find(`[data-test="account-locale-${locale}"]`).attributes('aria-checked') === 'true'

beforeAll(async () => {
  await startConnectivity()
})

beforeEach(async () => {
  await setValue('me', currentUser)
  await refreshCurrentUser()
})

// Cancels a sync the language change started
afterEach(async () => {
  await stopSync()
})

describe('AccountMenu', () => {
  it('shows the menu without user data before the first sync', async () => {
    await setValue('me', null)
    await refreshCurrentUser()

    const { wrapper } = await mountMenu()

    expect(find('ui-side-menu-signOut')).not.toBe(null)
    expect(wrapper.find('[data-test="account-name"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="account-locale-error"]').exists()).toBe(false)
  })

  it('shows name and email of the current user', async () => {
    const { wrapper } = await mountMenu()

    expect(wrapper.find('[data-test="account-name"]').text()).toBe('Standard User')
    expect(wrapper.find('[data-test="account-email"]').text()).toBe('user@example.com')
  })

  it('names the account when the user has no name', async () => {
    await setValue('me', { ...currentUser, firstName: null, lastName: null })
    await refreshCurrentUser()

    const { wrapper } = await mountMenu()

    expect(wrapper.find('[data-test="account-name"]').text()).toBe('Konto')
  })

  describe('Sign-out', () => {
    it('asks first and signs out after the confirmation', async () => {
      await mountMenu()

      await click('ui-side-menu-signOut')
      expect(find('account-sign-out-dialog-message').textContent).toContain('Deine Daten werden von diesem Gerät entfernt')
      expect(session.value).not.toBe(null)
      await click('account-sign-out-dialog-confirm')

      await vi.waitFor(() => expect(session.value).toBe(null))
      expect(await getValue('me')).toBe(null)
    })

    it('keeps the session when the user cancels', async () => {
      await mountMenu()

      await click('ui-side-menu-signOut')
      await click('account-sign-out-dialog-cancel')

      expect(session.value).not.toBe(null)
    })

    it.each([
      [1, 'Eine Änderung ist noch nicht übertragen und geht verloren.'],
      [2, '2 Änderungen sind noch nicht übertragen und gehen verloren.']
    ])('names %i unsent entries', async (count, text) => {
      for (let number = 0; number < count; number++) {
        await enqueue({ kind: 'testCreate', entityId: `${number}`, payload: {} })
      }
      await mountMenu()

      await click('ui-side-menu-signOut')

      expect(find('account-sign-out-dialog-message').textContent).toContain(text)
    })

    it('shows an error when the device keeps the key', async () => {
      failSecureStorage()
      const { wrapper } = await mountMenu()

      await click('ui-side-menu-signOut')
      await click('account-sign-out-dialog-confirm')

      await vi.waitFor(() => expect(wrapper.find('[data-test="account-error"]').text()).toContain('Das Abmelden hat nicht geklappt'))
      expect(session.value).not.toBe(null)
    })
  })

  describe('Account deletion', () => {
    const accountError = wrapper => wrapper.find('[data-test="account-error"]')

    it('is not offered to the shared mock user of the development backend', async () => {
      session.value = { provider: 'dev', key: null }
      await mountMenu()

      expect(find('ui-side-menu-delete')).toBe(null)
      expect(find('ui-side-menu-signOut')).not.toBe(null)
    })

    it('deletes the account after the confirmation', async () => {
      await mountMenu()

      await click('ui-side-menu-delete')
      expect(find('account-delete-dialog-message').textContent).toContain('Das kannst Du nicht rückgängig machen.')
      expect(find('account-delete-dialog-message').textContent).not.toContain('Apple')
      expect(session.value).not.toBe(null)
      await click('account-delete-dialog-confirm')

      await vi.waitFor(() => expect(session.value).toBe(null))
    })

    it('needs a connection', async () => {
      setNetworkConnected(false)
      const { wrapper } = await mountMenu()

      await click('ui-side-menu-delete')

      expect(find('account-delete-dialog')).toBe(null)
      expect(accountError(wrapper).text()).toContain('Dein Konto wurde nicht gelöscht')
      expect(accountError(wrapper).text()).toContain('Keine Verbindung zum Server.')

      await wrapper.setProps({ open: false })
      expect(accountError(wrapper).exists()).toBe(false)
      setNetworkConnected(true)
    })

    it('shows the error text and keeps the data when the server fails', async () => {
      server.use(http.delete(apiUrl('/user/current'), () => HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'Boom' }, { status: 500 })))
      const { wrapper } = await mountMenu()

      await click('ui-side-menu-delete')
      await click('account-delete-dialog-confirm')

      await vi.waitFor(() => expect(accountError(wrapper).text()).toContain('Auf dem Server ist ein Fehler aufgetreten.'))
      expect(session.value).not.toBe(null)
      expect(await getValue('me')).toEqual(currentUser)
    })

    it('says that the deletion is not confirmed when the answer is lost', async () => {
      server.use(http.delete(apiUrl('/user/current'), () => HttpResponse.error()))
      const { wrapper } = await mountMenu()

      await click('ui-side-menu-delete')
      await click('account-delete-dialog-confirm')

      await vi.waitFor(() => expect(accountError(wrapper).text()).toContain('Dein Konto kann schon gelöscht sein'))
      expect(accountError(wrapper).text()).not.toContain('wurde nicht gelöscht')
    })

    it('locks the language while the server deletes', async () => {
      let answer
      let localeSaved = false
      server.use(
        http.delete(apiUrl('/user/current'), () => new Promise((resolve) => {
          answer = () => resolve(new HttpResponse(null, { status: 204 }))
        })),
        http.patch(apiUrl('/user/locale'), () => {
          localeSaved = true
          return HttpResponse.json(currentUser)
        })
      )
      const { wrapper } = await mountMenu()
      await click('ui-side-menu-delete')
      await click('account-delete-dialog-confirm')
      await vi.waitFor(() => expect(answer).toBeDefined())

      await wrapper.find('[data-test="account-locale-en"]').trigger('click')
      answer()

      await vi.waitFor(() => expect(session.value).toBe(null))
      expect(localeSaved).toBe(false)
    })

    describe('Apple account', () => {
      beforeEach(() => {
        session.value = { provider: 'apple', key: 'apple-key' }
        server.use(appleAccountDeletion)
      })

      it('announces the new sign-in at Apple', async () => {
        await mountMenu()

        await click('ui-side-menu-delete')

        expect(find('account-delete-dialog-message').textContent).toContain('noch einmal mit Apple an')
      })

      it('cancels the deletion without a message when the sign-in is canceled', async () => {
        cancelAppleSignIn()
        const { wrapper } = await mountMenu()

        await click('ui-side-menu-delete')
        await click('account-delete-dialog-confirm')
        await vi.waitFor(() => expect(find('ui-side-menu-delete').disabled).toBe(false))

        expect(accountError(wrapper).exists()).toBe(false)
        expect(session.value).not.toBe(null)
      })

      it('asks for the right Apple ID when another one confirmed', async () => {
        server.use(http.delete(apiUrl('/user/current'), () => HttpResponse.json(apiErrors.accountDeletionForbidden, { status: 403 })))
        const { wrapper } = await mountMenu()

        await click('ui-side-menu-delete')
        await click('account-delete-dialog-confirm')

        await vi.waitFor(() => expect(accountError(wrapper).text()).toContain('mit der Du in der App angemeldet bist'))
        expect(session.value).not.toBe(null)
      })
    })
  })

  describe('Language', () => {
    it('marks the language of the profile', async () => {
      const { wrapper } = await mountMenu()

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
      const { wrapper } = await mountMenu()

      await wrapper.find('[data-test="account-locale-en"]').trigger('click')
      await vi.waitFor(() => expect(snapshotRequested).toBe(true))
      await flushPromises()

      expect(body).toEqual({ locale: 'en' })
      expect(isSelected(wrapper, 'en')).toBe(true)
      expect(find('ui-side-menu-signOut').textContent).toContain('Sign out')
    })

    it('keeps the language and shows the error when saving fails', async () => {
      server.use(http.patch(apiUrl('/user/locale'), () => HttpResponse.json(apiErrors.localeValidationFailed, { status: 422 })))
      const { wrapper } = await mountMenu()

      await wrapper.find('[data-test="account-locale-en"]').trigger('click')
      await flushPromises()

      const banner = wrapper.find('[data-test="account-locale-error"]')
      expect(banner.text()).toContain('Die Sprache konnte nicht gespeichert werden.')
      expect(banner.text()).toContain('Bitte prüfe Deine Eingaben.')
      expect(isSelected(wrapper, 'de')).toBe(true)
      expect(find('ui-side-menu-signOut').textContent).toContain('Abmelden')
    })

    it('shows the connection error offline', async () => {
      server.use(http.patch(apiUrl('/user/locale'), () => HttpResponse.error()))
      const { wrapper } = await mountMenu()

      await wrapper.find('[data-test="account-locale-en"]').trigger('click')
      await flushPromises()

      expect(wrapper.find('[data-test="account-locale-error"]').text()).toContain('Keine Verbindung zum Server.')
    })
  })
})
