// Rest timer between sets (#11): one rest at a time, stored in kv so it continues after an app restart. A local
// notification announces the end in the background (#6, #30), a vibration when the rest ends while the app is open.
//
// restState                ref: { workoutId, setId, endsAt (ISO, while running), totalSeconds, pausedRemaining (seconds,
//                          null while running), notification: { title, body } } or null without rest
// remainingSeconds         ref: seconds left, 0 without rest
// running                  computed: the rest counts down
// startRest({ workoutId, setId, seconds, title, body })
//                          starts (or replaces) the rest; title and body are the texts of the notification at the end;
//                          the first rest asks for the notification permission, denied → no notification, only vibration;
//                          a rest of 0 seconds does not start
// adjustRest(delta)        adds delta seconds (e.g. ±15) to the rest and its total; reaching 0 left ends the rest (clearRest)
// pauseRest()              stops the countdown and cancels the notification
// resumeRest()             continues the countdown and schedules the notification again
// skipRest(), clearRest()  end the rest without vibration
// restoreRest()            app start: continues the stored rest; one that ended meanwhile ends without vibration
import { computed, ref } from 'vue'
import { Haptics } from '@capacitor/haptics'
import { LocalNotifications } from '@capacitor/local-notifications'
import { getValue, setValue } from '../offline/kvStore.js'

const storageKey = 'restTimer'
const notificationId = 1
const tickMs = 250
// A rest that ended longer ago (the app was in the background or closed) ends without vibration
const vibrationWindowMs = 2000

export const restState = ref(null)
export const remainingSeconds = ref(0)
export const running = computed(() => restState.value != null && restState.value.pausedRemaining == null)

let ticker = null

const secondsLeft = state => Math.max(0, Math.ceil((Date.parse(state.endsAt) - Date.now()) / 1000))
const endsAtIn = seconds => new Date(Date.now() + seconds * 1000).toISOString()

async function store (state) {
  restState.value = state
  await setValue(storageKey, state)
}

const cancelNotification = () => LocalNotifications.cancel({ notifications: [{ id: notificationId }] })

// iOS shows it only in the background (foreground: false); inexact on Android, so it never opens the exact-alarm settings
async function scheduleNotification (state) {
  let { display } = await LocalNotifications.checkPermissions()
  if (display.startsWith('prompt')) {
    ({ display } = await LocalNotifications.requestPermissions())
  }
  if (display === 'granted') {
    await LocalNotifications.schedule({
      notifications: [{
        id: notificationId,
        ...state.notification,
        schedule: { at: new Date(state.endsAt), allowWhileIdle: true },
        foreground: false,
        isExactNotification: false
      }]
    })
  }
}

function stopTicker () {
  clearInterval(ticker)
  ticker = null
}

function tick () {
  const endedMs = Date.now() - Date.parse(restState.value.endsAt)
  remainingSeconds.value = secondsLeft(restState.value)
  if (remainingSeconds.value === 0) {
    if (endedMs < vibrationWindowMs) {
      Haptics.vibrate({ duration: 500 })
    }
    clearRest()
  }
}

function startTicker () {
  stopTicker()
  ticker = setInterval(tick, tickMs)
  tick()
}

export async function startRest ({ workoutId, setId, seconds, title, body }) {
  if (seconds <= 0) {
    return
  }
  const state = { workoutId, setId, endsAt: endsAtIn(seconds), totalSeconds: seconds, pausedRemaining: null, notification: { title, body } }
  await store(state)
  startTicker()
  await scheduleNotification(state)
}

export async function adjustRest (delta) {
  const state = restState.value
  const left = (state.pausedRemaining ?? secondsLeft(state)) + delta
  if (left <= 0) {
    await clearRest()
    return
  }
  state.totalSeconds = Math.max(0, state.totalSeconds + delta)
  remainingSeconds.value = left
  if (state.pausedRemaining != null) {
    state.pausedRemaining = left
    await store(state)
    return
  }
  state.endsAt = endsAtIn(left)
  await store(state)
  await scheduleNotification(state)
}

export async function pauseRest () {
  const state = restState.value
  stopTicker()
  state.pausedRemaining = secondsLeft(state)
  state.endsAt = null
  remainingSeconds.value = state.pausedRemaining
  await store(state)
  await cancelNotification()
}

export async function resumeRest () {
  const state = restState.value
  state.endsAt = endsAtIn(state.pausedRemaining)
  state.pausedRemaining = null
  await store(state)
  startTicker()
  await scheduleNotification(state)
}

export async function clearRest () {
  stopTicker()
  restState.value = null
  remainingSeconds.value = 0
  await setValue(storageKey, null)
  await cancelNotification()
}

export { clearRest as skipRest }

// The notification of a running rest stays scheduled on the device across the restart
export async function restoreRest () {
  const state = await getValue(storageKey)
  if (state == null) {
    return
  }
  restState.value = state
  if (state.pausedRemaining != null) {
    remainingSeconds.value = state.pausedRemaining
    return
  }
  startTicker()
}
