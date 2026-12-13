import { describe, expect, it, vi } from 'vitest'
import { setNetworkConnected } from '../mocks/capacitor/network.js'
import { fireAppResume } from '../mocks/capacitor/app.js'
import { isOnline, onReconnect, onResume, startConnectivity } from '../../src/offline/connectivity.js'

describe('Offline connectivity', () => {
  it('follows the network status and reports only real reconnects', async () => {
    const reconnect = vi.fn()
    onReconnect(reconnect)
    setNetworkConnected(false)

    await startConnectivity()
    expect(isOnline.value).toBe(false)
    expect(reconnect).not.toHaveBeenCalled()

    setNetworkConnected(true)
    setNetworkConnected(true)
    expect(isOnline.value).toBe(true)
    expect(reconnect).toHaveBeenCalledOnce()

    setNetworkConnected(false)
    expect(isOnline.value).toBe(false)
    expect(reconnect).toHaveBeenCalledOnce()
    setNetworkConnected(true)
  })

  it('reports the app returning to the foreground', () => {
    const resume = vi.fn()
    onResume(resume)

    fireAppResume()

    expect(resume).toHaveBeenCalledOnce()
  })
})
