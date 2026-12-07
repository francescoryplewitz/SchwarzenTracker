// In-memory stand-in for @capacitor/network; tests switch the connection with setNetworkConnected
let status = { connected: true, connectionType: 'wifi' }
const listeners = new Set()

export const Network = {
  async getStatus () {
    return status
  },
  async addListener (eventName, listener) {
    listeners.add(listener)
    return { remove: async () => listeners.delete(listener) }
  }
}

export function setNetworkConnected (connected) {
  status = { connected, connectionType: connected ? 'wifi' : 'none' }
  listeners.forEach(listener => listener(status))
}
