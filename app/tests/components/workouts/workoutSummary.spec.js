import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import workoutSnapshot from '../../fixtures/workoutSnapshot.json'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getWorkout } from '../../../src/workouts/workoutStore.js'
import WorkoutSummary from '../../../src/components/workouts/workoutSummary.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [abandonedPush, completedUpperA, completedWithoutPlan] = workoutSnapshot
const [benchPress, curls] = exerciseSnapshot
const [, recordSet] = completedUpperA.sets

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload }))

// The page holds the workout in a ref, so it is reactive like here
const mountSummary = async (workout, props = {}) => {
  const { wrapper } = mountWithQuasar(WorkoutSummary, { props: { workout, ...props }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

const loadWorkout = async id => reactive(await getWorkout(id))

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('WorkoutSummary', () => {
  describe('Completed workout with a record', () => {
    it('shows the completed sets per muscle group on top', async () => {
      const wrapper = await mountSummary(await loadWorkout(completedUpperA.id))

      expect(wrapper.element.parentElement.querySelector('[data-test]').dataset.test).toBe('summary-muscles')
      expect(text('[data-test="summary-muscles-title"]')).toBe('3 Sätze')
      expect(text('[data-test="summary-muscles-map-legend-CHEST"]')).toMatch(/^Brust\s*3/)
      expect(query('[data-test="summary-abandoned"]')).toBe(null)
    })

    it('shows the record card with the gain over all earlier workouts', async () => {
      await mountSummary(await loadWorkout(completedUpperA.id))

      expect(query('[data-test="summary-records"]')).not.toBe(null)
      expect(text('[data-test="summary-records-title"]')).toBe('Eine neue Bestleistung')
      expect(text(`[data-test="summary-record-${recordSet.id}-label"]`)).toBe(benchPress.name)
      expect(text(`[data-test="summary-record-${recordSet.id}-description"]`)).toBe('82,5 kg · bisher 77,5 kg')
      expect(text(`[data-test="summary-record-${recordSet.id}-delta"]`)).toBe('+5 kg')
    })

    it('shows duration without pauses, sets, volume, exercises and records as tiles', async () => {
      await mountSummary(await loadWorkout(completedUpperA.id))

      expect(text('[data-test="summary-duration-value"]')).toBe('1:02:00')
      expect(text('[data-test="summary-duration-description"]')).toBe('ohne Pausen')
      expect(text('[data-test="summary-sets-value"]')).toBe('3/4')
      expect(text('[data-test="summary-volume-value"]')).toBe('1.548kg')
      expect(text('[data-test="summary-exercises-value"]')).toBe('1')
      expect(text('[data-test="summary-record-count-value"]')).toBe('1')
      expect(query('[data-test="summary-record-count"]').classList).toContain('stat-tile--accent')
    })

    it('names a record by reps at the same weight', async () => {
      const workout = await loadWorkout(completedUpperA.id)
      // Best set 77.5 kg × 10 against the earlier 77.5 kg × 9
      workout.sets[0].weight = 70
      workout.sets[1].weight = 77.5
      workout.sets[1].reps = 10
      workout.sets[2].weight = 70
      await mountSummary(workout)

      expect(text(`[data-test="summary-record-${recordSet.id}-description"]`)).toBe('10 Wdh. bei 77,5 kg · bisher 9 Wdh.')
      expect(text(`[data-test="summary-record-${recordSet.id}-delta"]`)).toBe('+1 Wdh.')
    })
  })

  describe('Completed workout with an exercise in both modes', () => {
    it('lists one record per mode, the unilateral one by its weaker side', async () => {
      // Earlier unilateral set of the bench press: weaker side 14 kg × 8
      const earlierSet = {
        ...completedWithoutPlan.sets[1], id: '4a9f2e1d-0c3b-4d5a-8e7f-8b9c0d1e2f3a', setNumber: 2, unilateral: true,
        weight: 18, reps: 8, rightWeight: 14, rightReps: 8,
        leftCompletedAt: completedWithoutPlan.sets[1].completedAt, rightCompletedAt: completedWithoutPlan.sets[1].completedAt
      }
      const earlier = { ...completedWithoutPlan, sets: [...completedWithoutPlan.sets, earlierSet] }
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([abandonedPush, completedUpperA, earlier])))
      await syncNow()
      const workout = await loadWorkout(completedUpperA.id)
      const unilateralSet = workout.sets[2]
      unilateralSet.unilateral = true
      unilateralSet.weight = 18
      unilateralSet.reps = 8
      unilateralSet.rightWeight = 16
      unilateralSet.rightReps = 6

      await mountSummary(workout)

      expect(text('[data-test="summary-records-title"]')).toBe('2 neue Bestleistungen')
      expect(text(`[data-test="summary-record-${recordSet.id}-description"]`)).toBe('82,5 kg · bisher 77,5 kg')
      expect(text(`[data-test="summary-record-${unilateralSet.id}-label"]`)).toBe(benchPress.name)
      expect(text(`[data-test="summary-record-${unilateralSet.id}-description"]`)).toBe('16 kg · bisher 14 kg · schwächere Seite')
      expect(text(`[data-test="summary-record-${unilateralSet.id}-delta"]`)).toBe('+2 kg')

      query(`[data-test="summary-exercise-${benchPress.id}"]`).click()
      await flushPromises()
      expect(text(`[data-test="summary-exercise-${benchPress.id}-set-${recordSet.id}-end"]`)).toBe('Bestleistung')
      expect(text(`[data-test="summary-exercise-${benchPress.id}-set-${unilateralSet.id}-end"]`)).toBe('Bestleistung')
    })
  })

  describe('Completed workout without a record', () => {
    it('leaves out the record card and shows one card per exercise', async () => {
      await mountSummary(await loadWorkout(completedWithoutPlan.id))

      expect(query('[data-test="summary-records"]')).toBe(null)
      expect(text('[data-test="summary-record-count-value"]')).toBe('0')
      expect(query('[data-test="summary-record-count"]').classList).not.toContain('stat-tile--accent')
      expect(text('[data-test="summary-sets-value"]')).toBe('2/2')
      expect(text('[data-test="summary-volume-value"]')).toBe('823kg')
      expect(text('[data-test="summary-duration-value"]')).toBe('30:00')
      expect(text('[data-test="summary-exercise-list-caption"]')).toBe('Übungen · 2')
      expect(text(`[data-test="summary-exercise-${curls.id}-label"]`)).toBe(curls.name)
    })
  })

  describe('Abandoned workout', () => {
    it('shows the hint and no records', async () => {
      await mountSummary(await loadWorkout(abandonedPush.id))

      expect(text('[data-test="summary-abandoned"]')).toBe('Erledigte Sätze bleiben gespeichert, offene zählen nicht.')
      // 90 kg beats every earlier bench press, but an abandoned workout sets no record
      expect(query('[data-test="summary-records"]')).toBe(null)
      expect(text('[data-test="summary-sets-value"]')).toBe('1/2')
      expect(text('[data-test="summary-volume-value"]')).toBe('1.080kg')
    })
  })

  describe('Done', () => {
    it('offers "Fertig" right after finishing and reports the tap', async () => {
      const wrapper = await mountSummary(await loadWorkout(completedUpperA.id), { justFinished: true })

      expect(text('[data-test="summary-done"]')).toBe('Fertig')
      query('[data-test="summary-done"]').click()
      await flushPromises()

      expect(wrapper.emitted('done')).toHaveLength(1)
    })

    it('has no "Fertig" when opened from the history', async () => {
      await mountSummary(await loadWorkout(completedUpperA.id))

      expect(query('[data-test="summary-done"]')).toBe(null)
    })
  })

  describe('Delete', () => {
    it('deletes the workout after the confirmation and reports it', async () => {
      const wrapper = await mountSummary(await loadWorkout(completedUpperA.id), { confirmDelete: true })

      expect(text('[data-test="ui-confirm-dialog-title"]')).toBe('Workout löschen?')
      expect(text('[data-test="ui-confirm-dialog-message"]')).toBe('Das Workout wird endgültig gelöscht.')
      query('[data-test="ui-confirm-dialog-confirm"]').click()
      await flushPromises()

      expect(await getWorkout(completedUpperA.id)).toBe(null)
      expect(await outboxEntries()).toEqual([{ kind: 'workoutDelete', entityId: completedUpperA.id, payload: { name: 'Oberkörper A/B' } }])
      expect(wrapper.emitted('deleted')).toHaveLength(1)
      expect(wrapper.emitted('update:confirmDelete')).toEqual([[false]])
    })

    it('keeps the workout when the deletion is cancelled', async () => {
      const wrapper = await mountSummary(await loadWorkout(completedUpperA.id), { confirmDelete: true })

      query('[data-test="ui-confirm-dialog-cancel"]').click()
      await flushPromises()

      expect(await getWorkout(completedUpperA.id)).not.toBe(null)
      expect(await outboxEntries()).toEqual([])
      expect(wrapper.emitted('deleted')).toBeUndefined()
      expect(wrapper.emitted('update:confirmDelete')).toEqual([[false]])
    })
  })
})
