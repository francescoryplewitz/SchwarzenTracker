import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import workoutSnapshot from '../../fixtures/workoutSnapshot.json'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import '../../../src/session/currentUser.js'
import { getExercise } from '../../../src/exercises/exerciseStore.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import WorkoutSummaryExercises from '../../../src/components/workouts/workoutSummaryExercises.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [, completedUpperA] = workoutSnapshot
const [benchPress] = exerciseSnapshot
const card = `summary-exercise-${benchPress.id}`
const [firstSet, recordSet, , openSet] = completedUpperA.sets

const query = selector => document.querySelector(`[data-test="${selector}"]`)
const text = selector => query(selector).textContent.trim()
const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload }))

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const mountExercises = async ({ exercise, sets = completedUpperA.sets, recordSetIds = {} }) => {
  mountWithQuasar(WorkoutSummaryExercises, {
    props: { groups: reactive([{ exerciseId: benchPress.id, exercise, sets }]), recordSetIds },
    attachTo: document.body
  })
  await flushPromises()
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('WorkoutSummaryExercises', () => {
  it('shows a closed card with one dot per set, the best set, the record, feedback and note', async () => {
    await mountExercises({ exercise: await getExercise(benchPress.id), recordSetIds: { [benchPress.id]: recordSet.id } })

    expect(text(`${card}-label`)).toBe(benchPress.name)
    expect(text(`${card}-number`)).toBe('1')
    expect(query(`${card}-dots`).getAttribute('aria-label')).toBe('3/4 Sätze')
    expect(text(`${card}-top`)).toBe('82,5 kg × 6')
    expect(text(`${card}-record`)).toBe('Bestleistung')
    expect(query(`${card}-feedback-icon`)).not.toBe(null)
    expect(query(`${card}-note-icon`)).not.toBe(null)
    expect(query(`${card}-set-${firstSet.id}`)).toBe(null)
    expect(query(`summary-exercise-list-handle-${benchPress.id}`)).toBe(null)
  })

  it('opens the sets with the record, the open set and the newest note and closes them again', async () => {
    const exercise = await getExercise(benchPress.id)
    exercise.notes.unshift({ ...exercise.notes[0], id: 'note-new', note: 'Griff enger' })
    await mountExercises({ exercise, recordSetIds: { [benchPress.id]: recordSet.id } })

    await click(card)

    expect(text(`${card}-set-${firstSet.id}-main`)).toBe('80 kg × 8')
    expect(query(`${card}-set-${firstSet.id}-end`)).toBe(null)
    expect(text(`${card}-set-${recordSet.id}-end`)).toBe('Bestleistung')
    expect(text(`${card}-set-${openSet.id}-number`)).toBe('4.')
    expect(text(`${card}-set-${openSet.id}-end`)).toBe('nicht erledigt')
    expect(text(`${card}-note`)).toBe('Griff enger')

    await click(card)
    expect(query(`${card}-set-${firstSet.id}`)).toBe(null)
  })

  it('switches the feedback in the open card', async () => {
    await mountExercises({ exercise: await getExercise(benchPress.id) })
    await click(card)

    expect(query(`${card}-feedback`).getAttribute('aria-label')).toBe('Feedback Sauber, auf Problematisch ändern')
    await click(`${card}-feedback`)

    expect(query(`${card}-feedback`).classList).toContain('ui-icon-button--tone-warning')
    expect(await outboxEntries()).toEqual([{ kind: 'exerciseFeedbackPatch', entityId: benchPress.id, payload: { feedback: 'NEGATIVE' } }])

    await click(`${card}-feedback`)
    expect(query(`${card}-feedback`).classList).toContain('ui-icon-button--tone-positive')
    expect((await getExercise(benchPress.id)).executionFeedback).toBe('POSITIVE')
  })

  it('shows an exercise that is not stored without feedback, note and best set', async () => {
    await mountExercises({ exercise: null, sets: [{ ...firstSet, weight: null, reps: null, completedAt: null }] })
    await click(card)

    expect(text(`${card}-label`)).toBe('Unbekannte Übung')
    expect(query(`${card}-top`)).toBe(null)
    expect(query(`${card}-feedback`)).toBe(null)
    expect(query(`${card}-note`)).toBe(null)
    expect(text(`${card}-set-${firstSet.id}-main`)).toBe('– kg × –')
  })
})
