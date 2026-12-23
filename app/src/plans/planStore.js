// Plan domain: reads the local tables, writes locally and through the outbox, sends the writes and pulls the snapshot.
//
// Plan = { id, name, description, isSystem, createdById, isFavorite, updatedAt, exercises: PlanExercise[] } (server PlanRecord)
// PlanExercise = { id, planId, exerciseId, dayType, sortOrder, sets, minReps, maxReps, targetWeight, restSeconds, warmupRestSeconds, notes,
//                  unilateral, updatedAt, exercise } (server PlanExerciseRecord plus the local exercise record of exerciseStore;
//                  unilateral true/false counts only for an exercise with laterality 'EITHER', isUnilateral of planMetrics)
// listPlans()                              all plans with their exercises, sorted by name in the app language
// getPlan(id)                              one plan with its exercises in sortOrder, null when it is not stored
// failedPlanIds()                          Set of the plan ids with a failed entry of the plan or one of its plan exercises
// planIdsUsingExercise(exerciseId)         ids of the own plans that contain the exercise
// createPlan(fields)                       new own plan ({ name, description }) without exercises, returns the plan
// copyPlan(plan, name)                     own copy with all plan exercises (new ids), returns the plan
// patchPlan(plan, fields)                  changes name and/or description of the plan (mutated) and sends only them
// deletePlan(plan)                         removes the plan with its plan exercises
// setPlanFavorite(plan, isFavorite)
// reorderPlanExercises(plan, ids)          sorts plan.exercises by the ids and sends the order
// addPlanExercise(plan, exercise)          appends the exercise with the default targets to plan.exercises, returns the plan exercise
// patchPlanExercise(planExercise, fields)  changes the given targets of the plan exercise (mutated) and sends only them
// removePlanExercise(plan, planExercise)   removes the plan exercise from plan.exercises
//
// Plan exercise entries carry their plan as outbox parentId: the flush holds them behind the writes of the plan, and a plan is
// held while it or one of its plan exercises has outbox entries (#16): the pull keeps its device state and the senders store
// an answer only while the sent entry is its only one.
import { icons } from '@schwarzentracker/ui-kit'
import { api } from '../api/client.js'
import { i18n } from '../i18n/index.js'
import { listExercises } from '../exercises/exerciseStore.js'
import { placeholders, queryRows, runStatement, runStatements } from '../offline/database.js'
import { getValue } from '../offline/kvStore.js'
import { enqueue, listEntries, registerSender } from '../offline/outbox.js'
import { registerPull } from '../offline/sync.js'
import { registerEntryLabel } from '../outbox/entryLabels.js'

// Outbox kinds with the icon of their entry in the "Nicht übertragen" list; entity of the plan kinds is the plan,
// of the plan exercise kinds the plan exercise with the plan as parentId
const planKindIcons = {
  planCreate: icons.action.add,
  planPatch: icons.action.edit,
  planDelete: icons.action.delete,
  planFavoritePatch: icons.action.favorite,
  planOrderPatch: icons.action.reorder
}
const planExerciseKindIcons = {
  planExerciseCreate: icons.action.add,
  planExercisePatch: icons.action.edit,
  planExerciseDelete: icons.action.delete
}
const planKinds = Object.keys(planKindIcons)
const planExerciseKinds = Object.keys(planExerciseKindIcons)
const planColumns = ['id', 'name', 'description', 'isSystem', 'isFavorite', 'createdById', 'updatedAt']
const planExerciseColumns = ['id', 'planId', 'exerciseId', 'dayType', 'sortOrder', 'sets', 'minReps', 'maxReps', 'targetWeight',
  'restSeconds', 'warmupRestSeconds', 'notes', 'unilateral', 'updatedAt']
const planExerciseCreateFields = ['id', 'exerciseId', 'dayType', 'sortOrder', 'sets', 'minReps', 'maxReps', 'targetWeight',
  'restSeconds', 'warmupRestSeconds', 'notes', 'unilateral']
// Targets of an added exercise (#19); restSeconds null uses the rest of the exercise, warmupRestSeconds null the rest between two sets
const planExerciseDefaults = {
  dayType: 'BOTH', sets: 3, minReps: 8, maxReps: 12, targetWeight: null, restSeconds: null, warmupRestSeconds: null, notes: null, unilateral: false
}

const pick = (record, fields) => Object.fromEntries(fields.map(field => [field, record[field]]))

// SQLite holds true and false as 1 and 0
const insertStatement = (table, columns, record) => ({
  statement: `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${placeholders(columns)})`,
  values: columns.map(column => (typeof record[column] === 'boolean' ? Number(record[column]) : record[column]))
})

const planRowStatement = plan => insertStatement('plans', planColumns, plan)

const planExerciseStatement = planExercise => insertStatement('planExercises', planExerciseColumns, planExercise)

// Plan row and plan exercises, replaced as a whole
const planStatements = plan => [
  planRowStatement(plan),
  { statement: 'DELETE FROM planExercises WHERE planId = ?', values: [plan.id] },
  ...plan.exercises.map(planExerciseStatement)
]

async function loadPlans (where, values) {
  const rows = await queryRows(`SELECT * FROM plans ${where}`, values)
  const planExercises = await queryRows(`SELECT * FROM planExercises WHERE planId IN (SELECT id FROM plans ${where}) ORDER BY sortOrder, id`, values)
  const exercises = new Map((await listExercises()).map(exercise => [exercise.id, exercise]))
  return rows.map(row => ({
    ...row,
    isSystem: row.isSystem === 1,
    isFavorite: row.isFavorite === 1,
    exercises: planExercises.filter(planExercise => planExercise.planId === row.id)
      .map(planExercise => ({ ...planExercise, unilateral: planExercise.unilateral === 1, exercise: exercises.get(planExercise.exerciseId) }))
  }))
}

export async function listPlans () {
  const { compare } = new Intl.Collator(i18n.global.locale.value)
  return (await loadPlans('', [])).sort((a, b) => compare(a.name, b.name))
}

export async function getPlan (id) {
  const [plan] = await loadPlans('WHERE id = ?', [id])
  return plan ?? null
}

// Plan a write belongs to: the entity of the plan kinds, the parent of the plan exercise kinds
const planIdOf = entry => entry.parentId ?? entry.entityId

export async function failedPlanIds () {
  const entries = await listEntries()
  return new Set(entries.filter(entry => entry.state === 'failed' && [...planKinds, ...planExerciseKinds].includes(entry.kind)).map(planIdOf))
}

export async function planIdsUsingExercise (exerciseId) {
  const rows = await queryRows(`SELECT DISTINCT plans.id FROM plans JOIN planExercises ON planExercises.planId = plans.id
    WHERE plans.isSystem = 0 AND planExercises.exerciseId = ?`, [exerciseId])
  return rows.map(row => row.id)
}

// Stores and sends a new own plan; the plan exercises get new ids, so a copy never shares them with its source
async function storeNewPlan (fields, sourceExercises) {
  const me = await getValue('me')
  const id = crypto.randomUUID()
  const updatedAt = new Date().toISOString()
  const plan = {
    ...fields,
    id,
    isSystem: false,
    isFavorite: false,
    createdById: me.id,
    updatedAt,
    exercises: sourceExercises.map(planExercise => ({ ...planExercise, id: crypto.randomUUID(), planId: id, updatedAt }))
  }
  await runStatements(planStatements(plan))
  await enqueue({
    kind: 'planCreate',
    entityId: id,
    payload: { id, name: plan.name, description: plan.description, exercises: plan.exercises.map(planExercise => pick(planExercise, planExerciseCreateFields)) }
  })
  return plan
}

export function createPlan (fields) {
  return storeNewPlan({ description: null, ...fields }, [])
}

export function copyPlan (plan, name) {
  return storeNewPlan({ name, description: plan.description }, plan.exercises)
}

export async function patchPlan (plan, fields) {
  for (const [field, value] of Object.entries(fields)) {
    plan[field] = value
  }
  plan.updatedAt = new Date().toISOString()
  await runStatements([planRowStatement(plan)])
  await enqueue({ kind: 'planPatch', entityId: plan.id, payload: fields })
}

// The server deletes the plan exercises with the plan, so their open writes are dropped; the name labels the entry
export async function deletePlan (plan) {
  await runStatements([
    { statement: 'DELETE FROM planExercises WHERE planId = ?', values: [plan.id] },
    { statement: 'DELETE FROM plans WHERE id = ?', values: [plan.id] },
    { statement: 'DELETE FROM outbox WHERE parentId = ?', values: [plan.id] }
  ])
  await enqueue({ kind: 'planDelete', entityId: plan.id, payload: { name: plan.name } })
}

export async function setPlanFavorite (plan, isFavorite) {
  plan.isFavorite = isFavorite
  await runStatement('UPDATE plans SET isFavorite = ? WHERE id = ?', [Number(isFavorite), plan.id])
  await enqueue({ kind: 'planFavoritePatch', entityId: plan.id, payload: { isFavorite } })
}

// sortOrder follows the list position from 0, like the server stores it
export async function reorderPlanExercises (plan, ids) {
  plan.exercises.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
  plan.exercises.forEach((planExercise, index) => {
    planExercise.sortOrder = index
  })
  await runStatements(plan.exercises.map(planExercise => ({
    statement: 'UPDATE planExercises SET sortOrder = ? WHERE id = ?',
    values: [planExercise.sortOrder, planExercise.id]
  })))
  await enqueue({ kind: 'planOrderPatch', entityId: plan.id, payload: { ids } })
}

export async function addPlanExercise (plan, exercise) {
  const planExercise = {
    ...planExerciseDefaults,
    id: crypto.randomUUID(),
    planId: plan.id,
    exerciseId: exercise.id,
    sortOrder: Math.max(-1, ...plan.exercises.map(({ sortOrder }) => sortOrder)) + 1,
    updatedAt: new Date().toISOString(),
    exercise
  }
  plan.exercises.push(planExercise)
  await runStatements([planExerciseStatement(planExercise)])
  await enqueue({
    kind: 'planExerciseCreate',
    entityId: planExercise.id,
    parentId: plan.id,
    payload: pick(planExercise, planExerciseCreateFields)
  })
  return planExercise
}

export async function patchPlanExercise (planExercise, fields) {
  for (const [field, value] of Object.entries(fields)) {
    planExercise[field] = value
  }
  planExercise.updatedAt = new Date().toISOString()
  await runStatements([planExerciseStatement(planExercise)])
  await enqueue({ kind: 'planExercisePatch', entityId: planExercise.id, parentId: planExercise.planId, payload: fields })
}

export async function removePlanExercise (plan, planExercise) {
  plan.exercises.splice(plan.exercises.indexOf(planExercise), 1)
  await runStatement('DELETE FROM planExercises WHERE id = ?', [planExercise.id])
  await enqueue({
    kind: 'planExerciseDelete',
    entityId: planExercise.id,
    parentId: planExercise.planId,
    payload: { name: planExercise.exercise.name }
  })
}

// The answer is stored only while the sent entry, unchanged, is the only outbox entry of the plan and its plan exercises:
// a later write (or one merged during the send) keeps its device values until it is sent itself (device wins)
const onlySentEntryOfPlan = 'NOT EXISTS (SELECT 1 FROM outbox WHERE (entityId = ? OR parentId = ?) AND NOT (id = ? AND payload = ?))'
const sentEntryValues = (planId, entry) => [planId, planId, entry.id, JSON.stringify(entry.payload)]

// A row deleted on the device while its write was sent stays deleted
async function storePlan (entry, plan) {
  const [row] = await queryRows(`SELECT id FROM plans WHERE id = ? AND ${onlySentEntryOfPlan}`, [plan.id, ...sentEntryValues(plan.id, entry)])
  if (row != null) {
    await runStatements(planStatements(plan))
  }
}

async function storePlanExercise (entry, planExercise) {
  const [row] = await queryRows(`SELECT id FROM planExercises WHERE id = ? AND ${onlySentEntryOfPlan}`,
    [planExercise.id, ...sentEntryValues(planExercise.planId, entry)])
  if (row != null) {
    await runStatements([planExerciseStatement(planExercise)])
  }
}

// 404: the record is gone already, e.g. the answer of an earlier send was lost
async function deleteIgnoringNotFound (path) {
  await api.delete(path).catch((error) => {
    if (error.response?.status !== 404) {
      throw error
    }
  })
}

registerSender('planCreate', async entry => storePlan(entry, (await api.post('/plans', entry.payload)).data))

registerSender('planPatch', async entry => storePlan(entry, (await api.patch(`/plans/${entry.entityId}`, entry.payload)).data))

registerSender('planDelete', ({ entityId }) => deleteIgnoringNotFound(`/plans/${entityId}`))

registerSender('planFavoritePatch', async (entry) => {
  const { data } = await api.put(`/plans/${entry.entityId}/favorite`, entry.payload)
  await runStatement(`UPDATE plans SET isFavorite = ? WHERE id = ? AND ${onlySentEntryOfPlan}`,
    [Number(data.isFavorite), data.planId, ...sentEntryValues(data.planId, entry)])
})

registerSender('planOrderPatch', async (entry) => {
  const { data } = await api.put(`/plans/${entry.entityId}/exercise-order`, entry.payload)
  await runStatements(data.ids.map((id, sortOrder) => ({
    statement: `UPDATE planExercises SET sortOrder = ? WHERE id = ? AND ${onlySentEntryOfPlan}`,
    values: [sortOrder, id, ...sentEntryValues(data.planId, entry)]
  })))
})

registerSender('planExerciseCreate', async entry =>
  storePlanExercise(entry, (await api.post(`/plans/${entry.parentId}/exercises`, entry.payload)).data))

registerSender('planExercisePatch', async entry =>
  storePlanExercise(entry, (await api.patch(`/plans/${entry.parentId}/exercises/${entry.entityId}`, entry.payload)).data))

registerSender('planExerciseDelete', ({ entityId, parentId }) => deleteIgnoringNotFound(`/plans/${parentId}/exercises/${entityId}`))

async function heldPlanIds () {
  const kinds = [...planKinds, ...planExerciseKinds]
  const rows = await queryRows(`SELECT DISTINCT COALESCE(parentId, entityId) AS planId FROM outbox WHERE kind IN (${placeholders(kinds)})`, kinds)
  return rows.map(row => row.planId)
}

// A plan exercise whose exercise is not stored (e.g. its exerciseCreate was discarded) is removed with its entries (O-3).
// The exercises pull runs before: this module imports exerciseStore.js, which registers its pull first
const orphanPlanExercises = 'SELECT id FROM planExercises WHERE exerciseId NOT IN (SELECT id FROM exercises)'

// Held plans keep their row and all their plan exercises and are not inserted again (#16, device wins)
registerPull('plans', async () => {
  const { data } = await api.get('/plans/snapshot')
  const keep = await heldPlanIds()
  await runStatements([
    { statement: `DELETE FROM planExercises WHERE planId NOT IN (${placeholders(keep)})`, values: keep },
    { statement: `DELETE FROM plans WHERE id NOT IN (${placeholders(keep)})`, values: keep },
    ...data.filter(plan => !keep.includes(plan.id)).flatMap(planStatements),
    { statement: `DELETE FROM outbox WHERE entityId IN (${orphanPlanExercises})`, values: [] },
    { statement: `DELETE FROM planExercises WHERE id IN (${orphanPlanExercises})`, values: [] }
  ])
})

// Name of the newest entry of the entity that carries one (create and delete of a plan, delete of a plan exercise)
async function entryName (entityId) {
  return (await listEntries()).findLast(entry => entry.entityId === entityId && entry.payload.name != null).payload.name
}

// Title from the stored row; after a local delete from the entries
async function planTitle (entityId) {
  const [row] = await queryRows('SELECT name FROM plans WHERE id = ?', [entityId])
  return row?.name ?? entryName(entityId)
}

async function planExerciseTitle (entityId) {
  const [row] = await queryRows(`SELECT exercises.name FROM planExercises JOIN exercises ON exercises.id = planExercises.exerciseId
    WHERE planExercises.id = ?`, [entityId])
  return row?.name ?? entryName(entityId)
}

planKinds.forEach(kind => registerEntryLabel(kind, async ({ entityId }) => ({
  domain: 'plans', title: await planTitle(entityId), action: `unsent.actions.${kind}`, icon: planKindIcons[kind]
})))

planExerciseKinds.forEach(kind => registerEntryLabel(kind, async ({ entityId }) => ({
  domain: 'plans', title: await planExerciseTitle(entityId), action: `unsent.actions.${kind}`, icon: planExerciseKindIcons[kind]
})))
