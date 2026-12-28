// Workout domain: reads the local tables, writes locally and through the outbox, sends the writes and pulls the snapshot.
// The device runs the whole workout (#1): ids, timestamps (device clock, ISO UTC), pause time and prefill are computed here.
//
// Workout = { id, planId, planName, dayType, status, startedAt, completedAt, pausedAt, totalPausedMs, updatedAt, sets: WorkoutSet[],
//             exercises: WorkoutExercise[] } (server WorkoutRecord)
// WorkoutSet = { id, workoutId, planExerciseId, exerciseId, setNumber, sortOrder, weight, reps, targetWeight, targetMinReps,
//                targetMaxReps, restSeconds, completedAt, unilateral, rightWeight, rightReps, leftCompletedAt, rightCompletedAt,
//                updatedAt, exercise } (server WorkoutSetRecord plus the local exercise record of exerciseStore, null when it is
//                not stored). unilateral (true/false): weight and reps are the left side, completedAt is set once both sides are
//                done; the four side fields of a bilateral set are null
// WorkoutExercise = { id, workoutId, exerciseId, warmupRestSeconds, warmupCompletedAt, updatedAt } (server WorkoutExerciseRecord):
//                   the warm-up of one exercise of the workout; workouts started before the warm-up was stored have none
// listWorkouts()                              all workouts without sets, with setsDone, setsTotal and muscleSets (muscle group →
//                                             completed sets), newest start first
// getWorkout(id)                              one workout with its sets in sortOrder (sets of an exercise that share one by
//                                             setNumber) and its exercises (in no particular order, exerciseGroups finds them
//                                             by exerciseId and orders exercises and sets), null when it is not stored
// getActiveWorkout()                          the running or paused workout (the newest one), null without one (#8)
// lastCompletedWorkoutOfPlan(planId)          newest completed workout of the plan without sets, null without one (#18)
// completedSetsOfExercises(exerciseIds, before)
//                                             completed sets of the exercises in completed workouts that ended before the ISO
//                                             timestamp, newest workout first, then in set order (prefill #2, records #29)
// completedSetsBetween(since, before)         completed sets of completed workouts that ended from since until before (ISO timestamps,
//                                             before excluded), with workoutCompletedAt, oldest workout first, then in set order
//                                             (statistics)
// completedWorkoutsBetween(since, before)     completed workouts without sets that ended in the same range, oldest first
// completedWorkoutTimes()                     completedAt of all completed workouts, oldest first
// trainedExerciseIds()                        ids of the exercises with a completed set in a completed workout, latest trained first
// finishedWorkoutCounts(since)                { total, recent } completed and abandoned workouts, recent: started at or after the ISO timestamp
// failedWorkoutIds()                          Set of the workout ids with a failed entry of the workout or one of its sets or exercises
// workoutIdsUsingExercise(exerciseId)         ids of the workouts with a set of the exercise (delete lock #19)
// startWorkout(plan, dayType)                 new running workout with the sets and exercises of the day of the plan (getPlan record),
//                                             returns it
// pauseWorkout(workout)                       pauses the running workout (mutated)
// resumeWorkout(workout)                      adds the pause to totalPausedMs and runs the workout again (mutated)
// finishWorkout(workout, status)              ends the workout as 'COMPLETED' or 'ABANDONED' (mutated), a running pause counts as pause
// patchWorkoutSet(set, fields)                changes values, checks and/or mode of the set (mutated) and sends only them
// toggleSetSide(set, side)                    checks or unchecks the 'left' or 'right' side of a unilateral set (mutated): the side
//                                             that completes the set also sets completedAt, unchecking one clears it
// setExerciseUnilateral(group, unilateral)    switches the sets of the group that are not started and not in that mode yet (mutated),
//                                             with the values of prefillSet, for a set number missing in the history those of
//                                             lastSetOfMode; returns the switched sets
// patchWorkoutExercise(workoutExercise, fields)
//                                             changes warmupCompletedAt of the workout exercise (mutated) and sends only it
// deleteWorkout(workout)                      removes the workout with its sets and exercises
//
// The structure of a workout changes on the loaded record: workout.sets (kept in sortOrder) and workout.exercises are mutated,
// groups of exerciseGroups are derived from them and computed again by the caller.
// addWorkoutSet(workout, group)               adds a set behind the last set of the exercise of the group (its values and its
//                                             sortOrder, so the exercise keeps its place when earlier sets are removed),
//                                             returns the set
// removeWorkoutSet(workout, set)              removes the set and numbers the other sets of its exercise 1…n; the caller keeps
//                                             one set per exercise (the server refuses to delete the last one). When the create
//                                             of the set was never sent, the creates of the sets added after it take the lower
//                                             number, so the server ends with the same numbers
// addWorkoutExercise(workout, exercise)       appends the exercise (exerciseStore record, not yet in the workout) with three sets
//                                             prefilled from the history, returns the workout exercise
// removeWorkoutExercise(workout, workoutExercise)
//                                             removes the workout exercise with its sets; the caller keeps one exercise per
//                                             workout (the server refuses to delete the last one)
// reorderWorkoutExercises(workout, ids)       orders the exercises by the ids of all workout exercises: sorts workout.sets by
//                                             exercise and set number and writes sortOrder 0…N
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
import {
  buildAddedExercise, buildAddedSet, buildWorkoutExercises, buildWorkoutSets, completedSetsPerMuscleGroup, isSetStarted, lastSetOfMode,
  prefillSet, renumberSets, reorderSets
} from './workoutMetrics.js'
import { WORKOUT_STATUSES, finishedStatuses } from './workoutOptions.js'

// Outbox kinds with the icon of their entry in the "Nicht übertragen" list; entity of the workout kinds is the workout,
// of the set kinds the set and of the workout exercise kinds the workout exercise, both with the workout as parentId
const kindIcons = {
  workoutCreate: icons.tracker.workout,
  workoutPatch: icons.action.edit,
  workoutDelete: icons.action.delete,
  workoutOrderPatch: icons.action.reorder,
  workoutSetCreate: icons.action.add,
  workoutSetPatch: icons.action.edit,
  workoutSetDelete: icons.action.delete,
  workoutExerciseCreate: icons.action.add,
  workoutExercisePatch: icons.action.edit,
  workoutExerciseDelete: icons.action.delete
}
const kinds = Object.keys(kindIcons)
const workoutColumns = ['id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs', 'updatedAt']
const setColumns = ['id', 'workoutId', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight',
  'targetMinReps', 'targetMaxReps', 'restSeconds', 'completedAt', 'unilateral', 'rightWeight', 'rightReps', 'leftCompletedAt',
  'rightCompletedAt', 'updatedAt']
const workoutExerciseColumns = ['id', 'workoutId', 'exerciseId', 'warmupRestSeconds', 'warmupCompletedAt', 'updatedAt']
const workoutCreateFields = ['id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs']
const setCreateFields = ['id', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight',
  'targetMinReps', 'targetMaxReps', 'restSeconds', 'completedAt', 'unilateral', 'rightWeight', 'rightReps', 'leftCompletedAt',
  'rightCompletedAt']
const workoutExerciseCreateFields = ['id', 'exerciseId', 'warmupRestSeconds']
const runningStatuses = [WORKOUT_STATUSES.inProgress, WORKOUT_STATUSES.paused]

const pick = (record, fields) => Object.fromEntries(fields.map(field => [field, record[field]]))

// SQLite holds true and false as 1 and 0
const insertStatement = (table, columns, record) => ({
  statement: `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${placeholders(columns)})`,
  values: columns.map(column => (typeof record[column] === 'boolean' ? Number(record[column]) : record[column]))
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

// Whole set rows with unilateral as true or false
async function querySets (statement, values) {
  return (await queryRows(statement, values)).map(row => ({ ...row, unilateral: row.unilateral === 1 }))
}

export async function listWorkouts () {
  const workouts = await queryRows(`SELECT workouts.*, COUNT(workoutSets.id) AS setsTotal, COUNT(workoutSets.completedAt) AS setsDone
    FROM workouts LEFT JOIN workoutSets ON workoutSets.workoutId = workouts.id GROUP BY workouts.id ORDER BY workouts.startedAt DESC`)
  const exercises = new Map((await listExercises()).map(exercise => [exercise.id, exercise]))
  const setsOfWorkout = new Map(workouts.map(workout => [workout.id, []]))
  for (const set of await queryRows('SELECT workoutId, exerciseId, completedAt FROM workoutSets')) {
    setsOfWorkout.get(set.workoutId).push({ ...set, exercise: exercises.get(set.exerciseId) })
  }
  return workouts.map(workout => ({ ...workout, muscleSets: completedSetsPerMuscleGroup(setsOfWorkout.get(workout.id)) }))
}

export async function getWorkout (id) {
  const [row] = await queryRows('SELECT * FROM workouts WHERE id = ?', [id])
  if (row == null) {
    return null
  }
  const sets = await querySets('SELECT * FROM workoutSets WHERE workoutId = ? ORDER BY sortOrder, setNumber, id', [id])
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
  return querySets(`SELECT workoutSets.* FROM workoutSets JOIN workouts ON workouts.id = workoutSets.workoutId
    WHERE workouts.status = ? AND workouts.completedAt < ? AND workoutSets.completedAt IS NOT NULL
    AND workoutSets.exerciseId IN (${placeholders(exerciseIds)})
    ORDER BY workouts.completedAt DESC, workoutSets.sortOrder, workoutSets.id`, [WORKOUT_STATUSES.completed, before, ...exerciseIds])
}

export function completedSetsBetween (since, before) {
  return querySets(`SELECT workoutSets.*, workouts.completedAt AS workoutCompletedAt
    FROM workoutSets JOIN workouts ON workouts.id = workoutSets.workoutId
    WHERE workouts.status = ? AND workouts.completedAt >= ? AND workouts.completedAt < ? AND workoutSets.completedAt IS NOT NULL
    ORDER BY workouts.completedAt, workoutSets.sortOrder, workoutSets.id`, [WORKOUT_STATUSES.completed, since, before])
}

export function completedWorkoutsBetween (since, before) {
  return queryRows('SELECT * FROM workouts WHERE status = ? AND completedAt >= ? AND completedAt < ? ORDER BY completedAt', [WORKOUT_STATUSES.completed, since, before])
}

export async function completedWorkoutTimes () {
  const rows = await queryRows('SELECT completedAt FROM workouts WHERE status = ? ORDER BY completedAt', [WORKOUT_STATUSES.completed])
  return rows.map(row => row.completedAt)
}

export async function finishedWorkoutCounts (since) {
  const [row] = await queryRows(`SELECT COUNT(*) AS total, COUNT(CASE WHEN startedAt >= ? THEN 1 END) AS recent
    FROM workouts WHERE status IN (?, ?)`, [since, ...finishedStatuses])
  return row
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

export function toggleSetSide (set, side) {
  const field = `${side}CompletedAt`
  const otherField = side === 'left' ? 'rightCompletedAt' : 'leftCompletedAt'
  const sideCompletedAt = set[field] == null ? new Date().toISOString() : null
  const completedAt = set[otherField] == null ? null : sideCompletedAt
  return patchWorkoutSet(set, { [field]: sideCompletedAt, ...(completedAt !== set.completedAt && { completedAt }) })
}

export async function setExerciseUnilateral (group, unilateral) {
  const history = await completedSetsOfExercises([group.exerciseId], new Date().toISOString())
  const fallback = lastSetOfMode(history, unilateral)
  const sets = group.sets.filter(set => !isSetStarted(set) && set.unilateral !== unilateral)
  for (const set of sets) {
    await patchWorkoutSet(set, { unilateral, ...prefillSet(set, unilateral, history, fallback) })
  }
  return sets
}

export async function patchWorkoutExercise (workoutExercise, fields) {
  applyFields(workoutExercise, fields)
  await runStatements([workoutExerciseStatement(workoutExercise)])
  await enqueue({ kind: 'workoutExercisePatch', entityId: workoutExercise.id, parentId: workoutExercise.workoutId, payload: fields })
}

const nextSortOrder = workout => Math.max(-1, ...workout.sets.map(set => set.sortOrder)) + 1

const newChild = (workout, fields, updatedAt) => ({ ...fields, id: crypto.randomUUID(), workoutId: workout.id, updatedAt })

export async function addWorkoutSet (workout, group) {
  const set = { ...newChild(workout, buildAddedSet(group), new Date().toISOString()), exercise: group.exercise }
  workout.sets.splice(workout.sets.indexOf(group.sets.at(-1)) + 1, 0, set)
  await runStatements([setStatement(set)])
  await enqueue({ kind: 'workoutSetCreate', entityId: set.id, parentId: workout.id, payload: pick(set, setCreateFields) })
  return set
}

const dropEntriesStatement = entityIds => ({ statement: `DELETE FROM outbox WHERE entityId IN (${placeholders(entityIds)})`, values: entityIds })

// The server never numbers around a set whose create is dropped here: the creates of the sets of the exercise that were added
// after it (later seq) counted it, so each takes the number below. Sets inside the create of an exercise need nothing: that
// create goes out with all its sets and the delete of the set follows it
const closeNumberGapStatement = (workout, set) => ({
  statement: `UPDATE outbox SET payload = json_set(payload, '$.setNumber', json_extract(payload, '$.setNumber') - 1)
    WHERE kind = 'workoutSetCreate' AND parentId = ? AND json_extract(payload, '$.exerciseId') = ?
    AND seq > (SELECT seq FROM outbox WHERE kind = 'workoutSetCreate' AND entityId = ?)`,
  values: [workout.id, set.exerciseId, set.id]
})

// The server numbers the other sets of the exercise the same way when it gets the delete; the open writes of the set are
// dropped, exercise name and set number label the entry
export async function removeWorkoutSet (workout, set) {
  const payload = { name: set.exercise?.name ?? null, setNumber: set.setNumber }
  workout.sets.splice(workout.sets.indexOf(set), 1)
  const others = workout.sets.filter(other => other.exerciseId === set.exerciseId).sort((a, b) => a.setNumber - b.setNumber)
  renumberSets(others)
  await runStatements([
    { statement: 'DELETE FROM workoutSets WHERE id = ?', values: [set.id] },
    ...others.map(setStatement),
    closeNumberGapStatement(workout, set),
    dropEntriesStatement([set.id])
  ])
  await enqueue({ kind: 'workoutSetDelete', entityId: set.id, parentId: workout.id, payload })
}

export async function addWorkoutExercise (workout, exercise) {
  const now = new Date().toISOString()
  const added = buildAddedExercise(exercise, await completedSetsOfExercises([exercise.id], now), nextSortOrder(workout))
  const workoutExercise = { ...newChild(workout, added.workoutExercise, now), warmupCompletedAt: null }
  const sets = added.sets.map(set => ({ ...newChild(workout, set, now), exercise }))
  workout.exercises.push(workoutExercise)
  workout.sets.push(...sets)
  await runStatements([workoutExerciseStatement(workoutExercise), ...sets.map(setStatement)])
  await enqueue({
    kind: 'workoutExerciseCreate',
    entityId: workoutExercise.id,
    parentId: workout.id,
    payload: { ...pick(workoutExercise, workoutExerciseCreateFields), sets: sets.map(set => pick(set, setCreateFields)) }
  })
  return workoutExercise
}

// The server deletes the sets with the workout exercise, so the open writes of both are dropped; the exercise name labels the entry
export async function removeWorkoutExercise (workout, workoutExercise) {
  const sets = workout.sets.filter(set => set.exerciseId === workoutExercise.exerciseId)
  workout.exercises.splice(workout.exercises.indexOf(workoutExercise), 1)
  sets.forEach(set => workout.sets.splice(workout.sets.indexOf(set), 1))
  await runStatements([
    { statement: 'DELETE FROM workoutSets WHERE workoutId = ? AND exerciseId = ?', values: [workout.id, workoutExercise.exerciseId] },
    { statement: 'DELETE FROM workoutExercises WHERE id = ?', values: [workoutExercise.id] },
    dropEntriesStatement([workoutExercise.id, ...sets.map(set => set.id)])
  ])
  await enqueue({
    kind: 'workoutExerciseDelete',
    entityId: workoutExercise.id,
    parentId: workout.id,
    payload: { name: sets[0].exercise?.name ?? null }
  })
}

// The server writes sortOrder of all sets by the same rule (reorderSets)
export async function reorderWorkoutExercises (workout, ids) {
  reorderSets(workout.sets, workout.exercises, ids)
  await runStatements(workout.sets.map(set => ({ statement: 'UPDATE workoutSets SET sortOrder = ? WHERE id = ?', values: [set.sortOrder, set.id] })))
  await enqueue({ kind: 'workoutOrderPatch', entityId: workout.id, payload: { ids } })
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

// 404: the record is gone already, e.g. the answer of an earlier send was lost or the create of the child was dropped
async function deleteIgnoringNotFound (path) {
  await api.delete(path).catch((error) => {
    if (error.response?.status !== 404) {
      throw error
    }
  })
}

registerSender('workoutDelete', ({ entityId }) => deleteIgnoringNotFound(`/workouts/${entityId}`))

registerSender('workoutOrderPatch', async entry =>
  storeWorkout(entry, (await api.put(`/workouts/${entry.entityId}/exercise-order`, entry.payload)).data))

// The creates of a set and of a workout exercise answer the whole workout
registerSender('workoutSetCreate', async entry => storeWorkout(entry, (await api.post(`/workouts/${entry.parentId}/sets`, entry.payload)).data))

registerSender('workoutSetDelete', ({ entityId, parentId }) => deleteIgnoringNotFound(`/workouts/${parentId}/sets/${entityId}`))

registerSender('workoutExerciseCreate', async entry =>
  storeWorkout(entry, (await api.post(`/workouts/${entry.parentId}/exercises`, entry.payload)).data))

registerSender('workoutExerciseDelete', ({ entityId, parentId }) => deleteIgnoringNotFound(`/workouts/${parentId}/exercises/${entityId}`))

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
async function workoutTitle ({ entityId }) {
  const [row] = await queryRows('SELECT planName FROM workouts WHERE id = ?', [entityId])
  return row?.planName ?? (await listEntries()).findLast(entry => entry.entityId === entityId && entry.payload.name != null).payload.name
}

const exerciseTitle = name => name ?? i18n.global.t('workout.unknownExercise')

// "<Übung> · Satz N"
const setTitle = (name, number) => i18n.global.t('unsent.titles.workoutSet', { exercise: exerciseTitle(name), number })

// Create and patch entries of a set are dropped with their workout, workout exercise or set, so the set row is stored
async function storedSetTitle ({ entityId }) {
  const [row] = await queryRows(`SELECT workoutSets.setNumber, exercises.name FROM workoutSets
    LEFT JOIN exercises ON exercises.id = workoutSets.exerciseId WHERE workoutSets.id = ?`, [entityId])
  return setTitle(row.name, row.setNumber)
}

// Create and patch entries of a workout exercise are dropped with their workout or workout exercise, so the row is stored
async function storedWorkoutExerciseTitle ({ entityId }) {
  const [row] = await queryRows(`SELECT exercises.name FROM workoutExercises
    LEFT JOIN exercises ON exercises.id = workoutExercises.exerciseId WHERE workoutExercises.id = ?`, [entityId])
  return exerciseTitle(row.name)
}

// The delete entries carry what the title needs, their rows are gone
const childTitles = {
  workoutSetCreate: storedSetTitle,
  workoutSetPatch: storedSetTitle,
  workoutSetDelete: ({ payload }) => setTitle(payload.name, payload.setNumber),
  workoutExerciseCreate: storedWorkoutExerciseTitle,
  workoutExercisePatch: storedWorkoutExerciseTitle,
  workoutExerciseDelete: ({ payload }) => exerciseTitle(payload.name)
}

kinds.forEach(kind => registerEntryLabel(kind, async entry => ({
  domain: 'workouts',
  title: await (childTitles[kind] ?? workoutTitle)(entry),
  action: `unsent.actions.${kind}`,
  icon: kindIcons[kind]
})))
