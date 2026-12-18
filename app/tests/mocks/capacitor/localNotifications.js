import { afterEach } from 'vitest'

// In-memory stand-in for @capacitor/local-notifications; tests set the answer of the permission prompt with
// setNotificationPermission and read the pending notifications with scheduledNotifications. Like the Android plugin,
// schedule opens the exact alarm settings (counted in exactAlarmPrompts) for every notification that is not marked
// inexact while setExactAlarm('denied') forbids exact alarms
let permission = 'prompt'
let promptAnswer = 'granted'
let permissionRequests = 0
let exactAlarm = 'granted'
let exactPrompts = 0
const scheduled = new Map()

export const LocalNotifications = {
  async checkPermissions () {
    return { display: permission }
  },
  async requestPermissions () {
    permissionRequests++
    permission = promptAnswer
    return { display: permission }
  },
  async checkExactNotificationSetting () {
    return { exact_alarm: exactAlarm }
  },
  async schedule ({ notifications }) {
    if (exactAlarm !== 'granted' && notifications.some(notification => notification.isExactNotification !== false)) {
      exactPrompts++
    }
    notifications.forEach(notification => scheduled.set(notification.id, notification))
    return { notifications: notifications.map(({ id }) => ({ id: String(id) })) }
  },
  async cancel ({ notifications }) {
    notifications.forEach(({ id }) => scheduled.delete(id))
  }
}

// The answer the user gives when the app asks for the permission
export function setNotificationPermission (answer) {
  promptAnswer = answer
}

export const scheduledNotifications = () => [...scheduled.values()]

export const notificationPermissionRequests = () => permissionRequests

// Whether the user allows exact alarms ('granted' | 'denied')
export function setExactAlarm (answer) {
  exactAlarm = answer
}

export const exactAlarmPrompts = () => exactPrompts

afterEach(() => {
  permission = 'prompt'
  promptAnswer = 'granted'
  permissionRequests = 0
  exactAlarm = 'granted'
  exactPrompts = 0
  scheduled.clear()
})
