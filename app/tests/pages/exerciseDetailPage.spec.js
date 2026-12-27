import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { RouterView, createMemoryHistory, createWebHashHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { icons } from '@schwarzentracker/ui-kit'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import planSnapshot from '../fixtures/planSnapshot.json'
import workoutSnapshot from '../fixtures/workoutSnapshot.json'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getExercise } from '../../src/exercises/exerciseStore.js'
import { addPlanExercise, getPlan } from '../../src/plans/planStore.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'
import '../setup/signedIn.js'

const [systemExercise, ownExercise] = exerciseSnapshot
const [systemPlan, , emptyPlan] = planSnapshot
const [abandonedPush, completedUpperA] = workoutSnapshot

// Rendered through the router view, so the router passes the id and replaces the page on leaving.
// Without a list before it the page is a deep link without app history.
const mountPage = async (id, { fromList = false } = {}) => {
  const router = createAppRouter(fromList ? createWebHashHistory() : createMemoryHistory())
  if (fromList) {
    router.push('/exercises')
    await router.isReady()
  }
  router.push(`/exercises/${id}`)
  await router.isReady()
  const { wrapper } = mountWithQuasar(RouterView, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

const title = wrapper => wrapper.find('[data-test="ui-app-page-header-title"]').text()
const subtitle = wrapper => wrapper.find('[data-test="ui-app-page-header-subtitle"]').text()
// The own plan and the last workout of the snapshots contain the own exercise; without them nothing uses it
const withoutOwnPlan = () => server.use(http.get(apiUrl('/plans/snapshot'), () => HttpResponse.json([systemPlan, emptyPlan])))
const withoutOwnExerciseWorkout = () => server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([abandonedPush, completedUpperA])))

async function syncWithoutUse () {
  withoutOwnPlan()
  withoutOwnExerciseWorkout()
  await syncNow()
}

const selectDelete = async wrapper => {
  await wrapper.find('[data-test="exercise-menu-trigger"]').trigger('click')
  await flushPromises()
  document.querySelector('[data-test="exercise-menu-item-delete"]').click()
  await flushPromises()
}

const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload }))

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
  vi.restoreAllMocks()
})

describe('ExerciseDetailPage', () => {
  describe('System exercise', () => {
    it('shows name, category and equipment, the muscle map and the copy action', async () => {
      const { wrapper } = await mountPage(systemExercise.id)

      expect(title(wrapper)).toBe('Schrägbankdrücken (Langhantel)')
      expect(subtitle(wrapper)).toBe('Grundübung · Langhantel')
      expect(wrapper.find('[data-test="exercise-kind"]').exists()).toBe(false)
      expect(wrapper.findAll('[data-test^="muscle-map-legend-"]').map(entry => entry.text())).toEqual(['Brust', 'Schultern', 'Trizeps'])
      expect(wrapper.find('[data-test="exercise-copy"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="exercise-menu-trigger"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="exercise-video"]').exists()).toBe(false)
    })

    it('opens the list with the back button of a deep link', async () => {
      const { wrapper, router } = await mountPage(systemExercise.id)

      await wrapper.find('[data-test="ui-app-page-header-start"] [data-test="exercise-back"]').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/exercises')
    })

    it('goes back in the app history with the back button', async () => {
      const { wrapper, router } = await mountPage(systemExercise.id, { fromList: true })
      const back = vi.spyOn(router, 'back')

      await wrapper.find('[data-test="exercise-back"]').trigger('click')

      expect(back).toHaveBeenCalled()
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))
    })

    it('copies the exercise and opens the copy', async () => {
      let body
      server.use(http.post(apiUrl('/exercises'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ ...systemExercise, ...body, isSystem: false, isFavorite: false }, { status: 201 })
      }))
      const { wrapper, router } = await mountPage(systemExercise.id)

      await wrapper.find('[data-test="exercise-copy"]').trigger('click')
      await flushPromises()

      const copyId = router.currentRoute.value.params.id
      expect(copyId).not.toBe(systemExercise.id)
      expect(title(wrapper)).toBe('Schrägbankdrücken (Langhantel)')
      expect(subtitle(wrapper)).toBe('Kopie von Schrägbankdrücken (Langhantel)')
      expect(wrapper.find('[data-test="exercise-kind"]').text()).toBe('Eigene Übung')
      expect(wrapper.find('[data-test="exercise-menu-trigger"]').exists()).toBe(true)

      await syncNow()

      expect(body).toMatchObject({ id: copyId, forkedFromId: systemExercise.id, name: systemExercise.name })
    })

    it('copies once on a double tap and goes back from the copy to the list', async () => {
      const { wrapper, router } = await mountPage(systemExercise.id, { fromList: true })

      await wrapper.find('[data-test="exercise-copy"]').trigger('click')
      await wrapper.find('[data-test="exercise-copy"]').trigger('click')
      await flushPromises()

      expect((await outboxEntries()).map(({ kind }) => kind)).toEqual(['exerciseCreate'])
      expect(router.currentRoute.value.params.id).not.toBe(systemExercise.id)

      await wrapper.find('[data-test="exercise-back"]').trigger('click')

      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))
    })
  })

  describe('Own exercise', () => {
    it('keeps the input of an open sheet when a sync ends', async () => {
      const { wrapper } = await mountPage(ownExercise.id)

      await wrapper.find('[data-test="exercise-field-name"]').trigger('click')
      await flushPromises()
      const input = document.querySelector('[data-test="exercise-field-name-input"]')
      input.value = 'Hammer-Curls'
      input.dispatchEvent(new Event('input'))
      await flushPromises()
      await syncNow()
      await flushPromises()

      expect(document.querySelector('[data-test="exercise-field-name-input"]').value).toBe('Hammer-Curls')
      expect(title(wrapper)).toBe('Hammer-Curls')
    })

    it('toggles the favorite in the header', async () => {
      const { wrapper } = await mountPage(ownExercise.id)

      await wrapper.find('[data-test="exercise-favorite"]').trigger('click')
      await flushPromises()

      expect(wrapper.find(`[data-test="exercise-favorite"] .${icons.action.favorite}`).exists()).toBe(true)
      expect(wrapper.find('[data-test="exercise-favorite"]').classes()).toContain('ui-icon-button--active')
      expect(await outboxEntries()).toEqual([{ kind: 'exerciseFavoritePatch', entityId: ownExercise.id, payload: { isFavorite: true } }])
    })

    it('opens the video in the system browser', async () => {
      const open = vi.spyOn(window, 'open').mockImplementation(() => null)
      const { wrapper } = await mountPage(ownExercise.id)

      await wrapper.find('[data-test="exercise-video"]').trigger('click')

      expect(open).toHaveBeenCalledWith('https://example.com/curls', '_blank')
    })

    it('deletes the exercise after the confirmation and returns to the list', async () => {
      await syncWithoutUse()
      const { wrapper, router } = await mountPage(ownExercise.id)

      await selectDelete(wrapper)
      expect(wrapper.find('[data-test="exercise-in-use"]').exists()).toBe(false)
      expect(document.querySelector('[data-test="ui-confirm-dialog-message"]').textContent).toContain('„Kurzhantel-Curls“ wird gelöscht.')
      document.querySelector('[data-test="ui-confirm-dialog-confirm"]').click()
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/exercises')
      expect(await getExercise(ownExercise.id)).toBe(null)
      expect(await outboxEntries()).toEqual([{ kind: 'exerciseDelete', entityId: ownExercise.id, payload: { name: 'Kurzhantel-Curls' } }])
    })

    it('keeps the exercise when the deletion is cancelled', async () => {
      await syncWithoutUse()
      const { wrapper, router } = await mountPage(ownExercise.id)

      await selectDelete(wrapper)
      document.querySelector('[data-test="ui-confirm-dialog-cancel"]').click()
      await flushPromises()

      expect(router.currentRoute.value.path).toBe(`/exercises/${ownExercise.id}`)
      expect(await outboxEntries()).toEqual([])
    })

    it('shows the hint instead of the confirmation when an own plan uses the exercise', async () => {
      withoutOwnExerciseWorkout()
      await syncNow()
      const { wrapper, router } = await mountPage(ownExercise.id)

      await selectDelete(wrapper)

      expect(wrapper.find('[data-test="exercise-in-use"]').text()).toBe('Die Übung wird in einem Plan oder in Deinem Trainingsverlauf verwendet.')
      expect(document.querySelector('[data-test="ui-confirm-dialog"]')).toBe(null)
      expect(router.currentRoute.value.path).toBe(`/exercises/${ownExercise.id}`)
      expect(await getExercise(ownExercise.id)).not.toBe(null)
      expect(await outboxEntries()).toEqual([])
    })
  })

  describe('Delete lock', () => {
    it('checks the plans on the tap, not on the opening', async () => {
      await syncWithoutUse()
      const { wrapper } = await mountPage(ownExercise.id)

      await addPlanExercise(await getPlan(emptyPlan.id), await getExercise(ownExercise.id))
      await selectDelete(wrapper)

      expect(wrapper.find('[data-test="exercise-in-use"]').exists()).toBe(true)
      expect(document.querySelector('[data-test="ui-confirm-dialog"]')).toBe(null)
    })

    it('names the workout history in the hint when only the history uses the exercise', async () => {
      withoutOwnPlan()
      await syncNow()
      const { wrapper } = await mountPage(ownExercise.id)

      await selectDelete(wrapper)

      expect(wrapper.find('[data-test="exercise-in-use"]').text()).toBe('Die Übung wird in einem Plan oder in Deinem Trainingsverlauf verwendet.')
      expect(document.querySelector('[data-test="ui-confirm-dialog"]')).toBe(null)
      expect(await outboxEntries()).toEqual([])
    })
  })

  describe('Notes', () => {
    const [newestNote] = systemExercise.notes

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-11T12:00:00.000Z'))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('shows the newest note with its relative date', async () => {
      const { wrapper } = await mountPage(systemExercise.id)

      expect(wrapper.find('[data-test="exercise-latest-note-label"]').text()).toBe('vor 5 Tagen')
      expect(wrapper.find('[data-test="exercise-latest-note-description"]').text()).toBe(newestNote.note)
      expect(wrapper.find('[data-test="exercise-notes-open-label"]').text()).toBe('Alle Notizen')
      expect(wrapper.find('[data-test="exercise-notes-empty"]').exists()).toBe(false)
    })

    it('shows the empty line and the add row without notes', async () => {
      const { wrapper } = await mountPage(ownExercise.id)

      expect(wrapper.find('[data-test="exercise-notes-empty-label"]').text()).toBe('Noch keine Notiz')
      expect(wrapper.find('[data-test="exercise-notes-open-label"]').text()).toBe('Notiz hinzufügen')
      expect(wrapper.find('[data-test="exercise-latest-note"]').exists()).toBe(false)
    })

    it('opens the notes sheet with the history', async () => {
      const { wrapper } = await mountPage(systemExercise.id)

      await wrapper.find('[data-test="exercise-notes-open"]').trigger('click')
      await flushPromises()

      expect(document.querySelector('[data-test="exercise-notes-title"]').textContent).toBe(`Notizen · ${systemExercise.name}`)
      expect(document.querySelectorAll('[data-test^="exercise-note-"][data-test$="-description"]')).toHaveLength(systemExercise.notes.length)
    })
  })

  describe('Progress', () => {
    it('opens the trend of an exercise with completed sets in the statistics', async () => {
      const { wrapper, router } = await mountPage(systemExercise.id)

      await wrapper.find('[data-test="exercise-progress"]').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.fullPath).toBe(`/statistics?exercise=${systemExercise.id}`)
    })

    it('hides the progress of an exercise without completed sets', async () => {
      // Its only set is open and belongs to the abandoned workout
      const { wrapper } = await mountPage(exerciseSnapshot[2].id)

      expect(wrapper.find('[data-test="exercise-progress"]').exists()).toBe(false)
    })
  })

  describe('Missing exercise', () => {
    it('shows an exercise of a deep link once the next sync brings it', async () => {
      const newExercise = { ...ownExercise, id: 'new-exercise', name: 'Ausfallschritte' }
      const { wrapper } = await mountPage(newExercise.id)
      expect(wrapper.find('[data-test="exercise-missing"]').exists()).toBe(true)

      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([...exerciseSnapshot, newExercise])))
      await syncNow()
      await flushPromises()

      expect(title(wrapper)).toBe('Ausfallschritte')
    })

    it('shows the empty state with the way back to the list', async () => {
      const { wrapper, router } = await mountPage('missing')

      expect(wrapper.find('[data-test="exercise-missing"]').text()).toContain('Übung nicht gefunden')
      await wrapper.find('[data-test="exercise-missing-back"]').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/exercises')
    })
  })
})
