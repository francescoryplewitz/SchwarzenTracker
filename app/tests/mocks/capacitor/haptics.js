import { afterEach } from 'vitest'

// In-memory stand-in for @capacitor/haptics; tests read the vibrations with vibrations
const calls = []

export const Haptics = {
  async vibrate (options) {
    calls.push(options)
  }
}

export const vibrations = () => calls

afterEach(() => {
  calls.length = 0
})
