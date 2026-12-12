import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import workoutSnapshot from '../../fixtures/workoutSnapshot.json'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import '../../../src/session/currentUser.js'
import { getExercise } from '../../../src/exercises/exerciseStore.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import WorkoutSummaryExercise from '../../../src/components/workouts/workoutSummaryExercise.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [, completedUpperA] = workoutSnapshot
const [benchPress] = exerciseSnapshot
const testId = 'summary-exercise'

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload }))

const mountExercise = async (props) => {
  mountWithQuasar(WorkoutSummaryExercise, { props: { sets: completedUpperA.sets, testId, ...props }, attachTo: document.body })
  await flushPromises()
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('WorkoutSummaryExercise', () => {
  describe('Feedback', () => {
    it('shows clean feedback as positive thumb and switches it to problematic on a tap', async () => {
      const exercise = reactive(await getExercise(benchPress.id))
      await mountExercise({ exercise })

      expect(query(`[data-test="${testId}-feedback"]`).classList).toContain('ui-icon-button--tone-positive')
      query(`[data-test="${testId}-feedback"]`).click()
      await flushPromises()

      expect(query(`[data-test="${testId}-feedback"]`).classList).toContain('ui-icon-button--tone-warning')
      expect(query(`[data-test="${testId}-feedback"]`).getAttribute('aria-label')).toBe('Feedback Problematisch, auf Sauber ändern')
      expect((await getExercise(benchPress.id)).executionFeedback).toBe('NEGATIVE')
      expect(await outboxEntries()).toEqual([{ kind: 'exerciseFeedbackPatch', entityId: benchPress.id, payload: { feedback: 'NEGATIVE' } }])
    })

    it('switches problematic feedback back to clean', async () => {
      const exercise = reactive({ ...(await getExercise(benchPress.id)), executionFeedback: 'NEGATIVE' })
      await mountExercise({ exercise })

      query(`[data-test="${testId}-feedback"]`).click()
      await flushPromises()

      expect(query(`[data-test="${testId}-feedback"]`).classList).toContain('ui-icon-button--tone-positive')
      expect(await outboxEntries()).toEqual([{ kind: 'exerciseFeedbackPatch', entityId: benchPress.id, payload: { feedback: 'POSITIVE' } }])
    })

    it('shows no symbol without feedback', async () => {
      await mountExercise({ exercise: { ...(await getExercise(benchPress.id)), executionFeedback: null } })

      expect(query(`[data-test="${testId}-feedback"]`)).toBe(null)
    })
  })

  describe('Sets and note', () => {
    it('numbers the sets, marks the record set and the open set and shows the newest note of the exercise', async () => {
      const [firstSet, secondSet, , openSet] = completedUpperA.sets
      const exercise = await getExercise(benchPress.id)
      exercise.notes.unshift({ ...exercise.notes[0], id: 'note-new', note: 'Griff enger' })
      await mountExercise({ exercise, recordSetId: secondSet.id })

      expect(text(`[data-test="${testId}-title"]`)).toBe(benchPress.name)
      expect(text(`[data-test="${testId}-progress"]`)).toBe('3/4')
      expect(text(`[data-test="${testId}-set-${firstSet.id}-number"]`)).toBe('1.')
      expect(text(`[data-test="${testId}-set-${secondSet.id}-main"]`)).toBe('82,5 kg × 6')
      expect(text(`[data-test="${testId}-set-${secondSet.id}-end"]`)).toBe('Bestleistung')
      expect(text(`[data-test="${testId}-set-${openSet.id}-end"]`)).toBe('nicht erledigt')
      expect(text(`[data-test="${testId}-note"]`)).toBe('Griff enger')
    })

    it('shows missing values as dash, an unknown exercise and no note', async () => {
      const [set] = completedUpperA.sets
      await mountExercise({ exercise: null, sets: [{ ...set, weight: null, reps: null, completedAt: null }] })

      expect(text(`[data-test="${testId}-title"]`)).toBe('Unbekannte Übung')
      expect(text(`[data-test="${testId}-set-${set.id}-main"]`)).toBe('– kg × –')
      expect(text(`[data-test="${testId}-progress"]`)).toBe('0/1')
      expect(query(`[data-test="${testId}-footer"]`)).toBe(null)
    })
  })
})
