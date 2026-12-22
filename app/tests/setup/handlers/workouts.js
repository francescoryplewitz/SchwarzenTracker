import { HttpResponse, http } from 'msw'
import workoutSnapshot from '../../fixtures/workoutSnapshot.json'
import { apiUrl } from './session.js'

export const workoutServerUpdatedAt = '2026-12-11T12:00:00.000Z'

// Workouts the server stored from a create in this spec file; ids are device UUIDs, so they never collide
const createdWorkouts = new Map()

// Record the server stores for a create body (fields the body leaves out get the service defaults)
const createdWorkout = ({ sets, exercises, ...body }) => ({
  status: 'IN_PROGRESS',
  completedAt: null,
  pausedAt: null,
  totalPausedMs: 0,
  ...body,
  updatedAt: workoutServerUpdatedAt,
  sets: sets.map(set => ({ ...set, workoutId: body.id, updatedAt: workoutServerUpdatedAt })),
  exercises: exercises.map(workoutExercise => ({ ...workoutExercise, workoutId: body.id, warmupCompletedAt: null, updatedAt: workoutServerUpdatedAt }))
})

const storedWorkout = id => createdWorkouts.get(id) ?? workoutSnapshot.find(workout => workout.id === id)

// Patches answer the stored record with the body; a workout created in the spec keeps the change like the server does
async function patchedRecord (record, request, keep) {
  const patched = { ...record, ...(await request.json()), updatedAt: workoutServerUpdatedAt }
  if (keep) {
    for (const [field, value] of Object.entries(patched)) {
      record[field] = value
    }
  }
  return HttpResponse.json(patched)
}

// Default answers of the workout endpoints; specs override them per test with server.use
export default [
  http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json(workoutSnapshot)),
  http.post(apiUrl('/workouts'), async ({ request }) => {
    const workout = createdWorkout(await request.json())
    createdWorkouts.set(workout.id, workout)
    return HttpResponse.json(workout, { status: 201 })
  }),
  http.patch(apiUrl('/workouts/:id'), ({ params, request }) =>
    patchedRecord(storedWorkout(params.id), request, createdWorkouts.has(params.id))),
  http.delete(apiUrl('/workouts/:id'), () => new HttpResponse(null, { status: 204 })),
  http.patch(apiUrl('/workouts/:id/sets/:setId'), ({ params, request }) =>
    patchedRecord(storedWorkout(params.id).sets.find(set => set.id === params.setId), request, createdWorkouts.has(params.id))),
  http.patch(apiUrl('/workouts/:id/exercises/:workoutExerciseId'), ({ params, request }) =>
    patchedRecord(storedWorkout(params.id).exercises.find(workoutExercise => workoutExercise.id === params.workoutExerciseId), request,
      createdWorkouts.has(params.id)))
]
