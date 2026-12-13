import { afterEach } from 'vitest'

// In-memory stand-in for @capacitor/local-notifications; tests set the answer of the permission prompt with
// setNotificationPermission and read the pending notifications with scheduledNotifications
let permission = 'prompt'
let promptAnswer = 'granted'
let permissionRequests = 0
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
  async schedule ({ notifications }) {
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

afterEach(() => {
  permission = 'prompt'
  promptAnswer = 'granted'
  permissionRequests = 0
  scheduled.clear()
})
