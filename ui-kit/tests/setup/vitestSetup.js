import { afterEach } from 'vitest'
import { cleanupMountedWrappers } from './mountWithQuasar.js'

afterEach(() => {
  cleanupMountedWrappers()
})
