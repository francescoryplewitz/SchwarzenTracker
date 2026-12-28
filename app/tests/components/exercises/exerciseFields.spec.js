import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import ExerciseFields from '../../../src/components/exercises/exerciseFields.vue'
import { createAppRouter } from '../../../src/router.js'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getExercise } from '../../../src/exercises/exerciseStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import '../../setup/signedIn.js'

const [systemExercise, ownExercise] = exerciseSnapshot

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const type = async (selector, value) => {
  const input = query(selector)
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  await flushPromises()
}

const mountFields = async (id) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(`/exercises/${id}`)
  await router.isReady()
  const exercise = reactive(await getExercise(id))
  mountWithQuasar(ExerciseFields, { router, props: { exercise }, attachTo: document.body })
  await flushPromises()
  return exercise
}

const patches = async () => (await listEntries()).filter(entry => entry.kind === 'exercisePatch').map(entry => entry.payload)

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('ExerciseFields', () => {
  describe('System exercise', () => {
    it('shows category, equipment, laterality and rest as read-only values', async () => {
      await mountFields(systemExercise.id)

      expect(text('[data-test="exercise-fields-caption"]')).toBe('Details')
      expect(text('[data-test="exercise-field-category-description"]')).toBe('Grundübung')
      expect(text('[data-test="exercise-field-equipment-description"]')).toBe('Langhantel')
      expect(text('[data-test="exercise-field-rest-description"]')).toBe('3:00 min')
      expect(text('[data-test="exercise-field-laterality-label"]')).toBe('Seiten')
      expect(text('[data-test="exercise-field-laterality-description"]')).toBe('Nur beidseitig')
      expect(query('[data-test="exercise-field-category-chevron"]')).toBe(null)
      expect(query('[data-test="exercise-field-laterality-chevron"]')).toBe(null)
      expect(query('[data-test="exercise-field-name"]')).toBe(null)
    })

    it('shows the summary and the exact muscles of the catalog', async () => {
      await mountFields(systemExercise.id)

      expect(text('[data-test="exercise-field-summary-description"]')).toBe(systemExercise.summary)
      expect(text('[data-test="exercise-field-primary-muscles-description"]')).toBe('Brust')
      expect(text('[data-test="exercise-field-secondary-muscles-description"]')).toBe('Vordere Schulter, Trizeps')
    })

    it('hides the supporting muscles of an exercise without any', async () => {
      await mountFields(exerciseSnapshot[2].id)

      expect(text('[data-test="exercise-field-primary-muscles-description"]')).toBe('Quadrizeps')
      expect(query('[data-test="exercise-field-secondary-muscles"]')).toBe(null)
    })
  })

  describe('Own exercise', () => {
    it('shows the current values in the rows', async () => {
      await mountFields(ownExercise.id)

      expect(text('[data-test="exercise-fields-caption"]')).toBe('Allgemein')
      expect(text('[data-test="exercise-field-name-description"]')).toBe('Kurzhantel-Curls')
      expect(text('[data-test="exercise-field-category-description"]')).toBe('Isolation')
      expect(text('[data-test="exercise-field-muscles-description"]')).toBe('Bizeps, Unterarme')
      expect(text('[data-test="exercise-field-equipment-description"]')).toBe('Kurzhantel')
      expect(text('[data-test="exercise-field-rest-description"]')).toBe('1:30 min')
      expect(text('[data-test="exercise-field-video-description"]')).toBe('https://example.com/curls')
    })

    it('saves the name on Enter and closes the sheet', async () => {
      const exercise = await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-name"]')
      await type('[data-test="exercise-field-name-input"]', 'Hammer-Curls')

      expect(exercise.name).toBe('Hammer-Curls')
      expect((await getExercise(ownExercise.id)).name).toBe('Hammer-Curls')
      expect(await patches()).toEqual([{ name: 'Hammer-Curls' }])
      expect(text('[data-test="exercise-field-name-description"]')).toBe('Hammer-Curls')
    })

    it('keeps an empty name unsaved with a message', async () => {
      await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-name"]')
      await type('[data-test="exercise-field-name-input"]', '')

      expect(text('[data-test="exercise-field-name-input-error"]')).toBe('Bitte gib einen Namen ein.')
      expect(await patches()).toEqual([])
    })

    it('keeps the name sheet open with an empty name until the name is valid', async () => {
      await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-name"]')
      await type('[data-test="exercise-field-name-input"]', '')
      await click('[data-test="exercise-field-name-sheet-close"]')

      expect(query('[data-test="exercise-field-name-input"]')).not.toBe(null)
      expect(text('[data-test="exercise-field-name-input-error"]')).toBe('Bitte gib einen Namen ein.')

      await type('[data-test="exercise-field-name-input"]', 'Hammer-Curls')
      await click('[data-test="exercise-field-name-sheet-close"]')

      expect(await patches()).toEqual([{ name: 'Hammer-Curls' }])
      expect(text('[data-test="exercise-field-name-description"]')).toBe('Hammer-Curls')
    })

    it('keeps a video address without http or https unsaved with a message', async () => {
      await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-video"]')
      await type('[data-test="exercise-field-video-input"]', 'youtube.com/watch?v=x')

      expect(text('[data-test="exercise-field-video-input-error"]')).toBe('Bitte gib eine Adresse mit http:// oder https:// ein.')
      expect(await patches()).toEqual([])
    })

    it('saves category and equipment at once, "Keine" as no equipment', async () => {
      const exercise = await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-category"]')
      await click('[data-test="exercise-field-category-option-COMPOUND"]')
      await click('[data-test="exercise-field-equipment"]')
      await click('[data-test="exercise-field-equipment-option-null"]')

      expect(exercise.equipment).toBe(null)
      expect(text('[data-test="exercise-field-equipment-description"]')).toBe('Keine')
      expect(await patches()).toEqual([{ category: 'COMPOUND', equipment: null }])
    })

    it('saves the laterality at once and offers no empty choice', async () => {
      const exercise = await mountFields(ownExercise.id)
      expect(text('[data-test="exercise-field-laterality-description"]')).toBe('Beidseitig oder einseitig')

      await click('[data-test="exercise-field-laterality"]')
      expect(document.querySelectorAll('[role="option"]')).toHaveLength(3)
      await click('[data-test="exercise-field-laterality-option-UNILATERAL"]')

      expect(exercise.laterality).toBe('UNILATERAL')
      expect(text('[data-test="exercise-field-laterality-description"]')).toBe('Nur einseitig')
      expect(await patches()).toEqual([{ laterality: 'UNILATERAL' }])
    })

    it('saves the muscle groups once when their sheet closes', async () => {
      await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-muscles"]')
      await click('[data-test="exercise-field-muscles-option-FOREARMS"]')
      await click('[data-test="exercise-field-muscles-option-SHOULDERS"]')
      expect(await patches()).toEqual([])
      await click('[data-test="exercise-field-muscles-sheet-close"]')

      expect(await patches()).toEqual([{ muscleGroups: ['BICEPS', 'SHOULDERS'] }])
      expect(text('[data-test="exercise-field-muscles-description"]')).toBe('Schultern, Bizeps')
    })

    it('saves the rest from the picker on "Fertig"', async () => {
      await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-rest"]')
      await click('[data-test="exercise-rest-picker-display"]')
      const input = query('[data-test="exercise-rest-picker-input"]')
      input.value = '150'
      input.dispatchEvent(new Event('input'))
      input.dispatchEvent(new Event('blur'))
      await flushPromises()
      expect(await patches()).toEqual([])
      await click('[data-test="exercise-rest-picker-done"]')

      expect(await patches()).toEqual([{ recommendedRestSeconds: 150 }])
      expect(text('[data-test="exercise-field-rest-description"]')).toBe('2:30 min')
    })

    it('saves the video address and sends all changes as one patch', async () => {
      const requests = []
      server.use(http.patch(apiUrl('/exercises/:id'), async ({ request }) => {
        requests.push(await request.json())
        return HttpResponse.json({ ...ownExercise, videoUrl: 'https://example.com/hammer', name: 'Hammer-Curls' })
      }))
      await mountFields(ownExercise.id)

      await click('[data-test="exercise-field-name"]')
      await type('[data-test="exercise-field-name-input"]', 'Hammer-Curls')
      await click('[data-test="exercise-field-video"]')
      await type('[data-test="exercise-field-video-input"]', 'https://example.com/hammer')
      await syncNow()

      expect(requests).toEqual([{ name: 'Hammer-Curls', videoUrl: 'https://example.com/hammer' }])
    })
  })
})
