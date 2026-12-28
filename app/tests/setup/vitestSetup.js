import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import { cleanupMountedWrappers } from './mountWithQuasar.js'
import { server } from './server.js'
import { setLocale } from '../../src/i18n/index.js'

// jsdom has no scrolling; exerciseCarousel.spec.js covers the positions
HTMLElement.prototype.scrollTo = () => {}

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

// jsdom reports en-US as device language, specs assert the German texts
beforeEach(() => {
  setLocale('de')
})

afterEach(() => {
  cleanupMountedWrappers()
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})
