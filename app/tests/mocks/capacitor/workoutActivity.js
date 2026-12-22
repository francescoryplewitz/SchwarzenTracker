import { afterEach } from 'vitest'

// In-memory stand-in for the native plugin WorkoutActivity (registered through the @capacitor/core fake); tests read
// the calls with activityCalls and let them fail like switched-off Live Activities with rejectActivityCalls
const calls = []
let rejecting = false

async function record (call) {
  calls.push(call)
  if (rejecting) {
    throw new Error('Live Activities are disabled')
  }
}

export const WorkoutActivity = {
  show: payload => record({ method: 'show', payload }),
  end: () => record({ method: 'end' })
}

export const activityCalls = () => calls

export function rejectActivityCalls () {
  rejecting = true
}

afterEach(() => {
  calls.length = 0
  rejecting = false
})
