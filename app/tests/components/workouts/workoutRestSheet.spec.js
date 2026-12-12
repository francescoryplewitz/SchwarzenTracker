import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import planSnapshot from '../../fixtures/planSnapshot.json'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import { scheduledNotifications } from '../../mocks/capacitor/localNotifications.js'
import WorkoutRestSheet from '../../../src/components/workouts/workoutRestSheet.vue'
import '../../../src/session/currentUser.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { clearRest, restState, startRest } from '../../../src/workouts/restTimer.js'
import { patchWorkoutSet, startWorkout } from '../../../src/workouts/workoutStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [, ownPlan] = planSnapshot
const [, curls] = exerciseSnapshot
const now = new Date('2026-12-11T09:00:00.000Z')
const at = seconds => new Date(now.getTime() + seconds * 1000)

const query = selector => document.querySelector(`[data-test="${selector}"]`)
const text = selector => query(selector).textContent.trim()
const pass = seconds => vi.advanceTimersByTimeAsync(seconds * 1000)
const scheduledAt = () => scheduledNotifications().map(({ schedule }) => schedule.at)

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const minimized = []

// Like the workout page, the sheet is rendered only while the rest runs
const RestHost = defineComponent({
  name: 'RestHost',
  props: { workout: { type: Object, required: true } },
  setup: props => () => restState.value && h(WorkoutRestSheet, {
    modelValue: true,
    workout: props.workout,
    'onUpdate:modelValue': value => minimized.push(value)
  })
})

// Day B of the own plan starts with three curl sets; the rest runs after the first one
const mountSheet = async () => {
  const workout = await startWorkout(await getPlan(ownPlan.id), 'B')
  await patchWorkoutSet(workout.sets[0], { completedAt: now.toISOString() })
  await startRest({ workoutId: workout.id, setId: workout.sets[0].id, seconds: 90, title: 'Pause vorbei', body: 'Satz 2' })
  mountWithQuasar(RestHost, { attachTo: document.body, props: { workout } })
  await flushPromises()
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(now)
  await syncNow()
})

afterEach(async () => {
  minimized.length = 0
  await clearRest()
  await stopSync()
  vi.useRealTimers()
})

describe('WorkoutRestSheet', () => {
  it('shows the rest of the set and the next open set', async () => {
    await mountSheet()

    expect(text('workout-rest-subtitle')).toBe(`${curls.name} · nach Satz 1`)
    expect(text('ui-rest-timer-value')).toBe('01:30')
    expect(text('workout-rest-next-label')).toBe(`Satz 2 · ${curls.name}`)
  })

  it('adjusts the rest by 15 seconds and moves the notification', async () => {
    await mountSheet()

    await click('ui-rest-timer-plus')

    expect(text('ui-rest-timer-value')).toBe('01:45')
    expect(scheduledAt()).toEqual([at(105)])

    await click('ui-rest-timer-minus')

    expect(text('ui-rest-timer-value')).toBe('01:30')
    expect(scheduledAt()).toEqual([at(90)])
  })

  it('pauses and resumes the rest', async () => {
    await mountSheet()
    await pass(10)

    await click('ui-rest-timer-toggle')
    await pass(30)

    expect(text('ui-rest-timer-value')).toBe('01:20')
    expect(scheduledNotifications()).toEqual([])

    await click('ui-rest-timer-toggle')
    await pass(5)

    expect(text('ui-rest-timer-value')).toBe('01:15')
    expect(scheduledAt()).toEqual([at(40 + 80)])
  })

  it('skips the rest and cancels the notification', async () => {
    await mountSheet()

    await click('ui-rest-timer-skip')

    expect(restState.value).toBe(null)
    expect(query('ui-rest-timer')).toBe(null)
    expect(scheduledNotifications()).toEqual([])
  })

  it('minimizes the sheet', async () => {
    await mountSheet()

    await click('workout-rest-minimize')

    expect(minimized).toEqual([false])
    expect(restState.value).not.toBe(null)
  })
})
