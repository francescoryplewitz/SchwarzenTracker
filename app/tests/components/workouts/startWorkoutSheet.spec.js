import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import planSnapshot from '../../fixtures/planSnapshot.json'
import StartWorkoutSheet from '../../../src/components/workouts/startWorkoutSheet.vue'
import { createAppRouter } from '../../../src/router.js'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { startWorkout } from '../../../src/workouts/workoutStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import '../../setup/signedIn.js'

const [systemPlan, ownPlan, emptyPlan] = planSnapshot

const mountSheet = async (props = {}) => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/training')
  await router.isReady()
  const { wrapper } = mountWithQuasar(StartWorkoutSheet, { router, attachTo: document.body, props: { modelValue: true, ...props } })
  await flushPromises()
  return { wrapper, router }
}

const query = selector => document.querySelector(`[data-test="${selector}"]`)
const text = selector => query(selector).textContent.trim()
const planLabels = () => [...document.querySelectorAll('[data-test^="start-workout-plan-"][data-test$="-label"]')].map(label => label.textContent.trim())
const isSelected = planId => query(`start-workout-plan-${planId}`).getAttribute('aria-current') === 'true'

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const createEntries = async () => (await listEntries()).filter(entry => entry.kind === 'workoutCreate')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T10:00:00'))
  await syncNow()
})

afterEach(async () => {
  await stopSync()
  vi.useRealTimers()
})

describe('StartWorkoutSheet', () => {
  describe('Plans', () => {
    it('lists favorites first, then own plans, then system plans', async () => {
      server.use(http.get(apiUrl('/plans/snapshot'), () => HttpResponse.json([{ ...systemPlan, isFavorite: false }, ownPlan, emptyPlan])))
      await syncNow()
      await mountSheet()

      expect(text('start-workout-sheet-title')).toBe('Workout starten')
      expect(planLabels()).toEqual([emptyPlan.name, ownPlan.name, systemPlan.name])
      expect(query('start-workout-submit').disabled).toBe(true)
      expect(query('start-workout-days')).toBe(null)
    })

    it('starts a plan without split days without a day and opens the workout', async () => {
      const { wrapper, router } = await mountSheet()

      await click(`start-workout-plan-${systemPlan.id}`)
      expect(isSelected(systemPlan.id)).toBe(true)
      expect(query('start-workout-days')).toBe(null)

      await click('start-workout-submit')

      const [entry] = await createEntries()
      expect(entry.payload).toMatchObject({ planId: systemPlan.id, planName: systemPlan.name, dayType: null, status: 'IN_PROGRESS' })
      expect(router.currentRoute.value.fullPath).toBe(`/training/workouts/${entry.entityId}`)
      expect(wrapper.emitted('update:modelValue')[0]).toEqual([false])
    })
  })

  describe('Day choice', () => {
    it('preselects the suggested day with the last workout and starts the chosen day', async () => {
      const { router } = await mountSheet()

      await click(`start-workout-plan-${ownPlan.id}`)

      expect(text('start-workout-day-A')).toBe('Tag A')
      expect(text('start-workout-day-B')).toBe('Tag B · Vorschlag')
      expect(query('start-workout-day-B').getAttribute('aria-pressed')).toBe('true')
      expect(text('start-workout-last')).toBe('Zuletzt: Tag A am 8. Dez.')

      await click('start-workout-day-A')
      expect(query('start-workout-day-A').getAttribute('aria-pressed')).toBe('true')
      await click('start-workout-submit')

      const [entry] = await createEntries()
      expect(entry.payload).toMatchObject({ planId: ownPlan.id, dayType: 'A' })
      expect(entry.payload.sets.map(set => set.planExerciseId)).toEqual(Array(4).fill(ownPlan.exercises[0].id))
      expect(router.currentRoute.value.fullPath).toBe(`/training/workouts/${entry.entityId}`)
    })

    it('opens with a preselected plan and its suggested day', async () => {
      await mountSheet({ planId: ownPlan.id })

      expect(isSelected(ownPlan.id)).toBe(true)
      expect(query('start-workout-day-B').getAttribute('aria-pressed')).toBe('true')
      expect(query('start-workout-submit').disabled).toBe(false)
    })

    it('suggests day A without a completed workout of the plan', async () => {
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([])))
      await syncNow()
      await mountSheet({ planId: ownPlan.id })

      expect(text('start-workout-day-A')).toBe('Tag A · Vorschlag')
      expect(query('start-workout-day-A').getAttribute('aria-pressed')).toBe('true')
      expect(query('start-workout-last')).toBe(null)
    })
  })

  describe('Running workout', () => {
    it('resumes the running workout instead of starting another one', async () => {
      const running = await startWorkout(await getPlan(systemPlan.id), null)
      const { wrapper, router } = await mountSheet({ planId: ownPlan.id })

      expect(text('start-workout-running')).toContain('Es läuft schon ein Workout')
      expect(text('start-workout-running')).toContain(`„${systemPlan.name}“ läuft noch.`)
      expect(query('start-workout-plans')).toBe(null)
      expect(query('start-workout-submit')).toBe(null)

      await click('start-workout-resume')

      expect(await createEntries()).toHaveLength(1)
      expect(router.currentRoute.value.fullPath).toBe(`/training/workouts/${running.id}`)
      expect(wrapper.emitted('update:modelValue')[0]).toEqual([false])
    })
  })
})
