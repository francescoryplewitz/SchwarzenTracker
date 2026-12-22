import { HttpResponse, http } from 'msw'
import planSnapshot from '../../fixtures/planSnapshot.json'
import currentUser from '../../fixtures/currentUser.json'
import { apiUrl } from './session.js'

export const serverUpdatedAt = '2026-12-07T11:00:00.000Z'

// Plan exercise the server stores for a body (defaults of the service)
const planExerciseRecord = (planId, body) => ({
  dayType: 'BOTH',
  sets: 3,
  minReps: 8,
  maxReps: 12,
  targetWeight: null,
  restSeconds: null,
  warmupRestSeconds: null,
  notes: null,
  unilateral: false,
  ...body,
  planId,
  updatedAt: serverUpdatedAt
})

// Record the server stores for a create body (owner = signed-in user)
const createdPlan = ({ exercises = [], ...body }) => ({
  description: null,
  ...body,
  isSystem: false,
  createdById: currentUser.id,
  isFavorite: false,
  updatedAt: serverUpdatedAt,
  exercises: exercises.map(planExercise => planExerciseRecord(body.id, planExercise))
})

// Patches a plan of the snapshot, any other id is answered like the own plan of the snapshot
const patchedPlan = (id, body) => ({
  ...(planSnapshot.find(plan => plan.id === id) ?? planSnapshot[1]),
  ...body,
  id,
  updatedAt: serverUpdatedAt
})

const storedPlanExercise = id => planSnapshot.flatMap(plan => plan.exercises).find(planExercise => planExercise.id === id) ?? {}

// Default answers of the plan endpoints; specs override them per test with server.use
export default [
  http.get(apiUrl('/plans/snapshot'), () => HttpResponse.json(planSnapshot)),
  http.post(apiUrl('/plans'), async ({ request }) => HttpResponse.json(createdPlan(await request.json()), { status: 201 })),
  http.patch(apiUrl('/plans/:id'), async ({ params, request }) => HttpResponse.json(patchedPlan(params.id, await request.json()))),
  http.delete(apiUrl('/plans/:id'), () => new HttpResponse(null, { status: 204 })),
  http.put(apiUrl('/plans/:id/favorite'), async ({ params, request }) => HttpResponse.json({ planId: params.id, isFavorite: (await request.json()).isFavorite })),
  http.put(apiUrl('/plans/:id/exercise-order'), async ({ params, request }) => HttpResponse.json({ planId: params.id, ids: (await request.json()).ids })),
  http.post(apiUrl('/plans/:id/exercises'), async ({ params, request }) => HttpResponse.json(planExerciseRecord(params.id, await request.json()), { status: 201 })),
  http.patch(apiUrl('/plans/:id/exercises/:planExerciseId'), async ({ params, request }) => HttpResponse.json({
    ...planExerciseRecord(params.id, storedPlanExercise(params.planExerciseId)),
    ...(await request.json()),
    id: params.planExerciseId
  })),
  http.delete(apiUrl('/plans/:id/exercises/:planExerciseId'), () => new HttpResponse(null, { status: 204 }))
]
