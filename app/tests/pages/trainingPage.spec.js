import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import workoutSnapshot from '../fixtures/workoutSnapshot.json'
import planSnapshot from '../fixtures/planSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import TrainingPage from '../../src/pages/trainingPage.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { discardEntries, listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { refreshFailedCount } from '../../src/outbox/unsentEntries.js'
import { getPlan } from '../../src/plans/planStore.js'
import { getWorkout, patchWorkoutSet, pauseWorkout, startWorkout } from '../../src/workouts/workoutStore.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const [abandonedPush, completedUpperA, completedWithoutPlan] = workoutSnapshot
const [systemPlan, ownPlan] = planSnapshot
// Thursday of the week of the snapshot workouts (local time)
const now = new Date('2026-12-10T10:00:00')
const novemberWorkout = {
  ...completedWithoutPlan,
  id: '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f',
  startedAt: '2026-11-28T10:00:00.000Z',
  completedAt: '2026-11-28T10:49:00.000Z',
  sets: completedWithoutPlan.sets.map(set => ({ ...set, id: `${set.id.slice(0, -4)}ffff`, workoutId: '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f' }))
}

const mountPage = async () => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/training')
  await router.isReady()
  const { wrapper } = mountWithQuasar(TrainingPage, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

const query = selector => document.querySelector(selector)
const text = (wrapper, selector) => wrapper.find(`[data-test="${selector}"]`).text()
const exists = (wrapper, selector) => wrapper.find(`[data-test="${selector}"]`).exists()
const rowIds = wrapper => wrapper.findAll('[data-test^="training-row-"][data-test$="-label"]')
  .map(label => label.attributes('data-test').slice('training-row-'.length, -'-label'.length))
const captions = wrapper => wrapper.findAll('[data-test^="training-group-"][data-test$="-caption"]').map(caption => caption.text())

const click = async (wrapper, selector) => {
  await wrapper.find(`[data-test="${selector}"]`).trigger('click')
  await flushPromises()
}

// Running workout of day B of the own plan, started 42:15 minutes ago
async function startRunningWorkout () {
  vi.setSystemTime(new Date(now.getTime() - (42 * 60 + 15) * 1000))
  const workout = await startWorkout(await getPlan(ownPlan.id), 'B')
  vi.setSystemTime(now)
  return workout
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(now)
  await syncNow()
  await refreshFailedCount()
})

afterEach(async () => {
  await discardEntries((await listEntries()).map(entry => entry.id))
  await stopSync()
  vi.useRealTimers()
})

describe('TrainingPage', () => {
  describe('Running workout', () => {
    it('shows the running workout with ticking duration, progress and next set and resumes it', async () => {
      const workout = await startRunningWorkout()
      const { wrapper, router } = await mountPage()

      expect(text(wrapper, 'training-active-status')).toBe('Läuft')
      expect(text(wrapper, 'training-active-title')).toBe(ownPlan.name)
      expect(text(wrapper, 'training-active-day')).toBe('Tag B')
      expect(text(wrapper, 'training-active-duration')).toBe('42:15')
      expect(text(wrapper, 'training-active-sets')).toBe('0/6 Sätze')
      expect(text(wrapper, 'training-active-next')).toBe('Als Nächstes: Kurzhantel-Curls · Satz 1 von 3')
      expect(text(wrapper, 'training-active-meta')).toMatch(/^gestartet \d{1,2}:\d{2} Uhr$/)
      expect(wrapper.find('[data-test="training-active-bar"]').attributes()).toMatchObject({ 'aria-label': 'Sätze', 'aria-valuenow': '0', 'aria-valuemax': '6' })
      expect(wrapper.find('[data-test="training-active-bar"]').classes()).not.toContain('ui-progress-bar--muted')

      vi.advanceTimersByTime(1000)
      await flushPromises()
      expect(text(wrapper, 'training-active-duration')).toBe('42:16')

      // Without starting a second workout the start and quick start stay hidden; the history excludes the running workout
      expect(exists(wrapper, 'training-start')).toBe(false)
      expect(exists(wrapper, 'training-quick-start')).toBe(false)
      expect(rowIds(wrapper)).not.toContain(workout.id)
      expect(text(wrapper, 'ui-app-page-header-subtitle')).toBe('3 Trainings')

      await click(wrapper, 'training-active-action')
      expect(router.currentRoute.value.fullPath).toBe(`/training/workouts/${workout.id}`)
    })

    it('shows a paused workout with frozen duration and the pause hint', async () => {
      const workout = await startRunningWorkout()
      await pauseWorkout(workout)
      vi.setSystemTime(new Date(now.getTime() + 5 * 60 * 1000))
      const { wrapper } = await mountPage()

      expect(text(wrapper, 'training-active-status')).toBe('Pausiert')
      expect(text(wrapper, 'training-active-duration')).toBe('42:15')
      expect(text(wrapper, 'training-active-paused')).toMatch(/^Uhr angehalten seit \d{1,2}:\d{2} Uhr$/)
      expect(exists(wrapper, 'training-active-next')).toBe(false)
      expect(wrapper.find('[data-test="training-active-bar"]').classes()).toContain('ui-progress-bar--muted')
    })

    it('stops the ticking when the page closes', async () => {
      await startRunningWorkout()
      const { wrapper } = await mountPage()

      wrapper.unmount()

      expect(vi.getTimerCount()).toBe(0)
    })

    it('shows no next set once all sets are done', async () => {
      const workout = await startRunningWorkout()
      const stored = await getWorkout(workout.id)
      for (const set of stored.sets) {
        await patchWorkoutSet(set, { completedAt: now.toISOString() })
      }
      const { wrapper } = await mountPage()

      expect(text(wrapper, 'training-active-sets')).toBe('6/6 Sätze')
      expect(wrapper.find('[data-test="training-active-bar-fill"]').attributes('style')).toBe('width: 100%;')
      expect(exists(wrapper, 'training-active-next')).toBe(false)
    })
  })

  describe('Without running workout', () => {
    it('offers the start and quick starts of the recently used stored plans', async () => {
      const { wrapper } = await mountPage()

      expect(exists(wrapper, 'training-active')).toBe(false)
      expect(text(wrapper, 'training-quick-start-caption')).toBe('Schnellstart')
      expect(wrapper.findAll('[data-test^="training-quick-"][data-test$="-label"]').map(label => label.text()))
        .toEqual([systemPlan.name, ownPlan.name])
      expect(text(wrapper, `training-quick-${systemPlan.id}-description`)).toBe('Zuletzt am 9. Dez.')
      expect(text(wrapper, `training-quick-${ownPlan.id}-description`)).toBe('Zuletzt: Tag A am 8. Dez.')
    })

    it('opens the start sheet without a plan', async () => {
      const { wrapper } = await mountPage()

      await click(wrapper, 'training-start')

      expect(query('[data-test="start-workout-sheet-title"]').textContent.trim()).toBe('Training starten')
      expect(query('[data-test="start-workout-plans"] [aria-current="true"]')).toBe(null)
    })

    it('opens the start sheet with the plan of a quick start', async () => {
      const { wrapper } = await mountPage()

      await click(wrapper, `training-quick-${ownPlan.id}-start`)

      expect(query(`[data-test="start-workout-plan-${ownPlan.id}"]`).getAttribute('aria-current')).toBe('true')
      expect(query('[data-test="start-workout-day-B"]').getAttribute('aria-pressed')).toBe('true')
    })
  })

  describe('Empty', () => {
    it('shows the empty state with the start when there is no workout', async () => {
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([])))
      await syncNow()
      const { wrapper } = await mountPage()

      expect(text(wrapper, 'training-empty')).toContain('Noch keine Trainings')
      expect(exists(wrapper, 'training-history')).toBe(false)
      expect(exists(wrapper, 'training-start')).toBe(false)
      expect(text(wrapper, 'ui-app-page-header-subtitle')).toBe('0 Trainings')

      await click(wrapper, 'training-empty-start')
      expect(query('[data-test="start-workout-sheet"]')).not.toBe(null)
    })
  })

  describe('History', () => {
    it('groups the workouts by this week, last week and month with status, badges and summary', async () => {
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([...workoutSnapshot, novemberWorkout])))
      await syncNow()
      const { wrapper } = await mountPage()

      expect(captions(wrapper)).toEqual(['Diese Woche', 'Letzte Woche', 'November · 1 Training'])
      expect(rowIds(wrapper)).toEqual([abandonedPush.id, completedUpperA.id, completedWithoutPlan.id, novemberWorkout.id])

      const pushRow = `training-row-${abandonedPush.id}`
      expect(text(wrapper, `${pushRow}-description`)).toBe('Gestern · 20 min · 1/2 Sätze')
      expect(text(wrapper, `${pushRow}-abandoned`)).toBe('Abgebrochen')
      expect(exists(wrapper, `${pushRow}-day`)).toBe(false)
      expect(wrapper.find(`[data-test="${pushRow}-icon"]`).classes()).toContain('ui-list-row__icon--negative')

      const upperRow = `training-row-${completedUpperA.id}`
      expect(text(wrapper, `${upperRow}-description`)).toBe('Di., 8. Dez. · 1:02 h · 3/4 Sätze')
      expect(text(wrapper, `${upperRow}-day`)).toBe('Tag A')
      expect(exists(wrapper, `${upperRow}-abandoned`)).toBe(false)
      expect(wrapper.find(`[data-test="${upperRow}-icon"]`).classes()).toContain('ui-list-row__icon--positive')
      expect(text(wrapper, `training-row-${completedWithoutPlan.id}-description`)).toBe('Di., 1. Dez. · 30 min · 2/2 Sätze')
    })

    it('filters completed and abandoned workouts', async () => {
      const { wrapper } = await mountPage()
      expect(text(wrapper, 'training-filter-all')).toBe('Alle')

      await click(wrapper, 'training-filter-completed')
      expect(rowIds(wrapper)).toEqual([completedUpperA.id, completedWithoutPlan.id])
      expect(wrapper.find('[data-test="training-filter-completed"]').attributes('aria-pressed')).toBe('true')

      await click(wrapper, 'training-filter-abandoned')
      expect(rowIds(wrapper)).toEqual([abandonedPush.id])
      expect(captions(wrapper)).toEqual(['Diese Woche'])

      await click(wrapper, 'training-filter-all')
      expect(rowIds(wrapper)).toEqual([abandonedPush.id, completedUpperA.id, completedWithoutPlan.id])
    })

    it('shows a hint when no workout matches the filter', async () => {
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([completedUpperA])))
      await syncNow()
      const { wrapper } = await mountPage()

      await click(wrapper, 'training-filter-abandoned')

      expect(rowIds(wrapper)).toEqual([])
      expect(text(wrapper, 'training-no-results')).toContain('Keine Trainings')
    })

    it('opens a workout of the history', async () => {
      const { wrapper, router } = await mountPage()

      await click(wrapper, `training-row-${completedUpperA.id}`)

      expect(router.currentRoute.value.fullPath).toBe(`/training/workouts/${completedUpperA.id}`)
    })

    it('marks a workout with a failed entry and shows the unsent notice', async () => {
      const workout = await getWorkout(completedUpperA.id)
      server.use(http.patch(apiUrl('/workouts/:id/sets/:setId'),
        () => HttpResponse.json(apiErrors.workoutSetValidationFailed, { status: 422 })))
      await patchWorkoutSet(workout.sets[3], { weight: 90 })
      await syncNow()
      await refreshFailedCount()
      const { wrapper } = await mountPage()

      expect(text(wrapper, `training-row-${completedUpperA.id}-unsent`)).toBe('Nicht übertragen')
      expect(exists(wrapper, `training-row-${abandonedPush.id}-unsent`)).toBe(false)
      expect(exists(wrapper, 'unsent-notice')).toBe(true)
    })
  })
})
