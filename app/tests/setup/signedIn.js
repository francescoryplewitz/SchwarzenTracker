import { beforeEach } from 'vitest'
import { session, sessionExpired } from '../../src/session/session.js'

// Import this in every spec that opens a page of the app: without a session the router shows only the start page
export const testSession = { provider: 'google', key: 'test-session-key' }

beforeEach(() => {
  session.value = testSession
  sessionExpired.value = false
})
