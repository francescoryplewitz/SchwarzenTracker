// Workout domain: reads the local tables, writes locally and through the outbox, sends the writes and pulls the snapshot.
// The device runs the whole workout (#1): ids, timestamps (device clock, ISO UTC), pause time and prefill are computed here.
//
// Workout = { id, planId, planName, dayType, status, startedAt, completedAt, pausedAt, totalPausedMs, updatedAt, sets: WorkoutSet[],
//             exercises: WorkoutExercise[] } (server WorkoutRecord)
// WorkoutSet = { id, workoutId, planExerciseId, exerciseId, setNumber, sortOrder, weight, reps, targetWeight, targetMinReps,
//                targetMaxReps, restSeconds, completedAt, updatedAt, exercise } (server WorkoutSetRecord plus the local exercise
//                record of exerciseStore, null when it is not stored)
// WorkoutExercise = { id, workoutId, exerciseId, warmupRestSeconds, warmupCompletedAt, updatedAt } (server WorkoutExerciseRecord):
//                   the warm-up of one exercise of the workout; workouts started before the warm-up was stored have none
// listWorkouts()                              all workouts without sets, with setsDone and setsTotal, newest start first
// getWorkout(id)                              one workout with its sets in sortOrder and its exercises (in no particular
//                                             order, exerciseGroups finds them by exerciseId), null when it is not stored
// getActiveWorkout()                          the running or paused workout (the newest one), null without one (#8)
// lastCompletedWorkoutOfPlan(planId)          newest completed workout of the plan without sets, null without one (#18)
// completedSetsOfExercises(exerciseIds, before)
//                                             completed sets of the exercises in completed workouts that ended before the ISO
//                                             timestamp, newest workout first, then in set order (prefill #2, records #29)
// completedSetsSince(since)                   completed sets of completed workouts that ended at or after the ISO timestamp, with
//                                             workoutCompletedAt, oldest workout first, then in set order (statistics)
// completedWorkoutsSince(since)               completed workouts without sets that ended at or after the ISO timestamp, oldest first
// trainedExerciseIds()                        ids of the exercises with a completed set in a completed workout, latest trained first
// failedWorkoutIds()                          Set of the workout ids with a failed entry of the workout or one of its sets
// workoutIdsUsingExercise(exerciseId)         ids of the workouts with a set of the exercise (delete lock #19)
// startWorkout(plan, dayType)                 new running workout with the sets and exercises of the day of the plan (getPlan record),
//                                             returns it
// pauseWorkout(workout)                       pauses the running workout (mutated)
// resumeWorkout(workout)                      adds the pause to totalPausedMs and runs the workout again (mutated)
// finishWorkout(workout, status)              ends the workout as 'COMPLETED' or 'ABANDONED' (mutated), a running pause counts as pause
// patchWorkoutSet(set, fields)                changes weight, reps and/or completedAt of the set (mutated) and sends only them
// patchWorkoutExercise(workoutExercise, fields)
//                                             changes warmupCompletedAt of the workout exercise (mutated) and sends only it
// deleteWorkout(workout)                      removes the workout with its sets and exercises
//
// Set and workout exercise entries carry their workout as outbox parentId: the flush holds them behind the writes of the workout,
// and a workout is held while it or one of its sets or exercises has outbox entries (#23): the pull keeps its device state and
// the senders store an answer only while the sent entry is its only one.
import { icons } from '@schwarzentracker/ui-kit'
import { api } from '../api/client.js'
import { i18n } from '../i18n/index.js'
import { listExercises } from '../exercises/exerciseStore.js'
import { placeholders, queryRows, runStatements } from '../offline/database.js'
import { enqueue, listEntries, registerSender } from '../offline/outbox.js'
import { registerPull } from '../offline/sync.js'
import { registerEntryLabel } from '../outbox/entryLabels.js'
import { buildWorkoutExercises, buildWorkoutSets } from './workoutMetrics.js'
import { WORKOUT_STATUSES } from './workoutOptions.js'

// Outbox kinds with the icon of their entry in the "Nicht übertragen" list; entity of the workout kinds is the workout,
// of the set kind the set and of the workout exercise kind the workout exercise, both with the workout as parentId
const kindIcons = {
  workoutCreate: icons.tracker.workout,
  workoutPatch: icons.action.edit,
  workoutDelete: icons.action.delete,
  workoutSetPatch: icons.action.edit,
  workoutExercisePatch: icons.action.edit
}
const kinds = Object.keys(kindIcons)
const workoutColumns = ['id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs', 'updatedAt']
const setColumns = ['id', 'workoutId', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight',
  'targetMinReps', 'targetMaxReps', 'restSeconds', 'completedAt', 'updatedAt']
const workoutExerciseColumns = ['id', 'workoutId', 'exerciseId', 'warmupRestSeconds', 'warmupCompletedAt', 'updatedAt']
const workoutCreateFields = ['id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs']
const setCreateFields = ['id', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight',
  'targetMinReps', 'targetMaxReps', 'restSeconds', 'completedAt']
const workoutExerciseCreateFields = ['id', 'exerciseId', 'warmupRestSeconds']
const runningStatuses = [WORKOUT_STATUSES.inProgress, WORKOUT_STATUSES.paused]

const pick = (record, fields) => Object.fromEntries(fields.map(field => [field, record[field]]))

const insertStatement = (table, columns, record) => ({
  statement: `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${placeholders(columns)})`,
  values: columns.map(column => record[column])
})

const workoutRowStatement = workout => insertStatement('workouts', workoutColumns, workout)

const setStatement = set => insertStatement('workoutSets', setColumns, set)

const workoutExerciseStatement = workoutExercise => insertStatement('workoutExercises', workoutExerciseColumns, workoutExercise)

// Workout row, sets and workout exercises, replaced as a whole
const workoutStatements = workout => [
  workoutRowStatement(workout),
  { statement: 'DELETE FROM workoutSets WHERE workoutId = ?', values: [workout.id] },
  { statement: 'DELETE FROM workoutExercises WHERE workoutId = ?', values: [workout.id] },
  ...workout.sets.map(setStatement),
  ...workout.exercises.map(workoutExerciseStatement)
]

export async function listWorkouts () {
  return queryRows(`SELECT workouts.*, COUNT(workoutSets.id) AS setsTotal, COUNT(workoutSets.completedAt) AS setsDone
    FROM workouts LEFT JOIN workoutSets ON workoutSets.workoutId = workouts.id GROUP BY workouts.id ORDER BY workouts.startedAt DESC`)
}

export async function getWorkout (id) {
  const [row] = await queryRows('SELECT * FROM workouts WHERE id = ?', [id])
  if (row == null) {
    return null
  }
  const sets = await queryRows('SELECT * FROM workoutSets WHERE workoutId = ? ORDER BY sortOrder, id', [id])
  const workoutExercises = await queryRows('SELECT * FROM workoutExercises WHERE workoutId = ?', [id])
  const exercises = new Map((await listExercises()).map(exercise => [exercise.id, exercise]))
  return { ...row, sets: sets.map(set => ({ ...set, exercise: exercises.get(set.exerciseId) ?? null })), exercises: workoutExercises }
}

export async function getActiveWorkout () {
  const [row] = await queryRows(`SELECT id FROM workouts WHERE status IN (${placeholders(runningStatuses)}) ORDER BY startedAt DESC LIMIT 1`,
    runningStatuses)
  return row == null ? null : getWorkout(row.id)
}

export async function lastCompletedWorkoutOfPlan (planId) {
  const [row] = await queryRows('SELECT * FROM workouts WHERE planId = ? AND status = ? ORDER BY completedAt DESC LIMIT 1',
    [planId, WORKOUT_STATUSES.completed])
  return row ?? null
}

export function completedSetsOfExercises (exerciseIds, before) {
  return queryRows(`SELECT workoutSets.* FROM workoutSets JOIN workouts ON workouts.id = workoutSets.workoutId
    WHERE workouts.status = ? AND workouts.completedAt < ? AND workoutSets.completedAt IS NOT NULL
    AND workoutSets.exerciseId IN (${placeholders(exerciseIds)})
    ORDER BY workouts.completedAt DESC, workoutSets.sortOrder, workoutSets.id`, [WORKOUT_STATUSES.completed, before, ...exerciseIds])
}

export function completedSetsSince (since) {
  return queryRows(`SELECT workoutSets.*, workouts.completedAt AS workoutCompletedAt
    FROM workoutSets JOIN workouts ON workouts.id = workoutSets.workoutId
    WHERE workouts.status = ? AND workouts.completedAt >= ? AND workoutSets.completedAt IS NOT NULL
    ORDER BY workouts.completedAt, workoutSets.sortOrder, workoutSets.id`, [WORKOUT_STATUSES.completed, since])
}

export function completedWorkoutsSince (since) {
  return queryRows('SELECT * FROM workouts WHERE status = ? AND completedAt >= ? ORDER BY completedAt', [WORKOUT_STATUSES.completed, since])
}

export async function trainedExerciseIds () {
  const rows = await queryRows(`SELECT workoutSets.exerciseId FROM workoutSets JOIN workouts ON workouts.id = workoutSets.workoutId
    WHERE workouts.status = ? AND workoutSets.completedAt IS NOT NULL
    GROUP BY workoutSets.exerciseId ORDER BY MAX(workouts.completedAt) DESC`, [WORKOUT_STATUSES.completed])
  return rows.map(row => row.exerciseId)
}

export async function failedWorkoutIds () {
  const entries = await listEntries()
  return new Set(entries.filter(entry => entry.state === 'failed' && kinds.includes(entry.kind)).map(entry => entry.parentId ?? entry.entityId))
}

export async function workoutIdsUsingExercise (exerciseId) {
  const rows = await queryRows('SELECT DISTINCT workoutId FROM workoutSets WHERE exerciseId = ?', [exerciseId])
  return rows.map(row => row.workoutId)
}

export async function startWorkout (plan, dayType) {
  const id = crypto.randomUUID()
  const now = new Date().toISOString()
  const history = await completedSetsOfExercises(plan.exercises.map(planExercise => planExercise.exerciseId), now)
  const exercises = new Map(plan.exercises.map(planExercise => [planExercise.exerciseId, planExercise.exercise]))
  const workout = {
    id,
    planId: plan.id,
    planName: plan.name,
    dayType,
    status: WORKOUT_STATUSES.inProgress,
    startedAt: now,
    completedAt: null,
    pausedAt: null,
    totalPausedMs: 0,
    updatedAt: now,
    sets: buildWorkoutSets(plan.exercises, dayType, history).map(set => ({
      ...set, id: crypto.randomUUID(), workoutId: id, updatedAt: now, exercise: exercises.get(set.exerciseId)
    })),
    exercises: buildWorkoutExercises(plan.exercises, dayType).map(workoutExercise => ({
      ...workoutExercise, id: crypto.randomUUID(), workoutId: id, warmupCompletedAt: null, updatedAt: now
    }))
  }
  await runStatements(workoutStatements(workout))
  await enqueue({
    kind: 'workoutCreate',
    entityId: id,
    payload: {
      ...pick(workout, workoutCreateFields),
      sets: workout.sets.map(set => pick(set, setCreateFields)),
      exercises: workout.exercises.map(workoutExercise => pick(workoutExercise, workoutExerciseCreateFields))
    }
  })
  return workout
}

// Sets the fields and updatedAt on the mutated record (workout, set or workout exercise)
function applyFields (record, fields) {
  for (const [field, value] of Object.entries(fields)) {
    record[field] = value
  }
  record.updatedAt = new Date().toISOString()
}

async function patchWorkout (workout, fields) {
  applyFields(workout, fields)
  await runStatements([workoutRowStatement(workout)])
  await enqueue({ kind: 'workoutPatch', entityId: workout.id, payload: fields })
}

// A clock set back during the pause counts as no pause (the server refuses a negative totalPausedMs)
const pauseMsUntil = (workout, now) => Math.max(0, now.getTime() - new Date(workout.pausedAt).getTime())

export function pauseWorkout (workout) {
  return patchWorkout(workout, { status: WORKOUT_STATUSES.paused, pausedAt: new Date().toISOString() })
}

export function resumeWorkout (workout) {
  const now = new Date()
  return patchWorkout(workout, {
    status: WORKOUT_STATUSES.inProgress,
    pausedAt: null,
    totalPausedMs: workout.totalPausedMs + pauseMsUntil(workout, now)
  })
}

export function finishWorkout (workout, status) {
  const now = new Date()
  return patchWorkout(workout, {
    status,
    completedAt: now.toISOString(),
    pausedAt: null,
    totalPausedMs: workout.totalPausedMs + (workout.pausedAt == null ? 0 : pauseMsUntil(workout, now))
  })
}

export async function patchWorkoutSet (set, fields) {
  applyFields(set, fields)
  await runStatements([setStatement(set)])
  await enqueue({ kind: 'workoutSetPatch', entityId: set.id, parentId: set.workoutId, payload: fields })
}

export async function patchWorkoutExercise (workoutExercise, fields) {
  applyFields(workoutExercise, fields)
  await runStatements([workoutExerciseStatement(workoutExercise)])
  await enqueue({ kind: 'workoutExercisePatch', entityId: workoutExercise.id, parentId: workoutExercise.workoutId, payload: fields })
}

// The server deletes the sets and workout exercises with the workout, so their open writes are dropped; the plan name labels the entry
export async function deleteWorkout (workout) {
  await runStatements([
    { statement: 'DELETE FROM workoutSets WHERE workoutId = ?', values: [workout.id] },
    { statement: 'DELETE FROM workoutExercises WHERE workoutId = ?', values: [workout.id] },
    { statement: 'DELETE FROM workouts WHERE id = ?', values: [workout.id] },
    { statement: 'DELETE FROM outbox WHERE parentId = ?', values: [workout.id] }
  ])
  await enqueue({ kind: 'workoutDelete', entityId: workout.id, payload: { name: workout.planName } })
}

// The answer is stored only while the sent entry, unchanged, is the only outbox entry of the workout, its sets and its exercises:
// a later write (or one merged during the send) keeps its device values until it is sent itself (device wins)
const onlySentEntryOfWorkout = 'NOT EXISTS (SELECT 1 FROM outbox WHERE (entityId = ? OR parentId = ?) AND NOT (id = ? AND payload = ?))'
const sentEntryValues = (workoutId, entry) => [workoutId, workoutId, entry.id, JSON.stringify(entry.payload)]

// A row deleted on the device while its write was sent stays deleted
async function storeWorkout (entry, workout) {
  const [row] = await queryRows(`SELECT id FROM workouts WHERE id = ? AND ${onlySentEntryOfWorkout}`, [workout.id, ...sentEntryValues(workout.id, entry)])
  if (row != null) {
    await runStatements(workoutStatements(workout))
  }
}

// record is the answer for a set (table workoutSets) or a workout exercise (table workoutExercises)
async function storeWorkoutChild (entry, table, columns, record) {
  const [row] = await queryRows(`SELECT id FROM ${table} WHERE id = ? AND ${onlySentEntryOfWorkout}`, [record.id, ...sentEntryValues(record.workoutId, entry)])
  if (row != null) {
    await runStatements([insertStatement(table, columns, record)])
  }
}

registerSender('workoutCreate', async entry => storeWorkout(entry, (await api.post('/workouts', entry.payload)).data))

registerSender('workoutPatch', async entry => storeWorkout(entry, (await api.patch(`/workouts/${entry.entityId}`, entry.payload)).data))

// 404: the workout is gone already, e.g. the answer of an earlier send was lost
registerSender('workoutDelete', ({ entityId }) => api.delete(`/workouts/${entityId}`).catch((error) => {
  if (error.response?.status !== 404) {
    throw error
  }
}))

registerSender('workoutSetPatch', async entry =>
  storeWorkoutChild(entry, 'workoutSets', setColumns, (await api.patch(`/workouts/${entry.parentId}/sets/${entry.entityId}`, entry.payload)).data))

registerSender('workoutExercisePatch', async entry => storeWorkoutChild(entry, 'workoutExercises', workoutExerciseColumns,
  (await api.patch(`/workouts/${entry.parentId}/exercises/${entry.entityId}`, entry.payload)).data))

async function heldWorkoutIds () {
  const rows = await queryRows(`SELECT DISTINCT COALESCE(parentId, entityId) AS workoutId FROM outbox WHERE kind IN (${placeholders(kinds)})`, kinds)
  return rows.map(row => row.workoutId)
}

// Held workouts keep their row, all their sets and workout exercises and are not inserted again (#23, device wins). Sets whose
// exercise is not stored stay (history); the pages show them as unknown exercise. Registered after the exercises and plans pulls (main.js)
registerPull('workouts', async () => {
  const { data } = await api.get('/workouts/snapshot')
  const keep = await heldWorkoutIds()
  await runStatements([
    { statement: `DELETE FROM workoutSets WHERE workoutId NOT IN (${placeholders(keep)})`, values: keep },
    { statement: `DELETE FROM workoutExercises WHERE workoutId NOT IN (${placeholders(keep)})`, values: keep },
    { statement: `DELETE FROM workouts WHERE id NOT IN (${placeholders(keep)})`, values: keep },
    ...data.filter(workout => !keep.includes(workout.id)).flatMap(workoutStatements)
  ])
})

// Title from the stored row; after a local delete from the name of the delete entry
async function workoutTitle (entityId) {
  const [row] = await queryRows('SELECT planName FROM workouts WHERE id = ?', [entityId])
  return row?.planName ?? (await listEntries()).findLast(entry => entry.entityId === entityId && entry.payload.name != null).payload.name
}

// "<Übung> · Satz N"; set entries are dropped with their workout, so the set row is stored
async function setTitle (entityId) {
  const [row] = await queryRows(`SELECT workoutSets.setNumber, exercises.name FROM workoutSets
    LEFT JOIN exercises ON exercises.id = workoutSets.exerciseId WHERE workoutSets.id = ?`, [entityId])
  const { t } = i18n.global
  return t('unsent.titles.workoutSet', { exercise: row.name ?? t('workout.unknownExercise'), number: row.setNumber })
}

// Name of the exercise; workout exercise entries are dropped with their workout, so the row is stored
async function workoutExerciseTitle (entityId) {
  const [row] = await queryRows(`SELECT exercises.name FROM workoutExercises
    LEFT JOIN exercises ON exercises.id = workoutExercises.exerciseId WHERE workoutExercises.id = ?`, [entityId])
  return row.name ?? i18n.global.t('workout.unknownExercise')
}

const childTitles = { workoutSetPatch: setTitle, workoutExercisePatch: workoutExerciseTitle }

kinds.forEach(kind => registerEntryLabel(kind, async ({ entityId }) => ({
  domain: 'workouts',
  title: await (childTitles[kind] ?? workoutTitle)(entityId),
  action: `unsent.actions.${kind}`,
  icon: kindIcons[kind]
})))
