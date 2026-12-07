import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { icons } from '@schwarzentracker/ui-kit'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import ExerciseList from '../../../src/components/exercises/exerciseList.vue'
import { createAppRouter } from '../../../src/router.js'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getExercise, listExercises } from '../../../src/exercises/exerciseStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [systemExercise, ownExercise] = exerciseSnapshot

const mountList = async (failedIds = new Set()) => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/exercises')
  await router.isReady()
  // The page holds the list reactive, so the star follows the mutated record
  const exercises = reactive(await listExercises())
  const { wrapper } = mountWithQuasar(ExerciseList, { router, props: { exercises, failedIds } })
  return { wrapper, router, exercises }
}

const row = (wrapper, exercise, part = '') => wrapper.find(`[data-test="exercise-row-${exercise.id}${part}"]`)

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('ExerciseList', () => {
  it('shows name, summary and the own badge only for own exercises', async () => {
    const { wrapper } = await mountList()

    expect(row(wrapper, systemExercise, '-label').text()).toBe('Schrägbankdrücken (Langhantel)')
    expect(row(wrapper, systemExercise, '-description').text()).toBe('Brust, Schultern, Trizeps · Langhantel · Grundübung')
    expect(row(wrapper, systemExercise, '-own').exists()).toBe(false)
    expect(row(wrapper, ownExercise, '-own').text()).toBe('Eigene')
  })

  it('marks exercises with a failed outbox entry', async () => {
    const { wrapper } = await mountList(new Set([ownExercise.id]))

    expect(row(wrapper, ownExercise, '-unsent').text()).toBe('Nicht übertragen')
    expect(row(wrapper, systemExercise, '-unsent').exists()).toBe(false)
  })

  it('opens the detail page on a tap on the row', async () => {
    const { wrapper, router } = await mountList()

    await row(wrapper, ownExercise).trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe(`/exercises/${ownExercise.id}`)
  })

  it('toggles the favorite with the star without opening the exercise and sends it', async () => {
    const requests = []
    server.use(http.put(apiUrl('/exercises/:id/favorite'), async ({ params, request }) => {
      requests.push({ id: params.id, body: await request.json() })
      return HttpResponse.json({ exerciseId: params.id, isFavorite: false })
    }))
    const { wrapper, router } = await mountList()
    expect(row(wrapper, systemExercise, '-favorite').find(`.${icons.action.favorite}`).exists()).toBe(true)
    expect(row(wrapper, systemExercise, '-favorite').classes()).toContain('ui-icon-button--active')

    await row(wrapper, systemExercise, '-favorite').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/exercises')
    expect(row(wrapper, systemExercise, '-favorite').classes()).not.toContain('ui-icon-button--active')
    expect(row(wrapper, systemExercise, '-favorite').find(`.${icons.action.favoriteOutline}`).exists()).toBe(true)
    expect((await getExercise(systemExercise.id)).isFavorite).toBe(false)
    expect((await listEntries()).map(({ kind, payload }) => ({ kind, payload }))).toEqual([
      { kind: 'exerciseFavoritePatch', payload: { isFavorite: false } }
    ])

    await syncNow()

    expect(requests).toEqual([{ id: systemExercise.id, body: { isFavorite: false } }])
  })
})
