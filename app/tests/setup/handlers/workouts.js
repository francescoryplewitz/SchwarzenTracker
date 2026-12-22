import { HttpResponse, http } from 'msw'
import workoutSnapshot from '../../fixtures/workoutSnapshot.json'
import apiErrors from '../../fixtures/apiErrors.json'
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

const serverChild = (workoutId, record) => ({ ...record, workoutId, updatedAt: workoutServerUpdatedAt })

const errorResponse = (body, status) => HttpResponse.json(body, { status })

// Structure endpoints answer 404 for a workout the server does not hold
const withWorkout = answer => (info) => {
  const workout = storedWorkout(info.params.id)
  return workout ? answer(workout, info) : errorResponse(apiErrors.workoutNotFound, 404)
}

// Answers the stored workout with the changed sets and exercises; a workout created in the spec keeps the change like the server does
function changedWorkout (stored, change, status) {
  const workout = { ...stored, ...change, updatedAt: workoutServerUpdatedAt }
  if (createdWorkouts.has(stored.id)) {
    createdWorkouts.set(stored.id, workout)
  }
  return status === 204 ? new HttpResponse(null, { status }) : HttpResponse.json(workout, { status })
}

const bySetNumber = (a, b) => a.setNumber - b.setNumber || a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)

// Sets of the other exercises and the remaining sets of the exercise, numbered 1…n
function withoutSet (sets, { id, exerciseId }) {
  const remaining = sets.filter(set => set.exerciseId === exerciseId && set.id !== id).sort(bySetNumber)
  return sets.filter(set => set.id !== id).map(set => set.exerciseId === exerciseId ? { ...set, setNumber: remaining.indexOf(set) + 1 } : set)
}

// 404 for a set that is not in the workout, 409 for the last set of its exercise
function deletedSet (workout, { params }) {
  const set = workout.sets.find(item => item.id === params.setId)
  if (!set) {
    return errorResponse(apiErrors.workoutSetNotFound, 404)
  }
  if (!workout.sets.some(item => item.exerciseId === set.exerciseId && item.id !== set.id)) {
    return errorResponse(apiErrors.workoutSetConflict, 409)
  }
  return changedWorkout(workout, { sets: withoutSet(workout.sets, set) }, 204)
}

// 404 for a workout exercise that is not in the workout, 409 for the last one
function deletedExercise (workout, { params }) {
  if (!workout.exercises.some(workoutExercise => workoutExercise.id === params.workoutExerciseId)) {
    return errorResponse(apiErrors.workoutExerciseNotFound, 404)
  }
  if (workout.exercises.length === 1) {
    return errorResponse(apiErrors.workoutExerciseConflict, 409)
  }
  return changedWorkout(workout, withoutExercise(workout, params.workoutExerciseId), 204)
}

function withoutExercise ({ sets, exercises }, workoutExerciseId) {
  const { exerciseId } = exercises.find(workoutExercise => workoutExercise.id === workoutExerciseId)
  return {
    sets: sets.filter(set => set.exerciseId !== exerciseId),
    exercises: exercises.filter(workoutExercise => workoutExercise.id !== workoutExerciseId)
  }
}

// Sets by the order of the workout exercise ids (an exercise that is not listed follows the listed ones in its stored
// order), then by set number, with sortOrder 0…N
function orderedSets ({ sets, exercises }, ids) {
  const stored = [...new Set(sets.toSorted((a, b) => a.sortOrder - b.sortOrder).map(set => set.exerciseId))]
  const listed = ids.map(id => exercises.find(workoutExercise => workoutExercise.id === id)?.exerciseId)
  const position = set => (listed.includes(set.exerciseId) ? listed.indexOf(set.exerciseId) : listed.length + stored.indexOf(set.exerciseId))
  return sets.toSorted((a, b) => position(a) - position(b) || a.setNumber - b.setNumber).map((set, sortOrder) => serverChild(set.workoutId, { ...set, sortOrder }))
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
      createdWorkouts.has(params.id))),
  // A resend of a set or workout exercise the workout holds answers the stored workout with 200
  http.post(apiUrl('/workouts/:id/sets'), withWorkout(async (workout, { request }) => {
    const set = serverChild(workout.id, await request.json())
    return workout.sets.some(item => item.id === set.id)
      ? HttpResponse.json(workout)
      : changedWorkout(workout, { sets: [...workout.sets, set] }, 201)
  })),
  http.delete(apiUrl('/workouts/:id/sets/:setId'), withWorkout(deletedSet)),
  http.post(apiUrl('/workouts/:id/exercises'), withWorkout(async (workout, { request }) => {
    const { sets, ...workoutExercise } = await request.json()
    return workout.exercises.some(item => item.id === workoutExercise.id)
      ? HttpResponse.json(workout)
      : changedWorkout(workout, {
        sets: [...workout.sets, ...sets.map(set => serverChild(workout.id, set))],
        exercises: [...workout.exercises, serverChild(workout.id, { ...workoutExercise, warmupCompletedAt: null })]
      }, 201)
  })),
  http.delete(apiUrl('/workouts/:id/exercises/:workoutExerciseId'), withWorkout(deletedExercise)),
  http.put(apiUrl('/workouts/:id/exercise-order'), withWorkout(async (workout, { request }) => {
    const { ids } = await request.json()
    return changedWorkout(workout, { sets: orderedSets(workout, ids) }, 200)
  }))
]
