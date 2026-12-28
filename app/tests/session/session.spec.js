import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { KeychainAccess, SecureStorage } from '@aparajita/capacitor-secure-storage'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import { appleAccountDeletion, sessionKey } from '../setup/handlers/auth.js'
import { setNetworkConnected } from '../mocks/capacitor/network.js'
import { fireAppResume } from '../mocks/capacitor/app.js'
import { failSecureStorage } from '../mocks/capacitor/secureStorage.js'
import { answerAppleSignIn, appleCalls, cancelAppleSignIn } from '../mocks/capacitor/appleSignIn.js'
import { googleCalls } from '../mocks/capacitor/googleSignIn.js'
import { scheduledNotifications } from '../mocks/capacitor/localNotifications.js'
import { activityCalls } from '../mocks/capacitor/workoutActivity.js'
import apiErrors from '../fixtures/apiErrors.json'
import currentUserFixture from '../fixtures/currentUser.json'
import planSnapshot from '../fixtures/planSnapshot.json'
import { api } from '../../src/api/client.js'
import { queryRows } from '../../src/offline/database.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import { enqueue, listEntries, registerSender } from '../../src/offline/outbox.js'
import { lastSyncedAt, stopSync, syncBlocked, syncNow } from '../../src/offline/sync.js'
import { failedCount } from '../../src/outbox/unsentEntries.js'
import '../../src/exercises/exerciseStore.js'
import { getPlan } from '../../src/plans/planStore.js'
import { startWorkout } from '../../src/workouts/workoutStore.js'
import { restState, startRest } from '../../src/workouts/restTimer.js'
import { setActivityWorkout } from '../../src/workouts/workoutActivity.js'
import { currentUser } from '../../src/session/currentUser.js'
import { deleteAccount, loadSession, session, sessionExpired, signIn, signOut, startDevSession } from '../../src/session/session.js'

vi.mock('../../src/session/providerIds.js', () => ({
  appleServiceId: 'service', appleRedirectUrl: 'https://example.com/apple', googleWebClientId: 'web-client-id'
}))

const otherUser = { ...currentUserFixture, id: 2, firstName: 'Andere' }
const signedIn = { provider: 'google', key: 'stored-key' }
const authorizationOf = request => request.headers.get('Authorization')

// Answers like the default handlers and records the requests
function record (method, path, response) {
  const requests = []
  server.use(http[method](apiUrl(path), async ({ request }) => {
    const text = await request.text()
    requests.push({ authorization: authorizationOf(request), body: text === '' ? null : JSON.parse(text) })
    return response()
  }))
  return requests
}

const noContent = () => new HttpResponse(null, { status: 204 })
const loginAnswer = () => HttpResponse.json({ sessionKey, user: currentUserFixture })
const unauthorized = () => HttpResponse.json(apiErrors.authenticationRequired, { status: 401 })

// Lets a wrongly started background sync reach its user load
const settle = () => new Promise(resolve => setTimeout(resolve, 20))

async function startStoredSession (value = signedIn) {
  await SecureStorage.set('session', value)
  await setValue('me', currentUserFixture)
  await loadSession()
}

const addUnsentEntry = () => enqueue({ kind: 'testCreate', entityId: 'a', payload: { name: 'A' } })

registerSender('testCreate', entry => api.post('/test', entry.payload))

beforeEach(() => {
  session.value = null
  sessionExpired.value = false
  syncBlocked.value = null
  currentUser.value = null
  server.use(http.post(apiUrl('/test'), () => HttpResponse.error()))
})

afterEach(async () => {
  setNetworkConnected(true)
  await stopSync()
})

describe('session', () => {
  describe('App start', () => {
    it('has no session on a new device', async () => {
      await loadSession()

      expect(session.value).toBe(null)
      expect(sessionExpired.value).toBe(false)
    })

    it('still tells after a restart that the session has expired', async () => {
      await setValue('me', currentUserFixture)

      await loadSession()

      expect(session.value).toBe(null)
      expect(sessionExpired.value).toBe(true)
    })

    it('asks for a new sign-in and keeps the data when the key cannot be read', async () => {
      const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
      await setValue('me', currentUserFixture)
      failSecureStorage()

      await loadSession()

      expect(session.value).toBe(null)
      expect(sessionExpired.value).toBe(true)
      expect(await getValue('me')).toEqual(currentUserFixture)
      logError.mockRestore()
    })

    it('removes the key of an earlier installation', async () => {
      await SecureStorage.set('session', signedIn)

      await loadSession()

      expect(session.value).toBe(null)
      expect(await SecureStorage.get('session')).toBe(null)
    })

    it('loads the stored session and sends its key with every request', async () => {
      const requests = record('get', '/user/current', () => HttpResponse.json(currentUserFixture))
      await startStoredSession()

      await syncNow()

      expect(session.value).toEqual(signedIn)
      expect(requests).toEqual([{ authorization: 'Bearer stored-key', body: null }])
    })
  })

  describe('Sign-in', () => {
    it('sends the Apple token with raw nonce, name and language, stores the session and syncs with its key', async () => {
      const logins = record('post', '/auth/login/apple', loginAnswer)
      const userLoads = record('get', '/user/current', () => HttpResponse.json(currentUserFixture))
      answerAppleSignIn({ givenName: 'Anna', familyName: 'Muster' })
      const set = vi.spyOn(SecureStorage, 'set')

      await signIn('apple')

      expect(logins).toEqual([{
        authorization: null,
        body: { idToken: 'apple-id-token', nonce: expect.stringMatching(/^[0-9a-f]{64}$/), firstName: 'Anna', lastName: 'Muster', locale: 'de' }
      }])
      expect(logins[0].body.nonce).not.toBe(appleCalls()[0].options.nonce)
      expect(session.value).toEqual({ provider: 'apple', key: sessionKey })
      expect(await SecureStorage.get('session')).toEqual({ provider: 'apple', key: sessionKey })
      // Not synced to iCloud and readable behind the lock screen
      expect(set).toHaveBeenCalledWith('session', { provider: 'apple', key: sessionKey }, false, false, KeychainAccess.afterFirstUnlockThisDeviceOnly)
      set.mockRestore()
      expect(await getValue('me')).toEqual(currentUserFixture)
      await vi.waitFor(() => expect(userLoads).toEqual([{ authorization: `Bearer ${sessionKey}`, body: null }]))
    })

    it('leaves out the name when Apple does not return it again', async () => {
      const logins = record('post', '/auth/login/apple', loginAnswer)

      await signIn('apple')

      expect(Object.keys(logins[0].body)).toEqual(['idToken', 'nonce', 'locale'])
    })

    it('sends only token and language for Google', async () => {
      const logins = record('post', '/auth/login/google', loginAnswer)

      await signIn('google')

      expect(logins[0].body).toEqual({ idToken: 'google-id-token', locale: 'de' })
      expect(session.value.provider).toBe('google')
    })

    it('stays signed out when the dialog is closed or the server rejects the token', async () => {
      cancelAppleSignIn()
      await expect(signIn('apple')).rejects.toThrow()

      server.use(http.post(apiUrl('/auth/login/google'), () => HttpResponse.json(apiErrors.loginFailed, { status: 401 })))
      await expect(signIn('google')).rejects.toThrow()

      expect(session.value).toBe(null)
      expect(sessionExpired.value).toBe(false)
      expect(await SecureStorage.get('session')).toBe(null)
    })

    it('stays signed out when the key cannot be stored', async () => {
      failSecureStorage()

      await expect(signIn('google')).rejects.toThrow()

      expect(session.value).toBe(null)
    })

    it('keeps the unsent entries of the same user', async () => {
      await setValue('me', currentUserFixture)
      await addUnsentEntry()

      await signIn('google')

      expect(await listEntries()).toHaveLength(1)
    })

    it('clears nothing and stays signed out when the unsent entries of another user shall stay', async () => {
      await setValue('me', otherUser)
      await addUnsentEntry()
      const confirmDiscard = vi.fn(async () => false)
      const signOuts = record('delete', '/auth/session', noContent)

      await signIn('google', confirmDiscard)

      expect(confirmDiscard).toHaveBeenCalledWith(1)
      expect(session.value).toBe(null)
      expect(await SecureStorage.get('session')).toBe(null)
      expect(await getValue('me')).toEqual(otherUser)
      expect(await listEntries()).toHaveLength(1)
      await vi.waitFor(() => expect(signOuts).toEqual([{ authorization: `Bearer ${sessionKey}`, body: null }]))
    })

    it('replaces another user without unsent entries without a question', async () => {
      await setValue('me', otherUser)
      const confirmDiscard = vi.fn()

      await signIn('google', confirmDiscard)

      expect(confirmDiscard).not.toHaveBeenCalled()
      expect((await getValue('me')).id).toBe(currentUserFixture.id)
    })

    it('clears the data of another user before the new key is stored', async () => {
      await setValue('me', otherUser)
      await addUnsentEntry()
      const set = vi.spyOn(SecureStorage, 'set')
      let entriesAtKeyStore
      set.mockImplementation(async () => { entriesAtKeyStore = await listEntries() })

      await signIn('google', async () => true)

      expect(entriesAtKeyStore).toEqual([])
      expect((await getValue('me')).id).toBe(currentUserFixture.id)
      set.mockRestore()
    })
  })

  describe('Expired session', () => {
    beforeEach(async () => {
      await startStoredSession()
      server.use(http.get(apiUrl('/user/current'), unauthorized))
    })

    it('forgets the key, keeps the local data and stops the sync', async () => {
      await addUnsentEntry()

      await expect(syncNow()).rejects.toThrow()

      expect(session.value).toBe(null)
      expect(sessionExpired.value).toBe(true)
      expect(await SecureStorage.get('session')).toBe(null)
      expect(await getValue('me')).toEqual(currentUserFixture)
      expect(await listEntries()).toEqual([expect.objectContaining({ state: 'pending' })])

      // Without key a request would run as another user in development
      const userLoads = record('get', '/user/current', () => HttpResponse.json(otherUser))
      fireAppResume()
      await addUnsentEntry()
      await settle()
      expect(userLoads).toEqual([])
    })

    it('expires when a write is rejected in the middle of a run', async () => {
      server.use(
        http.get(apiUrl('/user/current'), () => HttpResponse.json(currentUserFixture)),
        http.post(apiUrl('/test'), unauthorized)
      )
      await addUnsentEntry()

      await expect(syncNow()).rejects.toThrow()

      expect(sessionExpired.value).toBe(true)
      expect(await listEntries()).toEqual([expect.objectContaining({ state: 'pending' })])
    })

    it('continues with the unsent entries after the same user signed in again', async () => {
      await addUnsentEntry()
      await expect(syncNow()).rejects.toThrow()
      server.use(http.get(apiUrl('/user/current'), () => HttpResponse.json(currentUserFixture)))
      const writes = record('post', '/test', () => HttpResponse.json({}))

      await signIn('google')

      await vi.waitFor(async () => expect(await listEntries()).toEqual([]))
      expect(writes).toEqual([{ authorization: `Bearer ${sessionKey}`, body: { name: 'A' } }])
      expect(sessionExpired.value).toBe(false)
      expect(syncBlocked.value).toBe(null)
    })

    it('ignores the late answer to a request of an earlier session', async () => {
      let answer
      server.use(http.get(apiUrl('/user/current'), () => new Promise((resolve) => { answer = () => resolve(unauthorized()) })))
      const lateRequest = api.get('/user/current')
      await vi.waitFor(() => expect(answer).toBeDefined())
      session.value = { provider: 'google', key: 'newer-key' }

      answer()

      await expect(lateRequest).rejects.toThrow()
      expect(session.value.key).toBe('newer-key')
    })
  })

  describe('Sign-out', () => {
    it('ends the session on the server with its key and removes everything on the device', async () => {
      const signOuts = record('delete', '/auth/session', noContent)
      await startStoredSession()
      await syncNow()
      await stopSync()
      await addUnsentEntry()
      const workout = await startWorkout(await getPlan(planSnapshot[1].id), 'A')
      setActivityWorkout(workout)
      await startRest({ workoutId: workout.id, kind: 'set', next: null, seconds: 60, title: 'Pause vorbei', body: '' })
      expect(scheduledNotifications()).toHaveLength(1)

      await signOut()

      await vi.waitFor(() => expect(signOuts).toEqual([{ authorization: 'Bearer stored-key', body: null }]))
      expect(session.value).toBe(null)
      expect(sessionExpired.value).toBe(false)
      expect(await SecureStorage.get('session')).toBe(null)
      expect(await getValue('me')).toBe(null)
      expect(await listEntries()).toEqual([])
      expect(await queryRows('SELECT id FROM workouts UNION ALL SELECT id FROM plans UNION ALL SELECT id FROM exercises')).toEqual([])
      expect(restState.value).toBe(null)
      expect(scheduledNotifications()).toEqual([])
      expect(activityCalls().at(-1).method).toBe('end')
      expect(currentUser.value).toBe(null)
      expect(lastSyncedAt.value).toBe(null)
      expect(failedCount.value).toBe(0)
      expect(googleCalls()).toEqual([{ method: 'signOut' }])
    })

    it('keeps all data and syncs again when the device keeps the key', async () => {
      await startStoredSession()
      await addUnsentEntry()
      const userLoads = record('get', '/user/current', () => HttpResponse.json(currentUserFixture))
      failSecureStorage()

      await expect(signOut()).rejects.toThrow()

      expect(session.value).toEqual(signedIn)
      expect(await listEntries()).toHaveLength(1)
      await vi.waitFor(() => expect(userLoads).toHaveLength(1))
    })

    it('works offline', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      server.use(http.delete(apiUrl('/auth/session'), () => HttpResponse.error()))
      await startStoredSession()

      await signOut()

      expect(session.value).toBe(null)
      expect(await SecureStorage.get('session')).toBe(null)
      await vi.waitFor(() => expect(warn).toHaveBeenCalledWith('Server sign-out failed', expect.any(Error)))
      warn.mockRestore()
    })

    it('waits neither for a running sync nor for the server', async () => {
      const unanswered = () => new Promise(() => {})
      let userLoadStarted = false
      server.use(
        http.get(apiUrl('/user/current'), () => {
          userLoadStarted = true
          return unanswered()
        }),
        http.delete(apiUrl('/auth/session'), unanswered)
      )
      await startStoredSession()
      const sync = syncNow().catch(error => error)
      await vi.waitFor(() => expect(userLoadStarted).toBe(true))

      await signOut()

      expect(session.value).toBe(null)
      expect((await sync).code).toBe('ERR_CANCELED')
    })

    it('syncs again after the next sign-in', async () => {
      await startStoredSession()
      await signOut()
      const userLoads = record('get', '/user/current', () => HttpResponse.json(currentUserFixture))

      await signIn('google')

      await vi.waitFor(() => expect(userLoads).toHaveLength(1))
    })
  })

  describe('Account deletion', () => {
    it('deletes a Google account without a new sign-in and clears the device', async () => {
      const deletions = record('delete', '/user/current', noContent)
      await startStoredSession()

      await deleteAccount()

      expect(deletions).toEqual([{ authorization: 'Bearer stored-key', body: null }])
      expect(session.value).toBe(null)
      expect(await getValue('me')).toBe(null)
      expect(await SecureStorage.get('session')).toBe(null)
    })

    it.each(['apple', 'google'])('confirms an account with an Apple login at Apple when signed in with %s', async (provider) => {
      const deletions = []
      server.use(appleAccountDeletion)
      server.events.on('request:start', async ({ request }) => {
        if (request.method === 'DELETE') {
          deletions.push(await request.clone().text())
        }
      })
      await startStoredSession({ provider, key: 'key' })

      await deleteAccount()

      server.events.removeAllListeners()
      expect(deletions).toHaveLength(2)
      expect(JSON.parse(deletions[1])).toEqual({
        idToken: 'apple-id-token', nonce: expect.stringMatching(/^[0-9a-f]{64}$/), authorizationCode: 'apple-code'
      })
      expect(session.value).toBe(null)
    })

    it('deletes nothing when the sign-in at Apple is canceled', async () => {
      server.use(appleAccountDeletion)
      await startStoredSession({ provider: 'apple', key: 'apple-key' })
      cancelAppleSignIn()

      await expect(deleteAccount()).rejects.toThrow()

      expect(session.value.key).toBe('apple-key')
      expect(await getValue('me')).toEqual(currentUserFixture)
    })

    it('starts no sync while the server deletes and syncs again when it fails', async () => {
      let answer
      server.use(http.delete(apiUrl('/user/current'), () => new Promise((resolve) => { answer = () => resolve(HttpResponse.error()) })))
      await startStoredSession()
      const userLoads = record('get', '/user/current', () => HttpResponse.json(currentUserFixture))
      const deletion = deleteAccount().catch(error => error)
      await vi.waitFor(() => expect(answer).toBeDefined())

      fireAppResume()
      await settle()
      expect(userLoads).toEqual([])

      answer()
      await deletion
      await vi.waitFor(() => expect(userLoads).toHaveLength(1))
    })

    it('does not call the session expired when the account was deleted but the answer got lost', async () => {
      server.use(
        http.delete(apiUrl('/user/current'), () => HttpResponse.error()),
        http.get(apiUrl('/user/current'), unauthorized)
      )
      await startStoredSession()

      await expect(deleteAccount()).rejects.toThrow()

      await vi.waitFor(() => expect(session.value).toBe(null))
      expect(sessionExpired.value).toBe(false)
    })

    it('keeps unsent entries sendable when the deletion interrupts the sync between two of them', async () => {
      server.use(http.delete(apiUrl('/user/current'), () => HttpResponse.error()))
      await startStoredSession()
      await enqueue({ kind: 'interrupted', entityId: 'a', payload: {} })
      await enqueue({ kind: 'testCreate', entityId: 'b', payload: {} })
      let deletion
      // The first entry is sent, the abort comes before the second one
      registerSender('interrupted', async () => { deletion = deleteAccount().catch(error => error) })

      await expect(syncNow()).rejects.toThrow()
      const entries = await listEntries()
      await deletion

      expect(entries).toEqual([expect.objectContaining({ entityId: 'b', state: 'pending' })])
    })

    it('keeps session and local data when the server does not delete the account', async () => {
      server.use(http.delete(apiUrl('/user/current'), () => HttpResponse.json(apiErrors.accountDeletionForbidden, { status: 403 })))
      await startStoredSession()
      await addUnsentEntry()

      await expect(deleteAccount()).rejects.toThrow()

      expect(session.value).toEqual(signedIn)
      expect(await SecureStorage.get('session')).toEqual(signedIn)
      expect(await listEntries()).toHaveLength(1)
    })
  })

  describe('Test user of dev builds', () => {
    it('sends no key, so the backend uses its mock user', async () => {
      const userLoads = record('get', '/user/current', () => HttpResponse.json(currentUserFixture))

      await startDevSession()

      expect(session.value).toEqual({ provider: 'dev', key: null })
      await vi.waitFor(() => expect(userLoads).toEqual([{ authorization: null, body: null }]))
    })

    it('signs out without a request to the server', async () => {
      const signOuts = record('delete', '/auth/session', noContent)
      await startDevSession()

      await signOut()
      await settle()

      expect(signOuts).toEqual([])
      expect(session.value).toBe(null)
    })
  })
})
