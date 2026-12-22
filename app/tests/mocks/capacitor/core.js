import { afterEach } from 'vitest'
import { WorkoutActivity } from './workoutActivity.js'

// In-memory stand-in for @capacitor/core: the app runs on iOS unless a test switches with setPlatform; registerPlugin
// hands out the fakes of the app's own native plugins
const plugins = { WorkoutActivity }
let platform = 'ios'

export const Capacitor = {
  getPlatform: () => platform
}

export const registerPlugin = name => plugins[name]

export function setPlatform (name) {
  platform = name
}

afterEach(() => {
  platform = 'ios'
})
