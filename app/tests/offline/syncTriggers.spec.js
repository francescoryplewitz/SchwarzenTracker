import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setNetworkConnected } from '../mocks/capacitor/network.js'
import { fireAppResume } from '../mocks/capacitor/app.js'
import { enqueue, listEntries, registerSender, retryEntries } from '../../src/offline/outbox.js'
import { isOnline } from '../../src/offline/connectivity.js'
import { lastSyncedAt, registerMeLoader, startSync, stopSync, syncNow } from '../../src/offline/sync.js'

const loadMe = vi.fn(async () => ({ id: 1 }))
const sender = vi.fn(async () => {})

// Waits for the background sync a trigger started, so it cannot run into the next test
async function expectBackgroundSync () {
  await vi.waitFor(() => expect(lastSyncedAt.value).not.toBe(null))
}

// Lets a wrongly started background sync reach its user load
const settle = () => new Promise(resolve => setTimeout(resolve, 20))

let userLoadsOnStart = 0

beforeAll(async () => {
  registerMeLoader(loadMe)
  registerSender('itemCreate', sender)
  await startSync()
  await expectBackgroundSync()
  userLoadsOnStart = loadMe.mock.calls.length
})

// stopSync of the previous test blocks the triggers until the next syncNow
beforeEach(async () => {
  await syncNow()
  loadMe.mockClear()
  sender.mockReset()
  lastSyncedAt.value = null
})

afterEach(async () => {
  await stopSync()
})

describe('Offline sync triggers', () => {
  it('synced once on start while online', () => {
    expect(userLoadsOnStart).toBe(1)
  })

  it('syncs after the network comes back', async () => {
    setNetworkConnected(false)
    expect(isOnline.value).toBe(false)

    setNetworkConnected(true)

    await expectBackgroundSync()
    expect(loadMe).toHaveBeenCalledOnce()
  })

  it('syncs when the app returns to the foreground online', async () => {
    fireAppResume()

    await expectBackgroundSync()
  })

  it('does not sync on resume or write while offline', async () => {
    setNetworkConnected(false)

    fireAppResume()
    await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
    await settle()

    expect(loadMe).not.toHaveBeenCalled()
    setNetworkConnected(true)
    await expectBackgroundSync()
    expect(sender).toHaveBeenCalledOnce()
  })

  it('sends a write right away while online', async () => {
    await enqueue({ kind: 'itemCreate', entityId: 'a', payload: { name: 'A' } })

    await expectBackgroundSync()
    expect(sender).toHaveBeenCalledWith(expect.objectContaining({ payload: { name: 'A' } }))
  })

  it('sends a retried entry right away', async () => {
    sender.mockRejectedValueOnce({ response: { status: 422 } })
    await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
    await expectBackgroundSync()
    const [failed] = await listEntries()
    expect(failed.state).toBe('failed')
    lastSyncedAt.value = null

    await retryEntries([failed.id])

    await expectBackgroundSync()
    expect(sender).toHaveBeenCalledTimes(2)
    expect(await listEntries()).toEqual([])
  })

  it('starts no sync after stopSync', async () => {
    await stopSync()

    setNetworkConnected(false)
    setNetworkConnected(true)
    fireAppResume()
    await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
    await settle()

    expect(loadMe).not.toHaveBeenCalled()
  })

  it('syncs once per trigger after the sync was stopped and started again', async () => {
    await stopSync()
    await startSync()
    await expectBackgroundSync()
    loadMe.mockClear()
    lastSyncedAt.value = null

    fireAppResume()

    await expectBackgroundSync()
    await settle()
    expect(loadMe).toHaveBeenCalledOnce()
  })

  it('logs a failed background sync instead of rejecting', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    loadMe.mockRejectedValueOnce(new Error('Network Error'))

    fireAppResume()

    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith('Background sync failed', expect.any(Error)))
    warn.mockRestore()
  })
})
