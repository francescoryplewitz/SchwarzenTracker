import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setPlatform } from '../mocks/capacitor/core.js'
import {
  exactAlarmPrompts, notificationPermissionRequests, scheduledNotifications, setExactAlarm, setNotificationPermission
} from '../mocks/capacitor/localNotifications.js'
import { vibrations } from '../mocks/capacitor/haptics.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import {
  adjustRest, clearRest, pauseRest, remainingSeconds, restState, restoreRest, resumeRest, retargetRest, running, skipRest, startRest
} from '../../src/workouts/restTimer.js'

const now = new Date('2026-12-11T10:00:00.000Z')
const at = seconds => new Date(now.getTime() + seconds * 1000)
const next = { setId: 'set-2', setNumber: 2, exerciseName: 'Bankdrücken' }
const rest = { workoutId: 'workout-1', kind: 'set', setId: 'set-1', next, seconds: 90, title: 'Pause vorbei', body: 'Zeit für Satz 2 · Bankdrücken' }
const notification = { title: rest.title, body: rest.body }

const pass = seconds => vi.advanceTimersByTimeAsync(seconds * 1000)
const scheduledAt = () => scheduledNotifications().map(({ schedule }) => schedule.at)
// The countdown interval the Live Activity draws: always as long as the total
const interval = () => [restState.value.startedAt, restState.value.endsAt]
const intervalOf = (startSeconds, endSeconds) => [at(startSeconds).toISOString(), at(endSeconds).toISOString()]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(now)
})

afterEach(async () => {
  await clearRest()
  vi.useRealTimers()
})

describe('Rest timer', () => {
  describe('Start', () => {
    it('counts down the rest and stores it for a restart', async () => {
      await startRest(rest)

      expect(remainingSeconds.value).toBe(90)
      expect(running.value).toBe(true)
      expect(await getValue('restTimer')).toEqual({
        workoutId: 'workout-1',
        kind: 'set',
        setId: 'set-1',
        workoutExerciseId: null,
        next,
        startedAt: now.toISOString(),
        endsAt: at(90).toISOString(),
        totalSeconds: 90,
        pausedRemaining: null,
        notification
      })

      await pass(30)

      expect(remainingSeconds.value).toBe(60)
    })

    it('asks for the permission on the first rest and schedules an exact notification with sound that also shows in the open app', async () => {
      await startRest(rest)

      expect(notificationPermissionRequests()).toBe(1)
      expect(scheduledNotifications()).toEqual([{
        id: 1, title: rest.title, body: rest.body, schedule: { at: at(90), allowWhileIdle: true }, foreground: true, sound: 'default'
      }])
    })

    it('starts the rest after the warm-up of an exercise with its own notification', async () => {
      await startRest({
        workoutId: 'workout-1', kind: 'warmup', workoutExerciseId: 'workout-exercise-1', next: { setNumber: 1, exerciseName: 'Bankdrücken' }, seconds: 120, title: 'Aufwärm-Pause vorbei', body: 'Zeit für Satz 1 · Bankdrücken'
      })

      expect(await getValue('restTimer')).toMatchObject({
        kind: 'warmup', setId: null, workoutExerciseId: 'workout-exercise-1', next: { setNumber: 1, exerciseName: 'Bankdrücken' }, totalSeconds: 120
      })
      expect(scheduledNotifications()).toMatchObject([{ title: 'Aufwärm-Pause vorbei', body: 'Zeit für Satz 1 · Bankdrücken', schedule: { at: at(120) } }])

      await pass(120)

      expect(vibrations()).toHaveLength(1)
      expect(restState.value).toBe(null)
    })

    it('does not ask again and replaces the notification of a running rest', async () => {
      await startRest(rest)
      await startRest({ ...rest, setId: 'set-2', seconds: 60 })

      expect(notificationPermissionRequests()).toBe(1)
      expect(restState.value.setId).toBe('set-2')
      expect(scheduledAt()).toEqual([at(60)])
    })

    it('vibrates at the end and clears the rest, but keeps the notification that is due then', async () => {
      await startRest(rest)

      await pass(90)

      expect(vibrations()).toHaveLength(1)
      expect(remainingSeconds.value).toBe(0)
      expect(running.value).toBe(false)
      expect(restState.value).toBe(null)
      expect(await getValue('restTimer')).toBe(null)
      expect(scheduledAt()).toEqual([at(90)])
    })

    it('starts no rest of 0 seconds and schedules no notification', async () => {
      await startRest({ ...rest, seconds: 0 })
      await pass(1)

      expect(restState.value).toBe(null)
      expect(await getValue('restTimer')).toBe(null)
      expect(notificationPermissionRequests()).toBe(0)
      expect(scheduledNotifications()).toEqual([])
      expect(vibrations()).toEqual([])
    })

    it('schedules no notification when the permission is denied, but still vibrates', async () => {
      setNotificationPermission('denied')
      await startRest(rest)
      await startRest(rest)

      expect(notificationPermissionRequests()).toBe(1)
      expect(scheduledNotifications()).toEqual([])

      await pass(90)

      expect(vibrations()).toHaveLength(1)
    })
  })

  describe('Exact alarm on Android', () => {
    const exactOptions = () => scheduledNotifications().map(({ isExactNotification }) => isExactNotification)

    beforeEach(() => {
      setPlatform('android')
      setExactAlarm('denied')
    })

    it('schedules the first notification exact, which asks for the exact alarm once, and later ones inexact', async () => {
      await startRest(rest)

      expect(exactOptions()).toEqual([undefined])
      expect(exactAlarmPrompts()).toBe(1)
      expect(await getValue('exactAlarmAsked')).toBe(true)

      await adjustRest(15)
      await startRest({ ...rest, setId: 'set-2' })

      expect(exactOptions()).toEqual([false])
      expect(exactAlarmPrompts()).toBe(1)
    })

    it('schedules exact again once the user allows exact alarms', async () => {
      await startRest(rest)
      setExactAlarm('granted')

      await startRest({ ...rest, setId: 'set-2' })

      expect(exactOptions()).toEqual([true])
      expect(exactAlarmPrompts()).toBe(1)
    })

    it('does not use up the one question while the notifications are denied', async () => {
      setNotificationPermission('denied')
      await startRest(rest)

      expect(await getValue('exactAlarmAsked')).toBe(null)
    })

    it('passes no option on iOS', async () => {
      setPlatform('ios')
      await startRest(rest)
      await startRest({ ...rest, setId: 'set-2' })

      expect(exactOptions()).toEqual([undefined])
      expect(await getValue('exactAlarmAsked')).toBe(null)
    })
  })

  describe('Adjust', () => {
    it('adds and removes 15 seconds and moves the notification', async () => {
      await startRest(rest)
      await pass(10)

      await adjustRest(15)

      expect(remainingSeconds.value).toBe(95)
      expect(restState.value.totalSeconds).toBe(105)
      expect(scheduledAt()).toEqual([at(105)])
      expect(interval()).toEqual(intervalOf(0, 105))
      expect(await getValue('restTimer')).toMatchObject({ startedAt: now.toISOString(), endsAt: at(105).toISOString() })

      await adjustRest(-15)

      expect(remainingSeconds.value).toBe(80)
      expect(restState.value.totalSeconds).toBe(90)
      expect(interval()).toEqual(intervalOf(0, 90))
      expect(scheduledAt()).toEqual([at(90)])
    })

    it('ends the rest without a notification when less than 15 seconds were left', async () => {
      await startRest({ ...rest, seconds: 10 })

      await adjustRest(-15)
      await pass(1)

      expect(remainingSeconds.value).toBe(0)
      expect(restState.value).toBe(null)
      expect(await getValue('restTimer')).toBe(null)
      expect(scheduledNotifications()).toEqual([])
      expect(vibrations()).toEqual([])
    })

    it('ends a paused rest when it reaches 0 seconds', async () => {
      await startRest({ ...rest, seconds: 15 })
      await pauseRest()

      await adjustRest(-15)

      expect(restState.value).toBe(null)
      expect(remainingSeconds.value).toBe(0)
      expect(scheduledNotifications()).toEqual([])
    })
  })

  describe('Retarget', () => {
    const target = { next: { setId: 'set-9', setNumber: 1, exerciseName: 'Curls' }, body: 'Zeit für Satz 1 · Curls' }

    it('leads the running rest to another set and announces it at the same time', async () => {
      await startRest(rest)
      await pass(10)

      await retargetRest(target)

      expect(restState.value).toMatchObject({ setId: 'set-1', next: target.next, totalSeconds: 90 })
      expect(remainingSeconds.value).toBe(80)
      expect(interval()).toEqual(intervalOf(0, 90))
      expect(scheduledNotifications()).toHaveLength(1)
      expect(scheduledNotifications()[0]).toMatchObject({ title: rest.title, body: target.body, schedule: { at: at(90) } })
      expect(await getValue('restTimer')).toMatchObject({ next: target.next, notification: { title: rest.title, body: target.body } })
    })

    it('schedules no notification for a paused rest and announces the new set after the resume', async () => {
      await startRest(rest)
      await pauseRest()

      await retargetRest(target)

      expect(restState.value).toMatchObject({ next: target.next, pausedRemaining: 90 })
      expect(scheduledNotifications()).toEqual([])

      await resumeRest()

      expect(scheduledNotifications()[0]).toMatchObject({ body: target.body })
    })
  })

  describe('Pause', () => {
    it('stops the countdown and cancels the notification', async () => {
      await startRest(rest)
      await pass(20)

      await pauseRest()
      await pass(30)

      expect(remainingSeconds.value).toBe(70)
      expect(running.value).toBe(false)
      expect(scheduledNotifications()).toEqual([])
      expect(await getValue('restTimer')).toMatchObject({ startedAt: null, endsAt: null, pausedRemaining: 70 })
    })

    it('adjusts the paused rest and continues it with a new notification', async () => {
      await startRest(rest)
      await pass(20)
      await pauseRest()
      await pass(30)

      await adjustRest(15)

      expect(remainingSeconds.value).toBe(85)
      expect(restState.value).toMatchObject({ startedAt: null, endsAt: null, totalSeconds: 105 })
      expect(scheduledNotifications()).toEqual([])

      await resumeRest()

      expect(running.value).toBe(true)
      expect(scheduledAt()).toEqual([at(50 + 85)])
      // 20 of 105 seconds were used, so the interval starts 20 seconds before the resume
      expect(interval()).toEqual(intervalOf(30, 135))
      expect(await getValue('restTimer')).toMatchObject({ startedAt: at(30).toISOString(), endsAt: at(135).toISOString(), pausedRemaining: null })

      await pass(5)

      expect(remainingSeconds.value).toBe(80)
    })
  })

  describe('Skip', () => {
    it('ends the rest without vibration and cancels the notification', async () => {
      await startRest(rest)

      await skipRest()
      await pass(90)

      expect(restState.value).toBe(null)
      expect(remainingSeconds.value).toBe(0)
      expect(scheduledNotifications()).toEqual([])
      expect(vibrations()).toEqual([])
      expect(await getValue('restTimer')).toBe(null)
    })
  })

  describe('Restore after a restart', () => {
    const stored = { workoutId: 'workout-1', kind: 'set', setId: 'set-1', workoutExerciseId: null, next, totalSeconds: 90, notification }

    it('continues the stored rest', async () => {
      await setValue('restTimer', { ...stored, startedAt: at(-50).toISOString(), endsAt: at(40).toISOString(), pausedRemaining: null })

      await restoreRest()

      expect(remainingSeconds.value).toBe(40)
      expect(running.value).toBe(true)

      await pass(40)

      expect(vibrations()).toHaveLength(1)
      expect(restState.value).toBe(null)
    })

    it('keeps a paused rest paused', async () => {
      await setValue('restTimer', { ...stored, startedAt: null, endsAt: null, pausedRemaining: 25 })

      await restoreRest()
      await pass(10)

      expect(remainingSeconds.value).toBe(25)
      expect(running.value).toBe(false)
    })

    it('clears a rest that ended while the app was closed without vibration', async () => {
      await setValue('restTimer', { ...stored, startedAt: at(-150).toISOString(), endsAt: at(-60).toISOString(), pausedRemaining: null })

      await restoreRest()

      expect(restState.value).toBe(null)
      expect(vibrations()).toEqual([])
      expect(await getValue('restTimer')).toBe(null)
    })

    it('starts without rest when none is stored', async () => {
      await restoreRest()

      expect(restState.value).toBe(null)
      expect(remainingSeconds.value).toBe(0)
    })
  })
})
