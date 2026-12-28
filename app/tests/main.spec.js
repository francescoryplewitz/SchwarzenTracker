import { afterEach, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { SecureStorage } from '@aparajita/capacitor-secure-storage'
import { server } from './setup/server.js'
import { apiUrl } from './setup/handlers/session.js'
import currentUser from './fixtures/currentUser.json'
import { setValue } from '../src/offline/kvStore.js'
import { stopSync } from '../src/offline/sync.js'
import { router } from '../src/router.js'

// main.js boots the app once per import, so the start without a session has its own spec
afterEach(async () => {
  await stopSync()
})

it('opens the app with the stored session and syncs with its key', async () => {
  const authorizations = []
  server.use(http.get(apiUrl('/user/current'), ({ request }) => {
    authorizations.push(request.headers.get('Authorization'))
    return HttpResponse.json(currentUser)
  }))
  await setValue('me', currentUser)
  await SecureStorage.set('session', { provider: 'google', key: 'stored-key' })
  document.body.innerHTML = '<div id="app"></div>'

  await import('../src/main.js')

  await vi.waitFor(() => expect(document.querySelector('[data-test="ui-nav-pill"]')).not.toBe(null))
  expect(router.currentRoute.value.path).toBe('/training')
  await vi.waitFor(() => expect(authorizations).toEqual(['Bearer stored-key']))
})
