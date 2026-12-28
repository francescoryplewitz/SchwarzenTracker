import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import { sessionKey } from '../setup/handlers/auth.js'
import { cancelAppleSignIn } from '../mocks/capacitor/appleSignIn.js'
import apiErrors from '../fixtures/apiErrors.json'
import currentUser from '../fixtures/currentUser.json'
import StartPage from '../../src/pages/startPage.vue'
import { setLocale } from '../../src/i18n/index.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import { enqueue, listEntries } from '../../src/offline/outbox.js'
import { stopSync } from '../../src/offline/sync.js'
import { session, sessionExpired } from '../../src/session/session.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

// No provider ids, so the test of the missing Google client id does not depend on the real ones
vi.mock('../../src/session/providerIds.js', () => ({ appleServiceId: '', appleRedirectUrl: '', googleWebClientId: '' }))

const mountPage = () => mountWithQuasar(StartPage).wrapper

const card = (wrapper, provider) => wrapper.find(`[data-test="login-card-${provider}"]`)
const loginError = wrapper => wrapper.find('[data-test="start-login-error"]')

beforeEach(() => {
  session.value = null
  sessionExpired.value = false
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await stopSync()
})

describe('StartPage', () => {
  it('shows the app name of the image and both logins', () => {
    const wrapper = mountPage()

    expect(wrapper.find('h1 img').attributes('alt')).toBe('SchwarzenTracker')
    expect(card(wrapper, 'apple').text()).toBe('Mit Apple anmelden')
    expect(card(wrapper, 'google').text()).toBe('Mit Google anmelden')
    expect(loginError(wrapper).exists()).toBe(false)
    expect(wrapper.find('[data-test="start-session-expired"]').exists()).toBe(false)
  })

  it('uses the language of the device', () => {
    setLocale('en')

    expect(card(mountPage(), 'apple').text()).toBe('Sign in with Apple')
  })

  it('locks both cards while the sign-in runs', async () => {
    let answerLogin
    server.use(http.post(apiUrl('/auth/login/apple'), () => new Promise((resolve) => {
      answerLogin = () => resolve(HttpResponse.json({ sessionKey, user: currentUser }))
    })))
    const wrapper = mountPage()

    await card(wrapper, 'apple').trigger('click')

    expect(card(wrapper, 'apple').attributes('disabled')).toBeDefined()
    expect(card(wrapper, 'google').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-test="login-card-apple-loading"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="login-card-google-loading"]').exists()).toBe(false)

    await vi.waitFor(() => expect(answerLogin).toBeDefined())
    answerLogin()
    await vi.waitFor(() => expect(session.value).toEqual({ provider: 'apple', key: sessionKey }))
  })

  it('shows no message when the dialog is closed', async () => {
    cancelAppleSignIn()
    const wrapper = mountPage()

    await card(wrapper, 'apple').trigger('click')
    await vi.waitFor(() => expect(card(wrapper, 'apple').attributes('disabled')).toBeUndefined())

    expect(loginError(wrapper).exists()).toBe(false)
    expect(session.value).toBe(null)
  })

  it.each([
    ['a rejected token', () => HttpResponse.json(apiErrors.loginFailed, { status: 401 }), 'Deine Anmeldung wurde nicht bestätigt.'],
    ['an unreachable provider', () => HttpResponse.json(apiErrors.loginUnavailable, { status: 503 }), 'Der Anmeldedienst ist gerade nicht erreichbar.'],
    ['a missing connection', () => HttpResponse.error(), 'Keine Verbindung zum Server.']
  ])('explains %s and allows another try', async (reason, response, text) => {
    server.use(http.post(apiUrl('/auth/login/apple'), response))
    const wrapper = mountPage()

    await card(wrapper, 'apple').trigger('click')
    await vi.waitFor(() => expect(loginError(wrapper).exists()).toBe(true))

    expect(loginError(wrapper).text()).toContain('Die Anmeldung hat nicht geklappt')
    expect(loginError(wrapper).text()).toContain(text)
    await vi.waitFor(() => expect(card(wrapper, 'google').attributes('disabled')).toBeUndefined())
  })

  it('fails with the general text while the Google client id is missing', async () => {
    const wrapper = mountPage()

    await card(wrapper, 'google').trigger('click')
    await flushPromises()

    expect(loginError(wrapper).text()).toContain('Etwas ist schiefgelaufen.')
  })

  it('tells that the session has expired', () => {
    sessionExpired.value = true

    expect(mountPage().find('[data-test="start-session-expired"]').text()).toContain('Deine Sitzung ist abgelaufen')
  })

  describe('Unsent entries of another user', () => {
    const find = name => document.querySelector(`[data-test="${name}"]`)
    let wrapper

    beforeEach(async () => {
      await setValue('me', { ...currentUser, id: currentUser.id + 1 })
      await enqueue({ kind: 'testCreate', entityId: 'a', payload: {} })
      wrapper = mountPage()
      await card(wrapper, 'apple').trigger('click')
      await vi.waitFor(() => expect(find('start-discard-dialog')).not.toBe(null))
    })

    it('are deleted only after a yes', async () => {
      expect(find('start-discard-dialog-message').textContent).toContain('noch eine Änderung eines anderen Kontos')

      find('start-discard-dialog-confirm').click()

      await vi.waitFor(() => expect(session.value).toEqual({ provider: 'apple', key: sessionKey }))
      expect((await getValue('me')).id).toBe(currentUser.id)
    })

    it('stay after a no, and the user can sign in again', async () => {
      find('start-discard-dialog-cancel').click()

      await vi.waitFor(() => expect(card(wrapper, 'apple').attributes('disabled')).toBeUndefined())
      expect(session.value).toBe(null)
      expect(await listEntries()).toHaveLength(1)
    })
  })

  describe('Test user', () => {
    it('starts without a login in dev builds', async () => {
      const wrapper = mountPage()

      await wrapper.find('[data-test="dev-login"]').trigger('click')

      await vi.waitFor(() => expect(session.value).toEqual({ provider: 'dev', key: null }))
    })

    it('is missing in production builds', () => {
      vi.stubEnv('DEV', false)

      const wrapper = mountPage()

      expect(card(wrapper, 'apple').exists()).toBe(true)
      expect(wrapper.find('[data-test="dev-login"]').exists()).toBe(false)
    })
  })
})
