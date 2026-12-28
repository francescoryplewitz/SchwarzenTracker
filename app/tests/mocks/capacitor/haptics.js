import { afterEach } from 'vitest'

// In-memory stand-in for @capacitor/haptics; tests read the calls with vibrations and impacts
const calls = []
const impactCalls = []

export const Haptics = {
  async vibrate (options) {
    calls.push(options)
  },
  async impact (options) {
    impactCalls.push(options)
  }
}

export const ImpactStyle = { Light: 'LIGHT' }

export const vibrations = () => calls
export const impacts = () => impactCalls

afterEach(() => {
  calls.length = 0
  impactCalls.length = 0
})
