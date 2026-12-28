import { afterEach } from 'vitest'

// In-memory stand-in for @capawesome/capacitor-google-sign-in; like the plugin it needs initialize first. Tests cancel
// the system dialog with cancelGoogleSignIn and read the calls with googleCalls
const calls = []
let initialized = false
let canceled = false

export const GoogleSignIn = {
  async initialize (options) {
    calls.push({ method: 'initialize', options })
    initialized = true
  },
  async signIn (options) {
    calls.push({ method: 'signIn', options })
    if (!initialized) {
      throw new Error('Not initialized')
    }
    if (canceled) {
      const error = new Error('Sign-in canceled')
      error.code = 'SIGN_IN_CANCELED'
      throw error
    }
    return { idToken: 'google-id-token', userId: '42', email: 'user@example.com' }
  },
  async signOut () {
    calls.push({ method: 'signOut' })
  }
}

export const googleCalls = () => calls

export function cancelGoogleSignIn () {
  canceled = true
}

afterEach(() => {
  calls.length = 0
  initialized = false
  canceled = false
})
