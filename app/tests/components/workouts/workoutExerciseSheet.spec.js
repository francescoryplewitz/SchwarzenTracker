import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import workoutSnapshot from '../../fixtures/workoutSnapshot.json'
import WorkoutExerciseSheet from '../../../src/components/workouts/workoutExerciseSheet.vue'
import '../../../src/session/currentUser.js'
import { getExercise } from '../../../src/exercises/exerciseStore.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { clearRest, startRest } from '../../../src/workouts/restTimer.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [benchPress, curls, legExtension] = exerciseSnapshot
const [, lastUpperA] = workoutSnapshot
const workoutId = 'running-workout'
const now = new Date('2026-12-11T09:00:00.000Z')

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const stepTexts = () => Array.from(document.querySelectorAll('[data-test^="exercise-execution-step-"][data-test$="-description"]')).map(step => step.textContent.trim())

const mountSheet = async (exercise) => {
  const { wrapper } = mountWithQuasar(WorkoutExerciseSheet, {
    props: { modelValue: true, exercise: reactive(await getExercise(exercise.id)), workoutId },
    attachTo: document.body
  })
  await flushPromises()
  return wrapper
}

const rest = fields => startRest({ workoutId, kind: 'set', setId: 'set', next: { setNumber: 2, exerciseName: 'Übung' }, seconds: 90, title: 'Titel', body: 'Text', ...fields })

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(now)
  await syncNow()
})

afterEach(async () => {
  await clearRest()
  await stopSync()
  vi.useRealTimers()
})

describe('WorkoutExerciseSheet', () => {
  it('shows name, category and equipment, the muscle map and the execution steps without editing', async () => {
    await mountSheet(benchPress)

    expect(text('[data-test="workout-details-title"]')).toBe(benchPress.name)
    expect(text('[data-test="workout-details-subtitle"]')).toBe('Grundübung · Langhantel')
    expect(text('[data-test="workout-details-muscles-title"]')).toBe('Muskelgruppen')
    expect(query('[data-test="workout-details-muscles"] [data-test="muscle-map"]')).not.toBe(null)
    expect(stepTexts()).toHaveLength(4)
    expect(stepTexts()[0]).toBe('Lege die Hantel auf Schulterhöhe ab')
    expect(query('[data-test="exercise-execution-edit"]')).toBe(null)
    expect(query('[data-test="workout-details-video"]')).toBe(null)
    expect(query('[data-test="workout-details-rest"]')).toBe(null)
  })

  it('shows the sets of the last completed workout with their date', async () => {
    await mountSheet(benchPress)

    // The open fourth set of that workout does not count, the abandoned workout after it neither
    expect(lastUpperA.sets.filter(set => set.completedAt != null)).toHaveLength(3)
    expect(text('[data-test="workout-details-last-label"]')).toBe('Letztes Mal')
    expect(text('[data-test="workout-details-last-description"]')).toBe('80 kg × 8 / 82,5 kg × 6, 5 · vor 3 Tagen')
  })

  it.each([
    ['with the same weight', [{ rightWeight: 16, rightReps: 6 }, { reps: 9, rightWeight: 16, rightReps: 7 }],
      'L 16 kg × 8, 9 · R 16 kg × 6, 7 · vor 3 Tagen'],
    ['with different weights', [{ rightWeight: 14, rightReps: 8 }, { weight: 17.5, rightWeight: 14, rightReps: 7 }],
      'L 16 kg × 8 / 17,5 kg × 8 · R 14 kg × 8, 7 · vor 3 Tagen'],
    ['after a bilateral set', [{ unilateral: false, weight: 80 }, { rightWeight: 16, rightReps: 6 }],
      '80 kg × 8 · L 16 kg × 8 · R 16 kg × 6 · vor 3 Tagen']
  ])('shows unilateral sets of the last workout per side %s', async (_, values, expected) => {
    const sets = values.map((fields, index) => ({ ...lastUpperA.sets[index], unilateral: true, weight: 16, reps: 8, ...fields }))
    server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([{ ...lastUpperA, sets }])))
    await syncNow()

    await mountSheet(benchPress)

    expect(text('[data-test="workout-details-last-description"]')).toBe(expected)
  })

  it('hides "Letztes Mal" for an exercise without history', async () => {
    await mountSheet(legExtension)

    expect(query('[data-test="workout-details-last"]')).toBe(null)
    expect(text('[data-test="workout-details-title"]')).toBe(legExtension.name)
  })

  it('shows the newest note and asks for the notes sheet', async () => {
    const wrapper = await mountSheet(benchPress)

    expect(text('[data-test="workout-details-latest-note-label"]')).toBe('vor 5 Tagen')
    expect(text('[data-test="workout-details-latest-note-description"]')).toBe(benchPress.notes[0].note)
    expect(text('[data-test="workout-details-notes-open-label"]')).toBe('Alle Notizen')

    query('[data-test="workout-details-notes-open"]').click()
    await flushPromises()

    expect(wrapper.emitted('notes')).toHaveLength(1)
  })

  it('offers to add a note and the video of an own exercise without notes and execution', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = await mountSheet(curls)

    expect(text('[data-test="workout-details-notes-empty-label"]')).toBe('Noch keine Notiz')
    expect(text('[data-test="workout-details-notes-open-label"]')).toBe('Notiz hinzufügen')
    expect(query('[data-test="exercise-execution"]')).toBe(null)

    query('[data-test="workout-details-video"]').click()
    await flushPromises()

    expect(open).toHaveBeenCalledWith(curls.videoUrl, '_blank')
    query('[data-test="workout-details-close"]').click()
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    open.mockRestore()
  })

  it('shows the running rest of the workout as a badge that counts down and disappears at its end', async () => {
    await mountSheet(benchPress)
    await rest()
    await flushPromises()

    expect(text('[data-test="workout-details-rest"]')).toBe('Pause 1:30')

    await vi.advanceTimersByTimeAsync(20000)
    expect(text('[data-test="workout-details-rest"]')).toBe('Pause 1:10')

    await vi.advanceTimersByTimeAsync(70000)
    expect(query('[data-test="workout-details-rest"]')).toBe(null)
  })

  it('names a warm-up rest and ignores the rest of another workout', async () => {
    await mountSheet(benchPress)
    await rest({ kind: 'warmup', setId: null, workoutExerciseId: 'warmup' })
    await flushPromises()

    expect(text('[data-test="workout-details-rest"]')).toBe('Aufwärmen 1:30')

    await rest({ workoutId: 'another-workout' })
    await flushPromises()

    expect(query('[data-test="workout-details-rest"]')).toBe(null)
  })
})
