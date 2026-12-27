import { expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { server } from './setup/server.js'
import { apiUrl } from './setup/handlers/session.js'
import { failSecureStorage } from './mocks/capacitor/secureStorage.js'
import currentUser from './fixtures/currentUser.json'
import { setValue } from '../src/offline/kvStore.js'
import { router } from '../src/router.js'

it('opens the start page and syncs nothing when the session cannot be read', async () => {
  const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
  let userLoaded = false
  server.use(http.get(apiUrl('/user/current'), () => {
    userLoaded = true
    return HttpResponse.json(currentUser)
  }))
  await setValue('me', currentUser)
  failSecureStorage()
  document.body.innerHTML = '<div id="app"></div>'

  await import('../src/main.js')

  await vi.waitFor(() => expect(document.querySelector('[data-test="login-card-apple"]')).not.toBe(null))
  expect(router.currentRoute.value.path).toBe('/start')
  // Lets a wrongly started sync reach its user load
  await new Promise(resolve => setTimeout(resolve, 20))
  expect(userLoaded).toBe(false)
  logError.mockRestore()
})
