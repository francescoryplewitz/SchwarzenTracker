import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import currentUserFixture from '../fixtures/currentUser.json'
import devUsers from '../fixtures/devUsers.json'
import apiErrors from '../fixtures/apiErrors.json'
import { i18n } from '../../src/i18n/index.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import { enqueue, hasUnsentEntries, registerSender } from '../../src/offline/outbox.js'
import { lastSyncedAt, syncBlocked, syncNow } from '../../src/offline/sync.js'
import {
  changeLocale, currentUser, fullName, loadDevUsers, loginAs, logout, refreshCurrentUser, startSession
} from '../../src/session/currentUser.js'
import { restState, startRest } from '../../src/workouts/restTimer.js'
import { scheduledNotifications } from '../mocks/capacitor/localNotifications.js'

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

    it('blocks the sync with auth when the server session ended', async () => {
      server.use(http.get(apiUrl('/user/current'), () => HttpResponse.json(apiErrors.authenticationRequired, { status: 401 })))

      await expect(syncNow()).rejects.toThrow()

      expect(syncBlocked.value).toBe('auth')
    })

    it('has no user without stored me', async () => {
      await refreshCurrentUser()

      expect(currentUser.value).toBe(null)
    })
  })

  describe('Dev login', () => {
    it('loads the dev users', async () => {
      expect(await loadDevUsers()).toEqual(devUsers)
    })

    it('signs in with the id and roles of the user and stores me', async () => {
      const bodies = recordRequests('post', '/dev/config', () => HttpResponse.json({ userId: 2, roles: ['admin', 'user'] }))

      await loginAs(devUsers[1])

      expect(bodies).toEqual([{ userId: 2, roles: ['admin', 'user'] }])
      expect(await getValue('me')).toEqual(currentUserFixture)
    })

    it('shows the new user when the sync fails after loading it', async () => {
      await setValue('me', storedUser)
      await refreshCurrentUser()
      registerSender('loginFlushTest', () => {
        const error = new Error('offline')
        error.request = {}
        return Promise.reject(error)
      })
      await enqueue({ kind: 'loginFlushTest', entityId: 'a', payload: {} })

      await expect(loginAs(devUsers[0])).rejects.toThrow('offline')

      expect(currentUser.value).toEqual(currentUserFixture)
    })

    it('stores no user when the login fails', async () => {
      server.use(http.post(apiUrl('/dev/config'), () => HttpResponse.error()))

      await expect(loginAs(devUsers[0])).rejects.toThrow()

      expect(await getValue('me')).toBe(null)
    })

    it('joins the optional names', () => {
      expect(fullName({ firstName: 'Anna', lastName: null })).toBe('Anna')
      expect(fullName(devUsers[0])).toBe('Standard User')
    })
  })

  describe('Logout', () => {
    it('ends the server session and deletes all local data', async () => {
      await setValue('me', storedUser)
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await refreshCurrentUser()
      let called = false
      server.use(http.post(apiUrl('/dev/logout'), () => {
        called = true
        return new HttpResponse(null, { status: 204 })
      }))

      await logout()

      expect(called).toBe(true)
      expect(currentUser.value).toBe(null)
      expect(await getValue('me')).toBe(null)
      expect(await hasUnsentEntries()).toBe(false)
    })

    it('ends a running rest with its notification', async () => {
      await setValue('me', storedUser)
      await startRest({ workoutId: 'workout-1', setId: 'set-1', seconds: 90, title: 'Pause vorbei', body: 'Satz 2' })

      await logout()

      expect(restState.value).toBe(null)
      expect(scheduledNotifications()).toEqual([])
    })

    it('waits for a running sync, so its user is not stored after the logout', async () => {
      await setValue('me', storedUser)
      let answerUser
      let loggedOut = false
      server.use(http.get(apiUrl('/user/current'), () => new Promise((resolve) => {
        answerUser = () => resolve(HttpResponse.json(currentUserFixture))
      })))
      const sync = syncNow()
      await vi.waitFor(() => expect(answerUser).toBeDefined())

      const logoutDone = logout().then(() => { loggedOut = true })
      await new Promise(resolve => setTimeout(resolve, 20))
      expect(loggedOut).toBe(false)

      answerUser()
      await sync
      await logoutDone
      expect(await getValue('me')).toBe(null)
      expect(currentUser.value).toBe(null)
    })

    it('keeps all local data when the server is not reachable', async () => {
      await setValue('me', storedUser)
      await refreshCurrentUser()
      server.use(http.post(apiUrl('/dev/logout'), () => HttpResponse.error()))

      await expect(logout()).rejects.toThrow()

      expect(currentUser.value.firstName).toBe('Gespeichert')
      expect(await getValue('me')).toEqual(storedUser)
    })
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
