// Rest timer (#11): the rest after a set or after the warm-up of an exercise; one rest at a time, stored in kv so it
// continues after an app restart. A local notification with sound announces the end, also while the app is open
// (#6, #30); a vibration is added when the rest ends while the app is open.
//
// restState                ref: { workoutId, kind: 'set' | 'warmup', setId, workoutExerciseId,
//                          next: { setId, setNumber, exerciseName } | null (the set the rest leads to),
//                          startedAt, endsAt (ISO, null while paused; endsAt − startedAt = totalSeconds, the Live Activity
//                          draws its progress from them), totalSeconds, pausedRemaining (seconds, null while running),
//                          notification: { title, body } } or null without rest
// remainingSeconds         ref: seconds left, 0 without rest
// running                  computed: the rest counts down
// startRest({ workoutId, kind, setId = null, workoutExerciseId = null, next, seconds, title, body })
//                          starts (or replaces) the rest; title and body are the texts of the notification at the end;
//                          the first rest asks for the notification permission, denied → no notification, only vibration;
//                          a rest of 0 seconds does not start
// adjustRest(delta)        adds delta seconds (e.g. ±15) to the rest and its total; reaching 0 left ends the rest (clearRest)
// retargetRest({ next, body })
//                          the rest leads to another set (the order of the exercises changed): sets next and the body of
//                          the notification and schedules the notification of a running rest again
// pauseRest()              stops the countdown and cancels the notification
// resumeRest()             continues the countdown and schedules the notification again
// skipRest(), clearRest()  end the rest without vibration and cancel the notification
// restoreRest()            app start: continues the stored rest; one that ended meanwhile ends without vibration
// A rest that runs out keeps its notification: it is due at that moment and shows while the app is open.
import { computed, ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { Haptics } from '@capacitor/haptics'
import { LocalNotifications } from '@capacitor/local-notifications'
import { getValue, setValue } from '../offline/kvStore.js'

const storageKey = 'restTimer'
const exactAlarmAskedKey = 'exactAlarmAsked'
const notificationId = 1
const tickMs = 250
// A rest that ended longer ago (the app was in the background or closed) ends without vibration
const vibrationWindowMs = 2000

export const restState = ref(null)
export const remainingSeconds = ref(0)
export const running = computed(() => restState.value != null && restState.value.pausedRemaining == null)

let ticker = null

const secondsLeft = state => Math.max(0, Math.ceil((Date.parse(state.endsAt) - Date.now()) / 1000))

// The countdown ends in the given seconds; its start lies totalSeconds before the end
function countDown (state, seconds) {
  const endsAtMs = Date.now() + seconds * 1000
  state.endsAt = new Date(endsAtMs).toISOString()
  state.startedAt = new Date(endsAtMs - state.totalSeconds * 1000).toISOString()
}

async function store (state) {
  restState.value = state
  await setValue(storageKey, state)
}

// Android: the plugin opens the system screen "Alarms & reminders" on every schedule that wants an exact alarm (its
// default) while the app is not allowed to set one. So only the first schedule goes out with the default and asks
// once; later ones are exact only while the user allows it, else inexact. Other platforms get no option
async function exactOption () {
  if (Capacitor.getPlatform() !== 'android') {
    return {}
  }
  if (await getValue(exactAlarmAskedKey) == null) {
    await setValue(exactAlarmAskedKey, true)
    return {}
  }
  return { isExactNotification: (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted' }
}

const cancelNotification = () => LocalNotifications.cancel({ notifications: [{ id: notificationId }] })

// foreground: true shows it while the app is open too. Sound: the iOS plugin sets a sound only for a non-empty name
// (LocalNotificationsPlugin.swift; without it the notification is silent, an empty string too, unlike the typings say)
// and a name without a bundled file plays the default system sound; Android finds no file either and keeps its default
// channel with the default sound.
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
        foreground: true,
        sound: 'default',
        ...await exactOption()
      }]
    })
  }
}

function stopTicker () {
  clearInterval(ticker)
  ticker = null
}

// Ends the rest and leaves its notification as it is
async function endRest () {
  stopTicker()
  restState.value = null
  remainingSeconds.value = 0
  await setValue(storageKey, null)
}

function tick () {
  const endedMs = Date.now() - Date.parse(restState.value.endsAt)
  remainingSeconds.value = secondsLeft(restState.value)
  if (remainingSeconds.value === 0) {
    if (endedMs < vibrationWindowMs) {
      Haptics.vibrate({ duration: 500 })
    }
    endRest()
  }
}

function startTicker () {
  stopTicker()
  ticker = setInterval(tick, tickMs)
  tick()
}

export async function startRest ({ workoutId, kind, setId = null, workoutExerciseId = null, next, seconds, title, body }) {
  if (seconds <= 0) {
    return
  }
  const state = { workoutId, kind, setId, workoutExerciseId, next, totalSeconds: seconds, pausedRemaining: null, notification: { title, body } }
  countDown(state, seconds)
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
  countDown(state, left)
  await store(state)
  await scheduleNotification(state)
}

export async function retargetRest ({ next, body }) {
  const state = restState.value
  state.next = next
  state.notification.body = body
  await store(state)
  if (state.pausedRemaining == null) {
    await scheduleNotification(state)
  }
}

export async function pauseRest () {
  const state = restState.value
  stopTicker()
  state.pausedRemaining = secondsLeft(state)
  state.startedAt = null
  state.endsAt = null
  remainingSeconds.value = state.pausedRemaining
  await store(state)
  await cancelNotification()
}

export async function resumeRest () {
  const state = restState.value
  countDown(state, state.pausedRemaining)
  state.pausedRemaining = null
  await store(state)
  startTicker()
  await scheduleNotification(state)
}

export async function clearRest () {
  await endRest()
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
