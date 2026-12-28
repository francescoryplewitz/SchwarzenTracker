import { afterEach } from 'vitest'

// In-memory stand-in for @aparajita/capacitor-secure-storage; like the plugin it stores JSON text and answers null for
// an unknown key. Tests let every access fail like a locked or damaged keychain with failSecureStorage
const items = new Map()
let failing = false

export const KeychainAccess = { afterFirstUnlockThisDeviceOnly: 3 }

function throwIfFailing () {
  if (failing) {
    throw new Error('osError')
  }
}

export const SecureStorage = {
  async get (key) {
    throwIfFailing()
    return items.has(key) ? JSON.parse(items.get(key)) : null
  },
  async set (key, data) {
    throwIfFailing()
    items.set(key, JSON.stringify(data))
  },
  async remove (key) {
    throwIfFailing()
    return items.delete(key)
  }
}

export function failSecureStorage () {
  failing = true
}

afterEach(() => {
  failing = false
  items.clear()
})
