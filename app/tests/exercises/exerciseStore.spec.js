import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HttpResponse, http } from 'msw'
import { icons } from '@schwarzentracker/ui-kit'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import { serverUpdatedAt } from '../setup/handlers/exercises.js'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import '../../src/session/currentUser.js'
import { queryRows } from '../../src/offline/database.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { labelEntry } from '../../src/outbox/entryLabels.js'
import {
  copyExercise, createExercise, deleteExercise, failedExerciseIds, getExercise, listExercises, patchExercise, setFavorite
} from '../../src/exercises/exerciseStore.js'

const [systemExercise, ownExercise, otherSystemExercise] = exerciseSnapshot
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

// Records the requests to one endpoint; answers like the default handler unless a response is given
function recordRequests (method, path, response) {
  const requests = []
  server.use(http[method](apiUrl(path), async ({ request, params }) => {
    requests.push({ id: params.id, body: request.method === 'DELETE' ? null : await request.clone().json() })
    return response?.()
  }))
  return requests
}

// The pull would replace the stored answer of a sender with the snapshot, so these runs end after the flush
async function syncWithoutPull () {
  server.use(http.get(apiUrl('/exercises/snapshot'), () => new HttpResponse(null, { status: 503 })))
  await expect(syncNow()).rejects.toThrow()
}

const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload, state }) => ({ kind, entityId, payload, state }))
const storedMuscleGroups = id => queryRows('SELECT muscleGroup FROM exerciseMuscleGroups WHERE exerciseId = ? ORDER BY rowid', [id])

// Every test starts with the stored snapshot of the server and the signed-in user
beforeEach(async () => {
  await syncNow()
})

// Cancels the retry a run with held entries scheduled
afterEach(async () => {
  await stopSync()
})

describe('Exercise store', () => {
  describe('Reading', () => {
    it('lists the snapshot records sorted by name with their muscle groups', async () => {
      expect(await listExercises()).toEqual([otherSystemExercise, ownExercise, systemExercise])
    })

    it('sorts names with umlauts like the app language', async () => {
      await createExercise({ name: 'Überzüge', category: 'ISOLATION' })
      await createExercise({ name: 'Zugstemmen', category: 'COMPOUND' })

      expect((await listExercises()).map(exercise => exercise.name)).toEqual([
        'Beinstrecker (Maschine)', 'Kurzhantel-Curls', 'Schrägbankdrücken (Langhantel)', 'Überzüge', 'Zugstemmen'
      ])
    })

    it('reads one record and null for a missing one', async () => {
      expect(await getExercise(systemExercise.id)).toEqual(systemExercise)
      expect(await getExercise('missing')).toBe(null)
    })
  })

  describe('Create', () => {
    it('stores the new own exercise and enqueues the full body', async () => {
      const exercise = await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND', muscleGroups: ['QUADS', 'GLUTES'] })

      expect(exercise.id).toMatch(uuidPattern)
      expect(await getExercise(exercise.id)).toEqual({
        id: exercise.id,
        name: 'Ausfallschritte',
        description: '',
        muscleGroups: ['QUADS', 'GLUTES'],
        category: 'COMPOUND',
        equipment: null,
        videoUrl: null,
        recommendedRestSeconds: null,
        isSystem: false,
        isFavorite: false,
        forkedFromId: null,
        createdById: 1,
        updatedAt: exercise.updatedAt
      })
      expect(await outboxEntries()).toEqual([{
        kind: 'exerciseCreate',
        entityId: exercise.id,
        state: 'pending',
        payload: {
          id: exercise.id,
          name: 'Ausfallschritte',
          description: '',
          muscleGroups: ['QUADS', 'GLUTES'],
          category: 'COMPOUND',
          equipment: null,
          videoUrl: null,
          recommendedRestSeconds: null,
          forkedFromId: null
        }
      }])
    })

    it('sends the body and stores the server record', async () => {
      const requests = recordRequests('post', '/exercises')
      const exercise = await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND' })

      await syncWithoutPull()

      expect(requests.map(request => request.body.id)).toEqual([exercise.id])
      expect((await getExercise(exercise.id)).updatedAt).toBe(serverUpdatedAt)
      expect(await listEntries()).toEqual([])
    })

    it('copies an exercise with all fields and the source as forkedFromId', async () => {
      const copy = await copyExercise(systemExercise)

      expect(copy.id).not.toBe(systemExercise.id)
      expect(await getExercise(copy.id)).toEqual({
        ...systemExercise,
        id: copy.id,
        isSystem: false,
        isFavorite: false,
        forkedFromId: systemExercise.id,
        createdById: 1,
        updatedAt: copy.updatedAt
      })
      expect((await listEntries())[0].payload).toMatchObject({ forkedFromId: systemExercise.id, name: systemExercise.name })
    })
  })

  describe('Patch', () => {
    it('mutates the record, replaces the muscle groups and enqueues only the changed fields', async () => {
      const exercise = await getExercise(ownExercise.id)

      await patchExercise(exercise, { name: 'Hammer-Curls', muscleGroups: ['FOREARMS'] })

      expect(exercise.name).toBe('Hammer-Curls')
      expect(await getExercise(ownExercise.id)).toEqual(exercise)
      expect(await storedMuscleGroups(ownExercise.id)).toEqual([{ muscleGroup: 'FOREARMS' }])
      expect(await outboxEntries()).toEqual([
        { kind: 'exercisePatch', entityId: ownExercise.id, payload: { name: 'Hammer-Curls', muscleGroups: ['FOREARMS'] }, state: 'pending' }
      ])
    })

    it('sends the merged fields and stores the server record', async () => {
      const requests = recordRequests('patch', '/exercises/:id')
      const exercise = await getExercise(ownExercise.id)
      await patchExercise(exercise, { name: 'Hammer-Curls' })
      await patchExercise(exercise, { recommendedRestSeconds: 60 })

      await syncWithoutPull()

      expect(requests).toEqual([{ id: ownExercise.id, body: { name: 'Hammer-Curls', recommendedRestSeconds: 60 } }])
      expect(await getExercise(ownExercise.id)).toEqual({ ...ownExercise, name: 'Hammer-Curls', recommendedRestSeconds: 60, updatedAt: serverUpdatedAt })
    })

    it('keeps the device name when a later patch of a sent create waits', async () => {
      server.use(http.patch(apiUrl('/exercises/:id'), () => new HttpResponse(null, { status: 503 })))
      const exercise = await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND' })
      await patchExercise(exercise, { name: 'Ausfallschritte (Kurzhantel)' })

      await syncNow()

      expect(await getExercise(exercise.id)).toEqual(exercise)
      expect(await outboxEntries()).toEqual([
        { kind: 'exercisePatch', entityId: exercise.id, payload: { name: 'Ausfallschritte (Kurzhantel)' }, state: 'pending' }
      ])
    })
  })

  describe('Delete', () => {
    it('removes the record and enqueues the delete with the name', async () => {
      await deleteExercise(await getExercise(ownExercise.id))

      expect(await getExercise(ownExercise.id)).toBe(null)
      expect(await storedMuscleGroups(ownExercise.id)).toEqual([])
      expect(await outboxEntries()).toEqual([
        { kind: 'exerciseDelete', entityId: ownExercise.id, payload: { name: ownExercise.name }, state: 'pending' }
      ])
    })

    it.each([
      ['204', () => new HttpResponse(null, { status: 204 })],
      ['404, the exercise is gone already', () => HttpResponse.json(apiErrors.exerciseNotFound, { status: 404 })]
    ])('treats %s as done', async (label, response) => {
      const requests = recordRequests('delete', '/exercises/:id', response)
      await deleteExercise(await getExercise(ownExercise.id))

      await syncNow()

      expect(requests).toEqual([{ id: ownExercise.id, body: null }])
      expect(await listEntries()).toEqual([])
    })

    it('keeps the delete as failed when the exercise is used in a plan', async () => {
      recordRequests('delete', '/exercises/:id', () => HttpResponse.json(apiErrors.exerciseInUse, { status: 409 }))
      await deleteExercise(await getExercise(ownExercise.id))

      await syncNow()

      const [entry] = await listEntries()
      expect(entry).toMatchObject({ kind: 'exerciseDelete', state: 'failed', errorStatus: 409, errorCode: 'EXERCISE_IN_USE' })
      expect(await failedExerciseIds()).toEqual(new Set([ownExercise.id]))
      expect(await getExercise(ownExercise.id)).toBe(null)
    })

    it('does not store the answer of a create whose exercise was deleted on the device', async () => {
      const exercise = await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND' })
      await deleteExercise(exercise)
      const deletes = recordRequests('delete', '/exercises/:id')

      await syncNow()

      expect(deletes).toEqual([{ id: exercise.id, body: null }])
      expect(await getExercise(exercise.id)).toBe(null)
    })
  })

  describe('Favorite', () => {
    it('stores the state and merges repeated taps into one entry', async () => {
      const exercise = await getExercise(otherSystemExercise.id)

      await setFavorite(exercise, true)
      await setFavorite(exercise, false)
      await setFavorite(exercise, true)

      expect(exercise.isFavorite).toBe(true)
      expect((await getExercise(otherSystemExercise.id)).isFavorite).toBe(true)
      expect(await outboxEntries()).toEqual([
        { kind: 'exerciseFavoritePatch', entityId: otherSystemExercise.id, payload: { isFavorite: true }, state: 'pending' }
      ])
    })

    it('sends the state and stores the answer of the server', async () => {
      const requests = recordRequests('put', '/exercises/:id/favorite', () => HttpResponse.json({ exerciseId: systemExercise.id, isFavorite: false }))
      await setFavorite(await getExercise(systemExercise.id), false)

      await syncWithoutPull()

      expect(requests).toEqual([{ id: systemExercise.id, body: { isFavorite: false } }])
      expect(await listEntries()).toEqual([])
      expect((await getExercise(systemExercise.id)).isFavorite).toBe(false)
    })
  })

  describe('Pull', () => {
    it('replaces the stored exercises with the snapshot', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([{ ...systemExercise, name: 'Schrägbankdrücken' }])))

      await syncNow()

      expect(await listExercises()).toEqual([{ ...systemExercise, name: 'Schrägbankdrücken' }])
      expect(await queryRows('SELECT exerciseId FROM exerciseMuscleGroups GROUP BY exerciseId')).toEqual([{ exerciseId: systemExercise.id }])
    })

    // Each write returns the id and the device state the pull must keep
    it.each([
      ['an unsent create', 'post', '/exercises', 503, async () => {
        const exercise = await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND' })
        return [exercise.id, exercise]
      }],
      ['a pending patch', 'patch', '/exercises/:id', 503, async () => {
        const exercise = await getExercise(ownExercise.id)
        await patchExercise(exercise, { name: 'Hammer-Curls' })
        return [exercise.id, exercise]
      }],
      ['a failed patch', 'patch', '/exercises/:id', 422, async () => {
        const exercise = await getExercise(ownExercise.id)
        await patchExercise(exercise, { name: 'Hammer-Curls' })
        return [exercise.id, exercise]
      }],
      ['a pending delete', 'delete', '/exercises/:id', 503, async () => {
        await deleteExercise(await getExercise(ownExercise.id))
        return [ownExercise.id, null]
      }],
      ['a pending favorite', 'put', '/exercises/:id/favorite', 503, async () => {
        const exercise = await getExercise(otherSystemExercise.id)
        await setFavorite(exercise, true)
        return [exercise.id, exercise]
      }]
    ])('keeps the device state of an exercise with %s', async (label, method, path, status, write) => {
      server.use(http[method](apiUrl(path), () => HttpResponse.json(apiErrors.exerciseValidationFailed, { status })))
      const [id, deviceState] = await write()

      await syncNow()

      expect(await getExercise(id)).toEqual(deviceState)
      expect(await outboxEntries()).toHaveLength(1)
    })
  })

  describe('Labels', () => {
    it('labels an entry with the name of the stored record', async () => {
      await patchExercise(await getExercise(ownExercise.id), { recommendedRestSeconds: 60 })

      expect(await labelEntry((await listEntries())[0])).toEqual({
        domain: 'exercises', title: ownExercise.name, action: 'unsent.actions.exercisePatch', icon: icons.action.edit
      })
    })

    it('labels the entries of a deleted exercise with the name of its entries', async () => {
      const exercise = await getExercise(ownExercise.id)
      await setFavorite(exercise, true)
      await deleteExercise(exercise)

      const labels = await Promise.all((await listEntries()).map(labelEntry))

      expect(labels).toEqual([
        { domain: 'exercises', title: ownExercise.name, action: 'unsent.actions.exerciseFavoritePatch', icon: icons.action.favorite },
        { domain: 'exercises', title: ownExercise.name, action: 'unsent.actions.exerciseDelete', icon: icons.action.delete }
      ])
    })

    it('labels a create with its name', async () => {
      await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND' })

      expect(await labelEntry((await listEntries())[0])).toEqual({
        domain: 'exercises', title: 'Ausfallschritte', action: 'unsent.actions.exerciseCreate', icon: icons.action.add
      })
    })
  })
})
