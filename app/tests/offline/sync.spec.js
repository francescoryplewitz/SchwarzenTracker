import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setNetworkConnected } from '../mocks/capacitor/network.js'
import { queryRows, runStatement } from '../../src/offline/database.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import { enqueue, listEntries, registerSender } from '../../src/offline/outbox.js'
import { startConnectivity } from '../../src/offline/connectivity.js'
import { isSyncing, lastSyncedAt, registerMeLoader, registerPull, stopSync, syncBlocked, syncNow } from '../../src/offline/sync.js'

function httpError (status) {
  const error = new Error(`Request failed with status ${status}`)
  error.response = { status }
  return error
}

function deferred () {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

const isoPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
let me = { id: 1, firstName: 'Anna' }
const loadMe = vi.fn(async () => me)
const sender = vi.fn(async () => {})
const deleteSender = vi.fn(async () => {})
// Server snapshot of the test domain; the pull replaces the stored rows except those with outbox entries
let serverItems = []

async function pullItems () {
  const keep = (await queryRows("SELECT DISTINCT entityId FROM outbox WHERE kind = 'itemPatch'")).map(row => row.entityId)
  const placeholders = keep.map(() => '?').join(', ')
  await runStatement(`DELETE FROM testItems WHERE id NOT IN (${placeholders})`, keep)
  for (const item of serverItems.filter(item => !keep.includes(item.id))) {
    await runStatement('INSERT INTO testItems (id, name) VALUES (?, ?)', [item.id, item.name])
  }
}

const storedItems = () => queryRows('SELECT id, name FROM testItems ORDER BY id')

beforeAll(async () => {
  registerMeLoader(loadMe)
  registerSender('itemPatch', sender)
  registerSender('itemDelete', deleteSender)
  registerPull('items', pullItems)
  await startConnectivity()
})

beforeEach(async () => {
  me = { id: 1, firstName: 'Anna' }
  serverItems = []
  loadMe.mockClear()
  loadMe.mockImplementation(async () => me)
  sender.mockReset()
  deleteSender.mockReset()
  lastSyncedAt.value = null
  syncBlocked.value = null
  await runStatement('CREATE TABLE IF NOT EXISTS testItems (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL)')
  await setValue('me', me)
})

// Also cancels the retry a failed run scheduled; every test starts its runs with syncNow, which allows them again
afterEach(async () => {
  await stopSync()
  vi.useRealTimers()
  setNetworkConnected(true)
})

describe('Offline sync', () => {
  describe('Run', () => {
    it('loads me, sends the outbox, runs the pulls and sets lastSyncedAt', async () => {
      serverItems = [{ id: 'a', name: 'Bankdrücken' }]
      await enqueue({ kind: 'itemPatch', entityId: 'b', payload: { name: 'Rudern' } })

      const run = syncNow()
      expect(isSyncing.value).toBe(true)
      await run

      expect(isSyncing.value).toBe(false)
      expect(loadMe).toHaveBeenCalledOnce()
      expect(sender).toHaveBeenCalledWith(expect.objectContaining({ entityId: 'b', payload: { name: 'Rudern' } }))
      expect(await listEntries()).toHaveLength(0)
      expect(await storedItems()).toEqual([{ id: 'a', name: 'Bankdrücken' }])
      expect(lastSyncedAt.value).toMatch(isoPattern)
    })

    it('stores the loaded user', async () => {
      me = { id: 1, firstName: 'Anna-Lena' }

      await syncNow()

      expect(await getValue('me')).toEqual({ id: 1, firstName: 'Anna-Lena' })
    })

    it('clears the data of the previous user when another user signed in', async () => {
      await runStatement("INSERT INTO testItems (id, name) VALUES ('old', 'Altdaten')")
      await enqueue({ kind: 'itemPatch', entityId: 'old', payload: { name: 'Nicht senden' } })
      me = { id: 2, firstName: 'Ben' }

      await syncNow()

      expect(sender).not.toHaveBeenCalled()
      expect(await storedItems()).toEqual([])
      expect(await listEntries()).toHaveLength(0)
      expect(await getValue('me')).toEqual({ id: 2, firstName: 'Ben' })
    })

    it('keeps and sends the stored writes when no user was stored before', async () => {
      await runStatement("DELETE FROM kv WHERE key = 'me'")
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })

      await syncNow()

      expect(sender).toHaveBeenCalledOnce()
      expect(await getValue('me')).toEqual(me)
    })

    it('keeps the rows with outbox entries when a pull replaces the snapshot', async () => {
      await runStatement("INSERT INTO testItems (id, name) VALUES ('a', 'Gerätewert'), ('gone', 'Gelöscht')")
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'Gerätewert' } })
      sender.mockRejectedValue(httpError(422))
      serverItems = [{ id: 'a', name: 'Serverwert' }, { id: 'b', name: 'Neu' }]

      await syncNow()

      expect(await storedItems()).toEqual([{ id: 'a', name: 'Gerätewert' }, { id: 'b', name: 'Neu' }])
      expect((await listEntries())[0].state).toBe('failed')
    })
  })

  describe('Errors', () => {
    it.each([
      ['auth', 401],
      ['update', 426]
    ])('blocks the sync with %s when the user load answers %s', async (reason, status) => {
      loadMe.mockRejectedValue(httpError(status))

      await expect(syncNow()).rejects.toThrow()

      expect(syncBlocked.value).toBe(reason)
      expect(lastSyncedAt.value).toBe(null)
    })

    it('blocks the sync when sending answers 426 and unblocks after a good run', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      sender.mockRejectedValueOnce(httpError(426))

      await expect(syncNow()).rejects.toThrow()
      expect(syncBlocked.value).toBe('update')

      await syncNow()
      expect(syncBlocked.value).toBe(null)
      expect(await listEntries()).toHaveLength(0)
    })

    it('rejects without blocking when the network fails', async () => {
      loadMe.mockRejectedValue(new Error('Network Error'))

      await expect(syncNow()).rejects.toThrow('Network Error')

      expect(syncBlocked.value).toBe(null)
      expect(isSyncing.value).toBe(false)
    })

    it('rejects when a pull fails', async () => {
      // Fails only once, so it cannot break the later tests
      registerPull('broken', vi.fn().mockRejectedValueOnce(httpError(500)))

      await expect(syncNow()).rejects.toThrow()

      expect(lastSyncedAt.value).toBe(null)
    })
  })

  describe('Coalescing', () => {
    it('runs one following sync for all calls made during a run', async () => {
      const userLoad = deferred()
      loadMe.mockImplementationOnce(() => userLoad.promise)

      const first = syncNow()
      const second = syncNow()
      const third = syncNow()
      expect(second).toBe(third)
      userLoad.resolve(me)
      await Promise.all([first, second, third])

      expect(loadMe).toHaveBeenCalledTimes(2)
    })

    it('runs the following sync after a failed run', async () => {
      const userLoad = deferred()
      loadMe.mockImplementationOnce(() => userLoad.promise.then(() => { throw new Error('Network Error') }))

      const first = syncNow()
      const second = syncNow()
      userLoad.resolve()

      await expect(first).rejects.toThrow('Network Error')
      await second
      expect(lastSyncedAt.value).toMatch(isoPattern)
    })
  })

  describe('Stop', () => {
    it('waits for the running run and ignores its error', async () => {
      const userLoad = deferred()
      loadMe.mockImplementationOnce(() => userLoad.promise.then(() => { throw httpError(503) }))
      const run = syncNow()

      const stopped = stopSync()
      userLoad.resolve()
      await stopped

      expect(isSyncing.value).toBe(false)
      await expect(run).rejects.toThrow()
    })

    it('skips the queued run', async () => {
      const userLoad = deferred()
      loadMe.mockImplementationOnce(() => userLoad.promise)
      syncNow()
      const queued = syncNow()

      const stopped = stopSync()
      userLoad.resolve(me)
      await stopped

      await queued
      expect(loadMe).toHaveBeenCalledOnce()
    })

    it('allows runs again with the next syncNow', async () => {
      await stopSync()

      await syncNow()

      expect(loadMe).toHaveBeenCalledOnce()
      expect(lastSyncedAt.value).toMatch(isoPattern)
    })
  })

  describe('Retry', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })

    it('retries after 30 seconds when pending entries are left', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      sender.mockRejectedValueOnce(httpError(503))

      await syncNow()
      expect((await listEntries()).length).toBeGreaterThan(0)

      await vi.advanceTimersByTimeAsync(29999)
      expect(loadMe).toHaveBeenCalledOnce()
      await vi.advanceTimersByTimeAsync(1)

      await vi.waitFor(async () => expect(await listEntries()).toHaveLength(0))
      expect(loadMe).toHaveBeenCalledTimes(2)
    })

    it('retries after 30 seconds when the run failed without a block', async () => {
      loadMe.mockRejectedValueOnce(httpError(503))

      await expect(syncNow()).rejects.toThrow()
      await vi.advanceTimersByTimeAsync(30000)

      await vi.waitFor(() => expect(lastSyncedAt.value).toMatch(isoPattern))
      expect(loadMe).toHaveBeenCalledTimes(2)
    })

    it('does not retry when only failed entries and entries waiting behind them are left', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await enqueue({ kind: 'itemDelete', entityId: 'a', payload: {} })
      sender.mockRejectedValueOnce(httpError(400))

      await syncNow()
      await vi.advanceTimersByTimeAsync(30000)

      expect(loadMe).toHaveBeenCalledOnce()
      expect(deleteSender).not.toHaveBeenCalled()
    })

    it('does not retry while offline', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      sender.mockRejectedValueOnce(httpError(503))
      setNetworkConnected(false)

      await syncNow()
      await vi.advanceTimersByTimeAsync(30000)

      expect(loadMe).toHaveBeenCalledOnce()
    })

    it('does not retry while the sync is blocked', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      loadMe.mockRejectedValueOnce(httpError(401))

      await expect(syncNow()).rejects.toThrow()
      await vi.advanceTimersByTimeAsync(30000)

      expect(loadMe).toHaveBeenCalledOnce()
    })

    it('cancels the retry on stopSync', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      sender.mockRejectedValueOnce(httpError(503))

      await syncNow()
      await stopSync()
      await vi.advanceTimersByTimeAsync(30000)

      expect(loadMe).toHaveBeenCalledOnce()
    })

    it('does not retry a run that was running when stopSync was called', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      sender.mockRejectedValueOnce(httpError(503))

      const run = syncNow()
      await stopSync()
      await run
      await vi.advanceTimersByTimeAsync(30000)

      expect(loadMe).toHaveBeenCalledOnce()
      expect((await listEntries()).length).toBeGreaterThan(0)
    })
  })
})
