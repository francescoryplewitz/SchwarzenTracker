// Exercise domain: reads the local tables, writes locally and through the outbox, sends the writes and pulls the snapshot.
//
// Record = { id, name, description, muscleGroups: string[], category, equipment, videoUrl, recommendedRestSeconds,
//            isSystem, isFavorite, forkedFromId, createdById, updatedAt } (shape of the server ExerciseRecord)
// listExercises()                  all records, sorted by name in the app language
// getExercise(id)                  one record, null when it is not stored (e.g. deleted)
// failedExerciseIds()              Set of the exercise ids with a failed outbox entry
// createExercise(fields)           new own exercise with a device UUID, returns the record
// copyExercise(exercise)           own copy with forkedFromId, returns the record
// patchExercise(exercise, fields)  changes the given fields of the record (mutated) and sends only them
// deleteExercise(exercise)         removes the record
// setFavorite(exercise, isFavorite)
import { icons } from '@schwarzentracker/ui-kit'
import { api } from '../api/client.js'
import { i18n } from '../i18n/index.js'
import { placeholders, queryRows, runStatement, runStatements } from '../offline/database.js'
import { getValue } from '../offline/kvStore.js'
import { enqueue, listEntries, registerSender } from '../offline/outbox.js'
import { registerPull } from '../offline/sync.js'
import { registerEntryLabel } from '../outbox/entryLabels.js'

// Outbox kinds of the domain with the icon of their entry in the "Nicht übertragen" list
const kindIcons = {
  exerciseCreate: icons.action.add,
  exercisePatch: icons.action.edit,
  exerciseDelete: icons.action.delete,
  exerciseFavoritePatch: icons.action.favorite
}
const kinds = Object.keys(kindIcons)
const createFields = ['id', 'name', 'description', 'muscleGroups', 'category', 'equipment', 'videoUrl', 'recommendedRestSeconds', 'forkedFromId']

function toRecord (row, muscleGroups) {
  return { ...row, muscleGroups, isSystem: row.isSystem === 1, isFavorite: row.isFavorite === 1 }
}

// Muscle groups keep the order they were stored in (rowid)
async function loadRecords (where, values) {
  const rows = await queryRows(`SELECT * FROM exercises ${where}`, values)
  const groups = await queryRows(`SELECT exerciseId, muscleGroup FROM exerciseMuscleGroups
    WHERE exerciseId IN (SELECT id FROM exercises ${where}) ORDER BY rowid`, values)
  return rows.map(row => toRecord(row, groups.filter(group => group.exerciseId === row.id).map(group => group.muscleGroup)))
}

// Row and muscle groups of a record, replaced as a whole
function recordStatements (record) {
  return [
    {
      statement: `INSERT OR REPLACE INTO exercises (id, name, description, category, equipment, videoUrl, recommendedRestSeconds,
        isSystem, isFavorite, forkedFromId, createdById, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      values: [record.id, record.name, record.description, record.category, record.equipment, record.videoUrl, record.recommendedRestSeconds,
        Number(record.isSystem), Number(record.isFavorite), record.forkedFromId, record.createdById, record.updatedAt]
    },
    { statement: 'DELETE FROM exerciseMuscleGroups WHERE exerciseId = ?', values: [record.id] },
    ...record.muscleGroups.map(muscleGroup => ({
      statement: 'INSERT INTO exerciseMuscleGroups (exerciseId, muscleGroup) VALUES (?, ?)',
      values: [record.id, muscleGroup]
    }))
  ]
}

const deleteStatements = id => [
  { statement: 'DELETE FROM exerciseMuscleGroups WHERE exerciseId = ?', values: [id] },
  { statement: 'DELETE FROM exercises WHERE id = ?', values: [id] }
]

export async function listExercises () {
  const { compare } = new Intl.Collator(i18n.global.locale.value)
  return (await loadRecords('', [])).sort((a, b) => compare(a.name, b.name))
}

export async function getExercise (id) {
  const [record] = await loadRecords('WHERE id = ?', [id])
  return record ?? null
}

export async function failedExerciseIds () {
  const entries = await listEntries()
  return new Set(entries.filter(entry => entry.state === 'failed' && kinds.includes(entry.kind)).map(entry => entry.entityId))
}

export async function createExercise (fields) {
  const me = await getValue('me')
  const exercise = {
    description: '',
    muscleGroups: [],
    equipment: null,
    videoUrl: null,
    recommendedRestSeconds: null,
    forkedFromId: null,
    ...fields,
    id: crypto.randomUUID(),
    isSystem: false,
    isFavorite: false,
    createdById: me.id,
    updatedAt: new Date().toISOString()
  }
  await runStatements(recordStatements(exercise))
  await enqueue({ kind: 'exerciseCreate', entityId: exercise.id, payload: Object.fromEntries(createFields.map(field => [field, exercise[field]])) })
  return exercise
}

// createExercise replaces id, isSystem, isFavorite, createdById and updatedAt of the source
export function copyExercise (exercise) {
  return createExercise({ ...exercise, forkedFromId: exercise.id })
}

export async function patchExercise (exercise, fields) {
  for (const [field, value] of Object.entries(fields)) {
    exercise[field] = value
  }
  exercise.updatedAt = new Date().toISOString()
  await runStatements(recordStatements(exercise))
  await enqueue({ kind: 'exercisePatch', entityId: exercise.id, payload: fields })
}

// The name only labels the entry in the "Nicht übertragen" list, the row is gone by then
export async function deleteExercise (exercise) {
  await runStatements(deleteStatements(exercise.id))
  await enqueue({ kind: 'exerciseDelete', entityId: exercise.id, payload: { name: exercise.name } })
}

export async function setFavorite (exercise, isFavorite) {
  exercise.isFavorite = isFavorite
  await runStatement('UPDATE exercises SET isFavorite = ? WHERE id = ?', [Number(isFavorite), exercise.id])
  await enqueue({ kind: 'exerciseFavoritePatch', entityId: exercise.id, payload: { isFavorite } })
}

// The answer is stored only while the sent entry, unchanged, is the only outbox entry of the exercise: a later write
// (or one merged during the send) keeps its device values until it is sent itself (device wins)
const onlySentEntry = 'NOT EXISTS (SELECT 1 FROM outbox WHERE entityId = ? AND NOT (id = ? AND payload = ?))'
const sentEntryValues = entry => [entry.entityId, entry.id, JSON.stringify(entry.payload)]

// A row deleted on the device while its write was sent stays deleted
async function storeResponse (entry, record) {
  const [row] = await queryRows(`SELECT id FROM exercises WHERE id = ? AND ${onlySentEntry}`, [record.id, ...sentEntryValues(entry)])
  if (row != null) {
    await runStatements(recordStatements(record))
  }
}

registerSender('exerciseCreate', async entry => storeResponse(entry, (await api.post('/exercises', entry.payload)).data))

registerSender('exercisePatch', async entry => storeResponse(entry, (await api.patch(`/exercises/${entry.entityId}`, entry.payload)).data))

// 404: the exercise is gone already, e.g. the answer of an earlier send was lost
registerSender('exerciseDelete', async ({ entityId }) => {
  await api.delete(`/exercises/${entityId}`).catch((error) => {
    if (error.response?.status !== 404) {
      throw error
    }
  })
})

registerSender('exerciseFavoritePatch', async (entry) => {
  const { data } = await api.put(`/exercises/${entry.entityId}/favorite`, entry.payload)
  await runStatement(`UPDATE exercises SET isFavorite = ? WHERE id = ? AND ${onlySentEntry}`,
    [Number(data.isFavorite), data.exerciseId, ...sentEntryValues(entry)])
})

// Exercises with outbox entries keep their device state and are not inserted again (device wins)
registerPull('exercises', async ({ entityIdsWithOutbox }) => {
  const { data } = await api.get('/exercises/snapshot')
  const keep = await entityIdsWithOutbox(kinds)
  await runStatements([
    { statement: `DELETE FROM exerciseMuscleGroups WHERE exerciseId NOT IN (${placeholders(keep)})`, values: keep },
    { statement: `DELETE FROM exercises WHERE id NOT IN (${placeholders(keep)})`, values: keep },
    ...data.filter(record => !keep.includes(record.id)).flatMap(recordStatements)
  ])
})

// Title from the stored row; after a local delete from the name the newest entry of the exercise carries (create, patch, delete)
async function exerciseTitle (entityId) {
  const [row] = await queryRows('SELECT name FROM exercises WHERE id = ?', [entityId])
  return row?.name ?? (await listEntries()).findLast(entry => entry.entityId === entityId && entry.payload.name != null).payload.name
}

async function labelExerciseEntry ({ kind, entityId }) {
  return { domain: 'exercises', title: await exerciseTitle(entityId), action: `unsent.actions.${kind}`, icon: kindIcons[kind] }
}

kinds.forEach(kind => registerEntryLabel(kind, labelExerciseEntry))
