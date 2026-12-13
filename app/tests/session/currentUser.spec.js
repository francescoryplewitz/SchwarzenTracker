import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import currentUserFixture from '../fixtures/currentUser.json'
import apiErrors from '../fixtures/apiErrors.json'
import { i18n } from '../../src/i18n/index.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import { lastSyncedAt, syncBlocked, syncNow } from '../../src/offline/sync.js'
import { changeLocale, currentUser, fullName, refreshCurrentUser, startSession } from '../../src/session/currentUser.js'

const storedUser = { ...currentUserFixture, firstName: 'Gespeichert', locale: 'en' }

// Records the requests to one endpoint so specs can assert their bodies
function recordRequests (method, path, response) {
  const bodies = []
  server.use(http[method](apiUrl(path), async ({ request }) => {
    bodies.push(await request.json())
    return response()
  }))
  return bodies
}

beforeEach(() => {
  currentUser.value = null
  syncBlocked.value = null
})

describe('currentUser session', () => {
  describe('Loading me', () => {
    it('stores the user of the server after a sync', async () => {
      await syncNow()

      expect(await getValue('me')).toEqual(currentUserFixture)
      await vi.waitFor(() => expect(currentUser.value).toEqual(currentUserFixture))
    })

    it('blocks the sync with auth when the server rejects the user', async () => {
      server.use(http.get(apiUrl('/user/current'), () => HttpResponse.json(apiErrors.authenticationRequired, { status: 401 })))

      await expect(syncNow()).rejects.toThrow()

      expect(syncBlocked.value).toBe('auth')
    })

    it('has no user without stored me', async () => {
      await refreshCurrentUser()

      expect(currentUser.value).toBe(null)
    })
  })

  it('joins the optional names', () => {
    expect(fullName({ firstName: 'Anna', lastName: null })).toBe('Anna')
    expect(fullName(currentUserFixture)).toBe('Standard User')
  })

  describe('Language', () => {
    beforeEach(async () => {
      await setValue('me', currentUserFixture)
      await refreshCurrentUser()
    })

    it('saves the language in the profile and switches the app', async () => {
      const bodies = recordRequests('patch', '/user/locale', () => HttpResponse.json({ ...currentUserFixture, locale: 'en' }))

      await changeLocale('en')

      expect(bodies).toEqual([{ locale: 'en' }])
      expect(currentUser.value.locale).toBe('en')
      expect(i18n.global.locale.value).toBe('en')
      expect((await getValue('me')).locale).toBe('en')
    })

    it('keeps the language when saving fails', async () => {
      server.use(http.patch(apiUrl('/user/locale'), () => HttpResponse.json(apiErrors.localeValidationFailed, { status: 422 })))

      await expect(changeLocale('en')).rejects.toThrow()

      expect(currentUser.value.locale).toBe('de')
      expect(i18n.global.locale.value).toBe('de')
      expect((await getValue('me')).locale).toBe('de')
    })
  })

  it('reloads the user whenever a sync finished', async () => {
    await setValue('me', storedUser)

    lastSyncedAt.value = new Date().toISOString()

    await vi.waitFor(() => expect(currentUser.value?.firstName).toBe('Gespeichert'))
  })
  // Runs last: startSession wires the sync triggers for the rest of the file
  describe('App start', () => {
    it('shows the stored user with its language at once and refreshes it with the first sync', async () => {
      await setValue('me', storedUser)
      let answerUser
      server.use(http.get(apiUrl('/user/current'), () => new Promise((resolve) => {
        answerUser = () => resolve(HttpResponse.json(currentUserFixture))
      })))

      const start = startSession()
      await vi.waitFor(() => expect(answerUser).toBeDefined())
      expect(currentUser.value.firstName).toBe('Gespeichert')
      expect(i18n.global.locale.value).toBe('en')

      answerUser()
      await start
      await vi.waitFor(() => expect(currentUser.value.firstName).toBe('Standard'))
      expect(i18n.global.locale.value).toBe('de')
    })
  })
})
