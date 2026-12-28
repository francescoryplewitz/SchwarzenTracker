// Shared helpers of the workout page specs: the page mounted in the app frame (toast, timer bar, sheets) on a running workout
import { vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import planSnapshot from '../fixtures/planSnapshot.json'
import AppRoot from '../../src/appRoot.vue'
import { createAppRouter } from '../../src/router.js'
import { listEntries } from '../../src/offline/outbox.js'
import { getPlan } from '../../src/plans/planStore.js'
import { getWorkout, patchWorkoutSet, startWorkout } from '../../src/workouts/workoutStore.js'
import { mountWithQuasar } from './mountWithQuasar.js'
import './signedIn.js'

const [, ownPlan] = planSnapshot

export const startTime = new Date('2026-12-11T09:00:00.000Z')

export const query = selector => document.querySelector(selector)
export const text = selector => query(selector).textContent.trim()
export const pressed = selector => query(selector).getAttribute('aria-pressed')
export const pass = seconds => vi.advanceTimersByTimeAsync(seconds * 1000)

export const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

// Opens the menu, then taps the action
export const selectMenu = async (testId, key) => {
  await click(`[data-test="${testId}-trigger"]`)
  await click(`[data-test="${testId}-item-${key}"]`)
}

export const menuKeys = async (testId) => {
  await click(`[data-test="${testId}-trigger"]`)
  const keys = Array.from(document.querySelectorAll(`[data-test^="${testId}-item-"]`)).map(item => item.dataset.test.replace(`${testId}-item-`, ''))
  document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', keyCode: 27, bubbles: true }))
  await flushPromises()
  return keys
}

// global: global mount options, e.g. { stubs: { transition: true } } to remove a closed toast at once
export const mountPage = async (id, view, global = {}) => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/training')
  await router.isReady()
  await router.push({ path: `/training/workouts/${id}`, query: view ? { view } : {} })
  mountWithQuasar(AppRoot, { router, attachTo: document.body, global })
  await flushPromises()
  return router
}

// Day B of the own plan: three curl sets, then three bench press sets; doneSets of them are completed beforehand
export async function startDayB (doneSets = 0) {
  const workout = await startWorkout(await getPlan(ownPlan.id), 'B')
  for (const set of workout.sets.slice(0, doneSets)) {
    await patchWorkoutSet(set, { completedAt: startTime.toISOString() })
  }
  return workout
}

export const entriesOf = async kind => (await listEntries()).filter(entry => entry.kind === kind)
export const payloadsOf = async kind => (await entriesOf(kind)).map(entry => entry.payload)

// Exercise ids of the stored workout in workout order, each with the set numbers of its sets
export async function storedStructure (workout) {
  const { sets } = await getWorkout(workout.id)
  const order = [...new Set(sets.map(set => set.exerciseId))]
  return order.map(exerciseId => [exerciseId, sets.filter(set => set.exerciseId === exerciseId).map(set => set.setNumber).sort()])
}

// One finger moving sideways over the guided view
export const swipe = async (fromX, toX) => {
  const guided = query('[data-test="workout-guided"]')
  const start = new Event('touchstart')
  start.touches = [{ clientX: fromX, clientY: 300 }]
  const end = new Event('touchend')
  end.changedTouches = [{ clientX: toX, clientY: 300 }]
  guided.dispatchEvent(start)
  guided.dispatchEvent(end)
  await flushPromises()
}

// The guided view changes its step by swiping
export const stepBack = () => swipe(100, 300)
export const stepForward = () => swipe(300, 100)
