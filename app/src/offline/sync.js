// Sync run: load me → on a user change clear all stored data → send the outbox → run the registered pulls.
//
// registerMeLoader(async () => me)    the session layer injects how the current user is loaded (offline never imports the API client);
//                                     the sync stores the result in kv 'me'
// registerPull(domain, async ({ entityIdsWithOutbox }) => {})
//                                     replaces the stored snapshot of a domain; rows of entityIdsWithOutbox(kinds) must be kept (device wins)
// syncNow()                           one run; calls during a run share one following run; rejects with the error of the run;
//                                     allows runs again after stopSync (login)
// startSync()                         app start wires the triggers (reconnect, resume, outbox change) and allows runs
// await stopSync()                    logout: no new run starts (triggers, retry, queued following run) until the next
//                                     syncNow or startSync; resolves after the running run ended, its error ignored
import { ref } from 'vue'
import { clearAll } from './database.js'
import { getValue, setValue } from './kvStore.js'
import { entityIdsWithOutbox, flushOutbox, hasSendableEntries, onOutboxChange } from './outbox.js'
import { isOnline, onReconnect, onResume, startConnectivity } from './connectivity.js'

export const isSyncing = ref(false)
// Set after every successful sync; pages watch it to reload their data
export const lastSyncedAt = ref(null)
// 'auth' after a 401, 'update' after a 426, null after a run that loaded the user
export const syncBlocked = ref(null)

// A run that failed without a block or leaves sendable entries runs once more after this delay while online,
// unless another run comes first
const retryDelay = 30000
const blockReasons = { 401: 'auth', 426: 'update' }
const pulls = new Map()
let loadMe = null
let runningSync = null
let followingSync = null
let retryTimer = null
let stopped = false

export function registerMeLoader (loader) {
  loadMe = loader
}

export function registerPull (domain, pull) {
  pulls.set(domain, pull)
}

// Another user signed in on this device, so nothing of the previous user may stay
async function syncUser () {
  const me = await loadMe()
  const stored = await getValue('me')
  if (stored != null && stored.id !== me.id) {
    await clearAll()
  }
  await setValue('me', me)
}

async function runPulls () {
  for (const pull of pulls.values()) {
    await pull({ entityIdsWithOutbox })
  }
}

async function scheduleRetry (failed) {
  const retry = failed || await hasSendableEntries()
  // A queued run brings its own retry
  if (retry && followingSync == null && isOnline.value && syncBlocked.value == null && !stopped) {
    retryTimer = setTimeout(syncWhenOnline, retryDelay)
  }
}

async function runSync () {
  clearTimeout(retryTimer)
  isSyncing.value = true
  let failed = true
  try {
    // The user check comes first: after a user change clearAll has discarded the writes of the previous user
    await syncUser()
    syncBlocked.value = null
    await flushOutbox()
    await runPulls()
    lastSyncedAt.value = new Date().toISOString()
    failed = false
  } catch (error) {
    syncBlocked.value = blockReasons[error.response?.status] ?? syncBlocked.value
    throw error
  } finally {
    isSyncing.value = false
    // The slot stays taken until the retry is decided, so no trigger starts a run that stopSync would not wait for
    await scheduleRetry(failed)
    runningSync = null
  }
}

function runFollowingSync () {
  followingSync = null
  if (!stopped) {
    return requestRun()
  }
}

export function syncNow () {
  stopped = false
  return requestRun()
}

function requestRun () {
  if (runningSync == null) {
    runningSync = runSync()
    return runningSync
  }
  followingSync ??= runningSync.then(runFollowingSync, runFollowingSync)
  return followingSync
}

function syncInBackground () {
  if (!stopped) {
    requestRun().catch(error => console.warn('Background sync failed', error))
  }
}

function syncWhenOnline () {
  if (isOnline.value) {
    syncInBackground()
  }
}

// Called once on app start
export async function startSync () {
  stopped = false
  await startConnectivity()
  onReconnect(syncInBackground)
  onResume(syncWhenOnline)
  onOutboxChange(syncWhenOnline)
  syncWhenOnline()
}

// On logout before clearAll, so no run of the previous user writes afterwards
export async function stopSync () {
  stopped = true
  clearTimeout(retryTimer)
  await (followingSync ?? runningSync)?.catch(() => {})
}
