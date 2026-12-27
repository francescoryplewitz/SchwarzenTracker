// The one place that knows whether someone is signed in.
//
// session              ref: null or { provider: 'apple' | 'google' | 'dev', key }; the key goes out as Bearer token with every
//                      request. The app root switches between start page and app when it changes
// sessionExpired       ref: true while the data of a user is stored but the key is missing or was rejected
// loadSession()        app start, before the first page: reads the stored session
// signIn(provider, confirmDiscard)
//                      opens the dialog of Apple or Google, signs in at the server and starts the sync. When another user
//                      left unsent entries, async confirmDiscard(count) decides whether they may be deleted
// signOut()            ends the session and removes all local data, offline too
// deleteAccount()      deletes the account on the server (accounts with an Apple login confirm with Apple again), then the local data;
//                      rejects without touching local data when the server did not delete it
// startDevSession()    dev builds only: requests without key run as the mock user of the development backend
import { ref } from 'vue'
import { KeychainAccess, SecureStorage } from '@aparajita/capacitor-secure-storage'
import { api } from '../api/client.js'
import { isUnanswered } from '../api/errorText.js'
import { i18n } from '../i18n/index.js'
import { clearAll } from '../offline/database.js'
import { getValue, setValue } from '../offline/kvStore.js'
import { listEntries } from '../offline/outbox.js'
import { lastSyncedAt, stopSync, syncBlocked } from '../offline/sync.js'
import { refreshFailedCount } from '../outbox/unsentEntries.js'
import { clearRest } from '../workouts/restTimer.js'
import { setActivityWorkout } from '../workouts/workoutActivity.js'
import { currentUser, startSession } from './currentUser.js'
import { forgetGoogleSignIn, signInWithApple, signInWithGoogle } from './providerLogin.js'

const storageKey = 'session'

export const session = ref(null)
export const sessionExpired = ref(false)

// Aborted when the account is left, so nobody waits for the timeout of a running request
let requests = new AbortController()

// The answer to a deletion got lost: a rejected key then means a deleted account, not an expired session
let deletionUnconfirmed = false

const authorization = () => session.value.key == null ? undefined : `Bearer ${session.value.key}`

api.interceptors.request.use((config) => {
  config.signal = requests.signal
  if (session.value != null) {
    config.headers.Authorization = authorization()
  }
  return config
})

// The local data stays: the same user continues after the next sign-in, another one clears it.
// Not awaited here, because the sync run to stop waits for this very request
function expireSession () {
  sessionExpired.value = !deletionUnconfirmed
  session.value = null
  stopSync()
  SecureStorage.remove(storageKey).catch(error => console.error('Session key removal failed', error))
}

// A late answer to a request of an earlier session does not end the current one
api.interceptors.response.use(null, (error) => {
  if (error.response?.status === 401 && session.value != null && error.config.headers.Authorization === authorization()) {
    expireSession()
  }
  throw error
})

export async function loadSession () {
  const me = await getValue('me')
  const stored = await SecureStorage.get(storageKey).catch(error => console.error('Session key not readable', error))
  // iOS keeps the key when the app is deleted: without a stored user it belongs to an earlier installation
  if (stored != null && stored.provider !== 'dev' && me == null) {
    await SecureStorage.remove(storageKey)
    return
  }
  session.value = stored ?? null
  sessionExpired.value = stored == null && me != null
}

// Everything the app holds of the user, in memory and stored
async function clearUserData () {
  setActivityWorkout(null)
  await clearRest()
  await clearAll()
  currentUser.value = null
  lastSyncedAt.value = null
  await refreshFailedCount()
}

async function openSession (newSession) {
  // Readable after the first unlock, so a start behind the lock screen finds it; stays on this device
  await SecureStorage.set(storageKey, newSession, false, false, KeychainAccess.afterFirstUnlockThisDeviceOnly)
  sessionExpired.value = false
  deletionUnconfirmed = false
  syncBlocked.value = null
  session.value = newSession
  startSession().catch(error => console.error('Session start failed', error))
}

const loginBodies = {
  async apple () {
    const { idToken, nonce, firstName, lastName } = await signInWithApple()
    return { idToken, nonce, firstName, lastName }
  },
  google: signInWithGoogle
}

// Best effort and not awaited: without connection the session expires on the server by itself
function endServerSession (key) {
  api.delete('/auth/session', { headers: { Authorization: `Bearer ${key}` } })
    .catch(error => console.warn('Server sign-out failed', error))
}

async function belongsToAnotherUser (user) {
  const stored = await getValue('me')
  return stored != null && stored.id !== user.id
}

export async function signIn (provider, confirmDiscard) {
  const body = await loginBodies[provider]()
  const { sessionKey, user } = (await api.post(`/auth/login/${provider}`, { ...body, locale: i18n.global.locale.value })).data
  if (await belongsToAnotherUser(user)) {
    const unsentCount = (await listEntries()).length
    if (unsentCount > 0 && !await confirmDiscard(unsentCount)) {
      endServerSession(sessionKey)
      return
    }
    await clearUserData()
  }
  await setValue('me', user)
  await openSession({ provider, key: sessionKey })
}

export const startDevSession = () => openSession({ provider: 'dev', key: null })

async function stopRequests () {
  requests.abort()
  await stopSync()
  requests = new AbortController()
}

// Leaving the account failed, so it goes on as before
function resumeSync () {
  if (session.value != null) {
    startSession().catch(error => console.error('Session start failed', error))
  }
}

async function closeSession () {
  if (session.value.provider === 'google') {
    forgetGoogleSignIn().catch(error => console.warn('Google sign-out failed', error))
  }
  await clearUserData()
  sessionExpired.value = false
  session.value = null
}

export async function signOut () {
  await stopRequests()
  try {
    // First, so nothing is lost when the device refuses
    await SecureStorage.remove(storageKey)
  } catch (error) {
    resumeSync()
    throw error
  }
  if (session.value.key != null) {
    endServerSession(session.value.key)
  }
  await closeSession()
}

async function confirmWithApple () {
  const { idToken, nonce, authorizationCode } = await signInWithApple()
  return { idToken, nonce, authorizationCode }
}

// The server knows whether the account has an Apple login and then answers 403 without the confirmation
async function requestDeletion () {
  try {
    await api.delete('/user/current')
  } catch (error) {
    if (error.response?.status !== 403) {
      throw error
    }
    await api.delete('/user/current', { data: await confirmWithApple() })
  }
}

export async function deleteAccount () {
  await stopRequests()
  try {
    await requestDeletion()
  } catch (error) {
    deletionUnconfirmed = isUnanswered(error)
    resumeSync()
    throw error
  }
  // The account is gone, so a key that stays is worthless
  await SecureStorage.remove(storageKey).catch(error => console.error('Session key removal failed', error))
  await closeSession()
}
