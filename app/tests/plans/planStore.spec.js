import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HttpResponse, http } from 'msw'
import { icons } from '@schwarzentracker/ui-kit'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import { serverUpdatedAt } from '../setup/handlers/plans.js'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import '../../src/session/currentUser.js'
import { queryRows } from '../../src/offline/database.js'
import { listEntries, retryEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { labelEntry } from '../../src/outbox/entryLabels.js'
import {
  addPlanExercise, copyPlan, createPlan, deletePlan, failedPlanIds, getPlan, listPlans, patchPlan,
  patchPlanExercise, planIdsUsingExercise, removePlanExercise, reorderPlanExercises, setPlanFavorite
} from '../../src/plans/planStore.js'

const [systemPlan, ownPlan, emptyPlan] = planSnapshot
const [benchPress, curls, legExtension] = exerciseSnapshot
const [firstBench, ownCurls, secondBench] = ownPlan.exercises
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

// Snapshot record as the store returns it: every plan exercise with its local exercise
const exercisesById = new Map(exerciseSnapshot.map(exercise => [exercise.id, exercise]))
const withExercises = plan => ({
  ...plan,
  exercises: plan.exercises.map(planExercise => ({ ...planExercise, exercise: exercisesById.get(planExercise.exerciseId) }))
})

// Records the requests to one endpoint; answers like the default handler unless a response is given
function recordRequests (method, path, response) {
  const requests = []
  server.use(http[method](apiUrl(path), async ({ request, params }) => {
    requests.push({ params, body: request.method === 'DELETE' ? null : await request.clone().json() })
    return response?.()
  }))
  return requests
}

const failWith = (method, path, status, body = apiErrors.planExerciseValidationFailed) =>
  server.use(http[method](apiUrl(path), () => HttpResponse.json(body, { status })))

// The pull would replace the stored answer of a sender with the snapshot, so these runs end after the flush
async function syncWithoutPull () {
  server.use(http.get(apiUrl('/plans/snapshot'), () => new HttpResponse(null, { status: 503 })))
  await expect(syncNow()).rejects.toThrow()
}

// Body fields of a plan exercise create (POST /plans/:id/exercises and the exercises of POST /plans)
const createBody = ({ id, exerciseId, dayType, sortOrder, sets, minReps, maxReps, targetWeight, restSeconds, warmupRestSeconds, notes, unilateral }) =>
  ({ id, exerciseId, dayType, sortOrder, sets, minReps, maxReps, targetWeight, restSeconds, warmupRestSeconds, notes, unilateral })

const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, parentId, payload, state }) => ({ kind, entityId, parentId, payload, state }))
// Plan exercise of the stored plan, undefined when it is not stored
const findPlanExercise = async (planId, id) => (await getPlan(planId)).exercises.find(planExercise => planExercise.id === id)
const storedPlanExerciseIds = planId => queryRows('SELECT id FROM planExercises WHERE planId = ? ORDER BY sortOrder', [planId])

// Every test starts with the stored snapshots of the server and the signed-in user
beforeEach(async () => {
  await syncNow()
})

// Cancels the retry a run with held entries scheduled
afterEach(async () => {
  await stopSync()
})

describe('Plan store', () => {
  describe('Reading', () => {
    it('lists the snapshot plans sorted by name with their exercises and the local exercise', async () => {
      expect(await listPlans()).toEqual([emptyPlan, ownPlan, systemPlan].map(withExercises))
    })

    it('reads one plan with its exercises in sort order and null for a missing one', async () => {
      const plan = await getPlan(ownPlan.id)

      expect(plan).toEqual(withExercises(ownPlan))
      expect(plan.exercises.map(planExercise => planExercise.exercise.name)).toEqual([benchPress.name, curls.name, benchPress.name])
      expect(await getPlan('missing')).toBe(null)
    })

    it('finds only the own plans that use an exercise', async () => {
      expect(await planIdsUsingExercise(benchPress.id)).toEqual([ownPlan.id])
      expect(await planIdsUsingExercise(legExtension.id)).toEqual([])
    })
  })

  describe('Create', () => {
    it('stores the new own plan and enqueues the full body', async () => {
      const plan = await createPlan({ name: 'Ganzkörper' })

      expect(plan.id).toMatch(uuidPattern)
      expect(await getPlan(plan.id)).toEqual({
        id: plan.id,
        name: 'Ganzkörper',
        description: null,
        isSystem: false,
        createdById: 1,
        isFavorite: false,
        updatedAt: plan.updatedAt,
        exercises: []
      })
      expect(await outboxEntries()).toEqual([{
        kind: 'planCreate', entityId: plan.id, parentId: null, state: 'pending', payload: { id: plan.id, name: 'Ganzkörper', description: null, exercises: [] }
      }])
    })

    it('sends the body and stores the server record', async () => {
      const requests = recordRequests('post', '/plans')
      const plan = await createPlan({ name: 'Ganzkörper', description: 'Dreimal pro Woche' })

      await syncWithoutPull()

      expect(requests.map(request => request.body)).toEqual([{ id: plan.id, name: 'Ganzkörper', description: 'Dreimal pro Woche', exercises: [] }])
      expect((await getPlan(plan.id)).updatedAt).toBe(serverUpdatedAt)
      expect(await listEntries()).toEqual([])
    })
  })

  describe('Copy', () => {
    it('stores an own copy with all plan exercises under new ids and enqueues them in one create', async () => {
      const copy = await copyPlan(await getPlan(systemPlan.id), 'Push (Kopie)')

      expect(copy.id).toMatch(uuidPattern)
      expect(copy.exercises.map(planExercise => planExercise.id)).toEqual([expect.stringMatching(uuidPattern), expect.stringMatching(uuidPattern)])
      expect(copy.exercises.map(planExercise => planExercise.id)).not.toContain(systemPlan.exercises[0].id)
      expect(await getPlan(copy.id)).toEqual({
        ...withExercises(systemPlan),
        id: copy.id,
        name: 'Push (Kopie)',
        isSystem: false,
        createdById: 1,
        isFavorite: false,
        updatedAt: copy.updatedAt,
        exercises: withExercises(systemPlan).exercises.map((planExercise, index) => ({
          ...planExercise, id: copy.exercises[index].id, planId: copy.id, updatedAt: copy.updatedAt
        }))
      })
      expect(await getPlan(systemPlan.id)).toEqual(withExercises(systemPlan))
      expect((await listEntries())[0].payload).toEqual({
        id: copy.id,
        name: 'Push (Kopie)',
        description: systemPlan.description,
        exercises: systemPlan.exercises.map((planExercise, index) => createBody({ ...planExercise, id: copy.exercises[index].id }))
      })
    })

    it('sends the copy with its plan exercises and stores the server record', async () => {
      const requests = recordRequests('post', '/plans')
      const copy = await copyPlan(await getPlan(ownPlan.id), 'Oberkörper A/B (Kopie)')

      await syncWithoutPull()

      expect(requests[0].body.exercises.map(planExercise => planExercise.exerciseId)).toEqual([benchPress.id, curls.id, benchPress.id])
      expect(requests[0].body.exercises.map(planExercise => planExercise.warmupRestSeconds)).toEqual([60, null, null])
      expect((await getPlan(copy.id)).exercises.map(planExercise => planExercise.warmupRestSeconds)).toEqual([60, null, null])
      expect((await getPlan(copy.id)).exercises.map(planExercise => planExercise.updatedAt)).toEqual([serverUpdatedAt, serverUpdatedAt, serverUpdatedAt])
    })

    it('copies the mode of the plan exercises', async () => {
      const plan = await getPlan(ownPlan.id)
      await patchPlanExercise(plan.exercises[1], { unilateral: true })
      const copy = await copyPlan(plan, 'Oberkörper A/B (Kopie)')

      expect((await getPlan(copy.id)).exercises.map(planExercise => planExercise.unilateral)).toEqual([false, true, false])
      expect((await listEntries()).at(-1).payload.exercises.map(planExercise => planExercise.unilateral)).toEqual([false, true, false])
    })
  })

  describe('Patch', () => {
    it('mutates the plan and enqueues only the changed fields', async () => {
      const plan = await getPlan(ownPlan.id)

      await patchPlan(plan, { name: 'Oberkörper', description: 'Zwei Tage' })

      expect(plan).toMatchObject({ name: 'Oberkörper', description: 'Zwei Tage' })
      expect(await getPlan(ownPlan.id)).toEqual(plan)
      expect(await outboxEntries()).toEqual([
        { kind: 'planPatch', entityId: ownPlan.id, parentId: null, payload: { name: 'Oberkörper', description: 'Zwei Tage' }, state: 'pending' }
      ])
    })

    it('sends the merged fields and stores the server record', async () => {
      const requests = recordRequests('patch', '/plans/:id')
      const plan = await getPlan(ownPlan.id)
      await patchPlan(plan, { name: 'Oberkörper' })
      await patchPlan(plan, { description: null })

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: ownPlan.id }, body: { name: 'Oberkörper', description: null } }])
      expect(await getPlan(ownPlan.id)).toEqual(withExercises({ ...ownPlan, name: 'Oberkörper', updatedAt: serverUpdatedAt }))
    })

    it('keeps the device state while a write of a plan exercise of the plan waits', async () => {
      failWith('patch', '/plans/:id/exercises/:planExerciseId', 503)
      const plan = await getPlan(ownPlan.id)
      await patchPlan(plan, { name: 'Oberkörper' })
      await patchPlanExercise(plan.exercises[1], { sets: 5 })

      await syncNow()

      expect(await getPlan(ownPlan.id)).toEqual(plan)
      expect(await outboxEntries()).toEqual([
        { kind: 'planExercisePatch', entityId: ownCurls.id, parentId: ownPlan.id, payload: { sets: 5 }, state: 'pending' }
      ])
    })
  })

  describe('Delete', () => {
    it('removes the plan with its plan exercises, drops their open writes and enqueues the delete with the name', async () => {
      const plan = await getPlan(ownPlan.id)
      await patchPlanExercise(plan.exercises[0], { notes: null })
      await setPlanFavorite(plan, true)

      await deletePlan(plan)

      expect(await getPlan(ownPlan.id)).toBe(null)
      expect(await storedPlanExerciseIds(ownPlan.id)).toEqual([])
      expect(await outboxEntries()).toEqual([
        { kind: 'planFavoritePatch', entityId: ownPlan.id, parentId: null, payload: { isFavorite: true }, state: 'pending' },
        { kind: 'planDelete', entityId: ownPlan.id, parentId: null, payload: { name: ownPlan.name }, state: 'pending' }
      ])
    })

    it.each([
      ['204', () => new HttpResponse(null, { status: 204 })],
      ['404, the plan is gone already', () => HttpResponse.json(apiErrors.planNotFound, { status: 404 })]
    ])('treats %s as done', async (label, response) => {
      const requests = recordRequests('delete', '/plans/:id', response)
      await deletePlan(await getPlan(ownPlan.id))

      await syncNow()

      expect(requests).toEqual([{ params: { id: ownPlan.id }, body: null }])
      expect(await listEntries()).toEqual([])
    })

    it('keeps other server errors as failed', async () => {
      failWith('delete', '/plans/:id', 403, apiErrors.exerciseForbidden)
      await deletePlan(await getPlan(ownPlan.id))

      await syncNow()

      expect(await listEntries()).toEqual([expect.objectContaining({ kind: 'planDelete', state: 'failed', errorStatus: 403 })])
      expect(await failedPlanIds()).toEqual(new Set([ownPlan.id]))
    })

    it('does not store the answer of a create whose plan was deleted on the device', async () => {
      const plan = await createPlan({ name: 'Ganzkörper' })
      await deletePlan(plan)

      await syncNow()

      expect(await getPlan(plan.id)).toBe(null)
      expect(await listEntries()).toEqual([])
    })
  })

  describe('Favorite', () => {
    it('stores the state and merges repeated taps into one entry', async () => {
      const plan = await getPlan(systemPlan.id)

      await setPlanFavorite(plan, false)
      await setPlanFavorite(plan, true)
      await setPlanFavorite(plan, false)

      expect(plan.isFavorite).toBe(false)
      expect((await getPlan(systemPlan.id)).isFavorite).toBe(false)
      expect(await outboxEntries()).toEqual([
        { kind: 'planFavoritePatch', entityId: systemPlan.id, parentId: null, payload: { isFavorite: false }, state: 'pending' }
      ])
    })

    it('sends the state and stores the answer of the server', async () => {
      const requests = recordRequests('put', '/plans/:id/favorite', () => HttpResponse.json({ planId: ownPlan.id, isFavorite: false }))
      await setPlanFavorite(await getPlan(ownPlan.id), true)

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: ownPlan.id }, body: { isFavorite: true } }])
      expect(await listEntries()).toEqual([])
      expect((await getPlan(ownPlan.id)).isFavorite).toBe(false)
    })
  })

  describe('Order', () => {
    const newOrder = [secondBench.id, firstBench.id, ownCurls.id]

    it('sorts the plan exercises, stores the order from 0 and merges repeated moves into one entry', async () => {
      const plan = await getPlan(ownPlan.id)

      await reorderPlanExercises(plan, [ownCurls.id, firstBench.id, secondBench.id])
      await reorderPlanExercises(plan, newOrder)

      expect(plan.exercises.map(planExercise => [planExercise.id, planExercise.sortOrder])).toEqual([[secondBench.id, 0], [firstBench.id, 1], [ownCurls.id, 2]])
      expect(await getPlan(ownPlan.id)).toEqual(plan)
      expect(await outboxEntries()).toEqual([{ kind: 'planOrderPatch', entityId: ownPlan.id, parentId: null, payload: { ids: newOrder }, state: 'pending' }])
    })

    it('sends the ids and stores the order of the server', async () => {
      const serverOrder = [secondBench.id, ownCurls.id, firstBench.id]
      const requests = recordRequests('put', '/plans/:id/exercise-order', () => HttpResponse.json({ planId: ownPlan.id, ids: serverOrder }))
      await reorderPlanExercises(await getPlan(ownPlan.id), newOrder)

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: ownPlan.id }, body: { ids: newOrder } }])
      expect(await storedPlanExerciseIds(ownPlan.id)).toEqual(serverOrder.map(id => ({ id })))
    })
  })

  describe('Plan exercises', () => {
    it('appends an exercise with the default targets behind the last one, also a second time', async () => {
      const plan = await getPlan(ownPlan.id)

      const planExercise = await addPlanExercise(plan, curls)

      expect(planExercise).toEqual({
        id: expect.stringMatching(uuidPattern),
        planId: ownPlan.id,
        exerciseId: curls.id,
        dayType: 'BOTH',
        sortOrder: 3,
        sets: 3,
        minReps: 8,
        maxReps: 12,
        targetWeight: null,
        restSeconds: null,
        warmupRestSeconds: null,
        notes: null,
        unilateral: false,
        updatedAt: planExercise.updatedAt,
        exercise: curls
      })
      expect(plan.exercises.at(-1)).toBe(planExercise)
      expect(await getPlan(ownPlan.id)).toEqual(plan)
      expect(await outboxEntries()).toEqual([{
        kind: 'planExerciseCreate', entityId: planExercise.id, parentId: ownPlan.id, payload: createBody(planExercise), state: 'pending'
      }])
    })

    it('starts the order of an empty plan at 0', async () => {
      expect((await addPlanExercise(await getPlan(emptyPlan.id), legExtension)).sortOrder).toBe(0)
    })

    it('sends the plan exercise under its plan and stores the server record', async () => {
      const requests = recordRequests('post', '/plans/:id/exercises')
      const planExercise = await addPlanExercise(await getPlan(emptyPlan.id), legExtension)

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: emptyPlan.id }, body: createBody(planExercise) }])
      expect(await findPlanExercise(emptyPlan.id, planExercise.id)).toEqual({ ...planExercise, updatedAt: serverUpdatedAt })
    })

    it('mutates the plan exercise and enqueues the changed fields with the plan as parent', async () => {
      const planExercise = await findPlanExercise(ownPlan.id, ownCurls.id)

      await patchPlanExercise(planExercise, { minReps: 8, maxReps: 10 })
      await patchPlanExercise(planExercise, { targetWeight: 12.5 })

      expect(planExercise).toMatchObject({ minReps: 8, maxReps: 10, targetWeight: 12.5 })
      expect(await findPlanExercise(ownPlan.id, ownCurls.id)).toEqual(planExercise)
      expect(await outboxEntries()).toEqual([{
        kind: 'planExercisePatch', entityId: ownCurls.id, parentId: ownPlan.id, payload: { minReps: 8, maxReps: 10, targetWeight: 12.5 }, state: 'pending'
      }])
    })

    it('sends the merged fields under the plan and stores the server record', async () => {
      const requests = recordRequests('patch', '/plans/:id/exercises/:planExerciseId')
      const planExercise = await findPlanExercise(ownPlan.id, ownCurls.id)
      await patchPlanExercise(planExercise, { restSeconds: 60 })

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: ownPlan.id, planExerciseId: ownCurls.id }, body: { restSeconds: 60 } }])
      expect(await findPlanExercise(ownPlan.id, ownCurls.id)).toEqual({ ...ownCurls, restSeconds: 60, updatedAt: serverUpdatedAt, exercise: curls })
    })

    it('stores and sends an own warm-up rest and its reset to the rest between two sets', async () => {
      const requests = recordRequests('patch', '/plans/:id/exercises/:planExerciseId')
      const planExercise = await findPlanExercise(ownPlan.id, ownCurls.id)

      await patchPlanExercise(planExercise, { warmupRestSeconds: 45 })

      expect((await findPlanExercise(ownPlan.id, ownCurls.id)).warmupRestSeconds).toBe(45)

      await syncWithoutPull()
      await patchPlanExercise(planExercise, { warmupRestSeconds: null })
      await syncWithoutPull()

      expect(requests.map(request => request.body)).toEqual([{ warmupRestSeconds: 45 }, { warmupRestSeconds: null }])
      expect(await findPlanExercise(ownPlan.id, ownCurls.id)).toEqual({ ...ownCurls, updatedAt: serverUpdatedAt, exercise: curls })
    })

    it('stores and sends the mode as true or false', async () => {
      const requests = recordRequests('patch', '/plans/:id/exercises/:planExerciseId')
      await patchPlanExercise(await findPlanExercise(ownPlan.id, ownCurls.id), { unilateral: true })

      expect((await findPlanExercise(ownPlan.id, ownCurls.id)).unilateral).toBe(true)
      expect((await outboxEntries())[0].payload).toEqual({ unilateral: true })

      await syncWithoutPull()

      expect(requests.map(request => request.body)).toEqual([{ unilateral: true }])
      expect(await findPlanExercise(ownPlan.id, ownCurls.id)).toEqual({ ...ownCurls, unilateral: true, updatedAt: serverUpdatedAt, exercise: curls })
    })

    it('marks the plan as failed when the server rejects a plan exercise write', async () => {
      failWith('patch', '/plans/:id/exercises/:planExerciseId', 422)
      await patchPlanExercise(await findPlanExercise(ownPlan.id, ownCurls.id), { minReps: 12 })

      await syncNow()

      expect(await listEntries()).toEqual([expect.objectContaining({ state: 'failed', errorStatus: 422, errorCode: 'VALIDATION_FAILED' })])
      expect(await failedPlanIds()).toEqual(new Set([ownPlan.id]))
    })

    it('removes the plan exercise and enqueues the delete with the plan as parent and the exercise name', async () => {
      const plan = await getPlan(ownPlan.id)
      await removePlanExercise(plan, plan.exercises[1])

      expect(plan.exercises.map(({ id }) => id)).toEqual([firstBench.id, secondBench.id])
      expect(await findPlanExercise(ownPlan.id, ownCurls.id)).toBe(undefined)
      expect(await outboxEntries()).toEqual([
        { kind: 'planExerciseDelete', entityId: ownCurls.id, parentId: ownPlan.id, payload: { name: curls.name }, state: 'pending' }
      ])
    })

    it.each([
      ['204', () => new HttpResponse(null, { status: 204 })],
      ['404, the plan exercise is gone already', () => HttpResponse.json(apiErrors.planExerciseNotFound, { status: 404 })]
    ])('treats %s of a removal as done', async (label, response) => {
      const requests = recordRequests('delete', '/plans/:id/exercises/:planExerciseId', response)
      const plan = await getPlan(ownPlan.id)
      await removePlanExercise(plan, plan.exercises[1])

      await syncNow()

      expect(requests).toEqual([{ params: { id: ownPlan.id, planExerciseId: ownCurls.id }, body: null }])
      expect(await listEntries()).toEqual([])
    })
  })

  describe('Plan exercises behind their plan', () => {
    const entryStates = async () => (await listEntries()).map(({ kind, state }) => `${kind} ${state}`)

    async function createPlanWithExercise () {
      const plan = await createPlan({ name: 'Ganzkörper' })
      await addPlanExercise(plan, curls)
      return plan
    }

    it('holds a plan exercise create while the create of its plan is held back and sends it afterwards', async () => {
      server.use(http.post(apiUrl('/plans'), () => new HttpResponse(null, { status: 503 }), { once: true }))
      const requests = recordRequests('post', '/plans/:id/exercises')
      const plan = await createPlanWithExercise()

      await syncNow()

      expect(requests).toEqual([])
      expect(await entryStates()).toEqual(['planCreate pending', 'planExerciseCreate pending'])

      await syncNow()

      expect(requests.map(request => request.params.id)).toEqual([plan.id])
      expect(await listEntries()).toEqual([])
    })

    it('holds a plan exercise create while the create of its plan failed and sends it after the retry', async () => {
      server.use(http.post(apiUrl('/plans'), () => HttpResponse.json(apiErrors.planExerciseValidationFailed, { status: 422 }), { once: true }))
      const requests = recordRequests('post', '/plans/:id/exercises')
      const plan = await createPlanWithExercise()

      await syncNow()

      expect(requests).toEqual([])
      expect(await entryStates()).toEqual(['planCreate failed', 'planExerciseCreate pending'])

      await retryEntries([(await listEntries())[0].id])
      await syncNow()

      expect(requests.map(request => request.params.id)).toEqual([plan.id])
      expect(await listEntries()).toEqual([])
    })

    it('does not merge an order into an older order across a later plan exercise create', async () => {
      const requests = recordRequests('put', '/plans/:id/exercise-order')
      const plan = await getPlan(ownPlan.id)
      const firstOrder = [ownCurls.id, firstBench.id, secondBench.id]
      await reorderPlanExercises(plan, firstOrder)
      const added = await addPlanExercise(plan, legExtension)
      const finalOrder = [added.id, ...firstOrder]
      await reorderPlanExercises(plan, finalOrder)

      expect(await entryStates()).toEqual(['planOrderPatch pending', 'planExerciseCreate pending', 'planOrderPatch pending'])

      await syncWithoutPull()

      expect(requests.map(request => request.body.ids)).toEqual([firstOrder, finalOrder])
      expect(await storedPlanExerciseIds(ownPlan.id)).toEqual(finalOrder.map(id => ({ id })))
    })
  })

  describe('Pull', () => {
    it('replaces the stored plans and plan exercises with the snapshot', async () => {
      const changedPlan = { ...systemPlan, name: 'Drücken', exercises: [systemPlan.exercises[1]] }
      server.use(http.get(apiUrl('/plans/snapshot'), () => HttpResponse.json([changedPlan])))

      await syncNow()

      expect(await listPlans()).toEqual([withExercises(changedPlan)])
      expect(await queryRows('SELECT id FROM planExercises')).toEqual([{ id: systemPlan.exercises[1].id }])
    })

    // Each write returns the device state of the own plan the pull must keep; the snapshot no longer knows the plan
    it.each([
      ['a pending patch of the plan', 'patch', '/plans/:id', 503, async (plan) => {
        await patchPlan(plan, { name: 'Oberkörper' })
        return plan
      }],
      ['a failed order', 'put', '/plans/:id/exercise-order', 422, async (plan) => {
        await reorderPlanExercises(plan, [ownCurls.id, firstBench.id, secondBench.id])
        return plan
      }],
      ['a pending patch of a plan exercise', 'patch', '/plans/:id/exercises/:planExerciseId', 503, async (plan) => {
        await patchPlanExercise(plan.exercises[0], { sets: 5 })
        return plan
      }],
      ['a pending removal of a plan exercise', 'delete', '/plans/:id/exercises/:planExerciseId', 503, async (plan) => {
        await removePlanExercise(plan, plan.exercises[1])
        return plan
      }],
      ['a pending delete of the plan', 'delete', '/plans/:id', 503, async (plan) => {
        await deletePlan(plan)
        return null
      }]
    ])('keeps the device state of a plan with %s', async (label, method, path, status, write) => {
      failWith(method, path, status)
      server.use(http.get(apiUrl('/plans/snapshot'), () => HttpResponse.json([systemPlan, { ...ownPlan, name: 'Server', exercises: [] }])))
      const deviceState = await write(await getPlan(ownPlan.id))

      await syncNow()

      expect(await getPlan(ownPlan.id)).toEqual(deviceState)
      expect(await outboxEntries()).toHaveLength(1)
    })

    it('removes plan exercises whose exercise is not stored together with their entries', async () => {
      failWith('patch', '/plans/:id', 503)
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json(exerciseSnapshot.filter(exercise => exercise.id !== curls.id))))
      const plan = await getPlan(ownPlan.id)
      await patchPlan(plan, { name: 'Oberkörper' })
      await patchPlanExercise(plan.exercises[1], { sets: 5 })

      await syncNow()

      expect((await getPlan(ownPlan.id)).exercises.map(planExercise => planExercise.id)).toEqual([firstBench.id, secondBench.id])
      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['planPatch'])
    })

    it('keeps an unsent new plan', async () => {
      failWith('post', '/plans', 503)
      const plan = await createPlan({ name: 'Ganzkörper' })
      const planExercise = await addPlanExercise(plan, curls)

      await syncNow()

      expect(await getPlan(plan.id)).toEqual({ ...plan, exercises: [planExercise] })
    })
  })

  describe('Labels', () => {
    it('labels plan entries with the stored plan name', async () => {
      const plan = await getPlan(ownPlan.id)
      await patchPlan(plan, { description: 'Zwei Tage' })
      await reorderPlanExercises(plan, [ownCurls.id, firstBench.id, secondBench.id])

      expect(await Promise.all((await listEntries()).map(labelEntry))).toEqual([
        { domain: 'plans', title: ownPlan.name, action: 'unsent.actions.planPatch', icon: icons.action.edit },
        { domain: 'plans', title: ownPlan.name, action: 'unsent.actions.planOrderPatch', icon: icons.action.reorder }
      ])
    })

    it('labels plan exercise entries with the exercise name', async () => {
      const plan = await getPlan(emptyPlan.id)
      const planExercise = await addPlanExercise(plan, legExtension)
      await patchPlanExercise(planExercise, { sets: 4 })

      expect(await Promise.all((await listEntries()).map(labelEntry))).toEqual([
        { domain: 'plans', title: legExtension.name, action: 'unsent.actions.planExerciseCreate', icon: icons.action.add },
        { domain: 'plans', title: legExtension.name, action: 'unsent.actions.planExercisePatch', icon: icons.action.edit }
      ])
    })

    it('labels the entries of deleted records with the name of their delete', async () => {
      const plan = await getPlan(ownPlan.id)
      await patchPlanExercise(plan.exercises[1], { sets: 4 })
      await removePlanExercise(plan, plan.exercises[1])
      const otherPlan = await getPlan(emptyPlan.id)
      await setPlanFavorite(otherPlan, false)
      await deletePlan(otherPlan)

      expect(await Promise.all((await listEntries()).map(labelEntry))).toEqual([
        { domain: 'plans', title: curls.name, action: 'unsent.actions.planExercisePatch', icon: icons.action.edit },
        { domain: 'plans', title: curls.name, action: 'unsent.actions.planExerciseDelete', icon: icons.action.delete },
        { domain: 'plans', title: emptyPlan.name, action: 'unsent.actions.planFavoritePatch', icon: icons.action.favorite },
        { domain: 'plans', title: emptyPlan.name, action: 'unsent.actions.planDelete', icon: icons.action.delete }
      ])
    })

    it('labels a create with its name', async () => {
      await createPlan({ name: 'Ganzkörper' })

      expect(await labelEntry((await listEntries())[0])).toEqual({
        domain: 'plans', title: 'Ganzkörper', action: 'unsent.actions.planCreate', icon: icons.action.add
      })
    })
  })
})
