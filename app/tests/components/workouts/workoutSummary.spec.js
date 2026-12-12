import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import workoutSnapshot from '../../fixtures/workoutSnapshot.json'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getWorkout } from '../../../src/workouts/workoutStore.js'
import WorkoutSummary from '../../../src/components/workouts/workoutSummary.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [abandonedPush, completedUpperA, completedWithoutPlan] = workoutSnapshot
const [benchPress, curls, legExtension] = exerciseSnapshot

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload }))

const startedText = workout => new Intl.DateTimeFormat('de', {
  weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
}).format(new Date(workout.startedAt))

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
    it('shows status, plan, day and start time in the head', async () => {
      await mountSummary(await loadWorkout(completedUpperA.id))

      expect(text('[data-test="summary-head-title"]')).toBe('Oberkörper A/B')
      expect(text('[data-test="summary-status"]')).toBe('Abgeschlossen')
      expect(text('[data-test="summary-day"]')).toBe('Tag A')
      expect(text('[data-test="summary-date"]')).toBe(startedText(completedUpperA))
      expect(query('[data-test="summary-abandoned"]')).toBe(null)
    })

    it('shows the record card with the gain over all earlier workouts', async () => {
      await mountSummary(await loadWorkout(completedUpperA.id))

      expect(query('[data-test="summary-records"]').classList).toContain('ui-card--highlight')
      expect(text('[data-test="summary-records-title"]')).toBe('Eine neue Bestleistung')
      expect(text(`[data-test="summary-record-${benchPress.id}-label"]`)).toBe(benchPress.name)
      expect(text(`[data-test="summary-record-${benchPress.id}-description"]`)).toBe('82,5 kg · bisher 77,5 kg')
      expect(text(`[data-test="summary-record-${benchPress.id}-delta"]`)).toBe('+5 kg')
    })

    it('shows duration without pauses, sets, volume, exercises and records as tiles', async () => {
      await mountSummary(await loadWorkout(completedUpperA.id))

      expect(text('[data-test="summary-duration-value"]')).toBe('1:02:00')
      expect(text('[data-test="summary-duration-description"]')).toBe('ohne Pausen')
      expect(text('[data-test="summary-sets-value"]')).toBe('3/4')
      expect(text('[data-test="summary-volume-value"]')).toBe('1.548kg')
      expect(text('[data-test="summary-exercises-value"]')).toBe('1')
      expect(text('[data-test="summary-record-count-value"]')).toBe('1')
      expect(query('[data-test="summary-record-count"]').classList).toContain('ui-stat-tile--accent')
    })

    it('shows the sets of the exercise with the record set, the open set, feedback and the newest note', async () => {
      const [firstSet, recordSet, , openSet] = completedUpperA.sets
      await mountSummary(await loadWorkout(completedUpperA.id))
      const card = `summary-exercise-${benchPress.id}`

      expect(text('[data-test="summary-exercises-caption"]')).toBe('Übungen · 1')
      expect(text(`[data-test="${card}-title"]`)).toBe(benchPress.name)
      expect(text(`[data-test="${card}-progress"]`)).toBe('3/4')
      expect(text(`[data-test="${card}-set-${firstSet.id}-main"]`)).toBe('80 kg × 8')
      expect(query(`[data-test="${card}-set-${firstSet.id}-end"]`)).toBe(null)
      expect(text(`[data-test="${card}-set-${recordSet.id}-end"]`)).toBe('Bestleistung')
      expect(query(`[data-test="${card}-set-${recordSet.id}"]`).classList).toContain('ui-set-row--record')
      expect(text(`[data-test="${card}-set-${openSet.id}-number"]`)).toBe('4.')
      expect(text(`[data-test="${card}-set-${openSet.id}-end"]`)).toBe('nicht erledigt')
      expect(query(`[data-test="${card}-set-${openSet.id}"]`).classList).toContain('ui-set-row--missed')
      expect(query(`[data-test="${card}-feedback"]`).getAttribute('aria-label')).toBe('Feedback Sauber, auf Problematisch ändern')
      expect(text(`[data-test="${card}-note"]`)).toBe(benchPress.notes[0].note)
    })

    it('names a record by reps at the same weight', async () => {
      const workout = await loadWorkout(completedUpperA.id)
      // Best set 77.5 kg × 10 against the earlier 77.5 kg × 9
      workout.sets[0].weight = 70
      workout.sets[1].weight = 77.5
      workout.sets[1].reps = 10
      workout.sets[2].weight = 70
      await mountSummary(workout)

      expect(text(`[data-test="summary-record-${benchPress.id}-description"]`)).toBe('10 Wdh. bei 77,5 kg · bisher 9 Wdh.')
      expect(text(`[data-test="summary-record-${benchPress.id}-delta"]`)).toBe('+1 Wdh.')
    })
  })

  describe('Completed workout without a record', () => {
    it('leaves out the record card and the day badge and shows one card per exercise', async () => {
      await mountSummary(await loadWorkout(completedWithoutPlan.id))

      expect(text('[data-test="summary-head-title"]')).toBe('Arme alt')
      expect(query('[data-test="summary-day"]')).toBe(null)
      expect(query('[data-test="summary-records"]')).toBe(null)
      expect(text('[data-test="summary-record-count-value"]')).toBe('0')
      expect(query('[data-test="summary-record-count"]').classList).not.toContain('ui-stat-tile--accent')
      expect(text('[data-test="summary-sets-value"]')).toBe('2/2')
      expect(text('[data-test="summary-volume-value"]')).toBe('823kg')
      expect(text('[data-test="summary-duration-value"]')).toBe('30:00')
      expect(text('[data-test="summary-exercises-caption"]')).toBe('Übungen · 2')
      expect(text(`[data-test="summary-exercise-${curls.id}-title"]`)).toBe(curls.name)
      expect(query(`[data-test="summary-exercise-${curls.id}-feedback"]`)).toBe(null)
      expect(query(`[data-test="summary-exercise-${curls.id}-note"]`)).toBe(null)
    })
  })

  describe('Abandoned workout', () => {
    it('shows the abandoned status with its hint and no records', async () => {
      const [doneSet, openSet] = abandonedPush.sets
      await mountSummary(await loadWorkout(abandonedPush.id))

      expect(text('[data-test="summary-status"]')).toBe('Abgebrochen')
      expect(text('[data-test="summary-abandoned"]')).toBe('Erledigte Sätze bleiben gespeichert, offene zählen nicht.')
      // 90 kg beats every earlier bench press, but an abandoned workout sets no record
      expect(query('[data-test="summary-records"]')).toBe(null)
      expect(text(`[data-test="summary-exercise-${benchPress.id}-set-${doneSet.id}-main"]`)).toBe('90 kg × 12')
      expect(text(`[data-test="summary-exercise-${legExtension.id}-set-${openSet.id}-end"]`)).toBe('nicht erledigt')
      expect(text('[data-test="summary-sets-value"]')).toBe('1/2')
      expect(text('[data-test="summary-volume-value"]')).toBe('1.080kg')
    })
  })

  it('names a set without a stored exercise "Unbekannte Übung"', async () => {
    const workout = await loadWorkout(abandonedPush.id)
    workout.sets[1].exercise = null
    await mountSummary(workout)

    expect(text(`[data-test="summary-exercise-${legExtension.id}-title"]`)).toBe('Unbekannte Übung')
    expect(query(`[data-test="summary-exercise-${legExtension.id}-feedback"]`)).toBe(null)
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
