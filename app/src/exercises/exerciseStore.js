// Exercise domain: reads the local tables, writes locally and through the outbox, sends the writes and pulls the snapshot.
//
// Record = { id, name, description, summary, searchTerms: string[], muscleGroups: string[], primaryMuscles: string[],
//            secondaryMuscles: string[], category, equipment, laterality, videoUrl, recommendedRestSeconds, isSystem,
//            isFavorite, forkedFromId, createdById, executionFeedback, notes: Note[], updatedAt }
//            (shape of the server ExerciseRecord; executionFeedback 'POSITIVE' | 'NEGATIVE' | null of the user;
//            laterality 'BILATERAL' | 'UNILATERAL' | 'EITHER', a new exercise is 'EITHER';
//            summary, searchTerms, primaryMuscles and secondaryMuscles come from the exercise catalog, own exercises
//            and copies have none)
// Note = { id, exerciseId, note, createdAt, updatedAt } (server ExerciseNoteRecord), notes newest first
// listExercises()                  all records, sorted by name in the app language
// getExercise(id)                  one record, null when it is not stored (e.g. deleted)
// failedExerciseIds()              Set of the exercise ids with a failed entry of the exercise or one of its notes
// createExercise(fields)           new own exercise with a device UUID, returns the record
// copyExercise(exercise)           own copy with forkedFromId (without notes and feedback), returns the record
// patchExercise(exercise, fields)  changes the given fields of the record (mutated) and sends only them
// deleteExercise(exercise)         removes the record with its notes
// setFavorite(exercise, isFavorite)
// setExecutionFeedback(exercise, feedback)  stores 'POSITIVE' or 'NEGATIVE' (mutated)
// addExerciseNote(exercise, text)  new note with a device UUID and createdAt, put first into exercise.notes, returns the note
// patchExerciseNote(note, text)    changes the text of the note (mutated)
// deleteExerciseNote(note)         removes the stored note; a loaded list keeps it
//
// Notes are child records: their entries carry the exercise as outbox parentId, and an exercise is held while it or one
// of its notes has outbox entries: the pull keeps its device state and the senders store an answer only while the sent
// entry is the only one of the exercise.
import { icons } from '@schwarzentracker/ui-kit'
import { api } from '../api/client.js'
import { i18n } from '../i18n/index.js'
import { placeholders, queryRows, runStatement, runStatements } from '../offline/database.js'
import { getValue } from '../offline/kvStore.js'
import { enqueue, listEntries, registerSender } from '../offline/outbox.js'
import { registerPull } from '../offline/sync.js'
import { registerEntryLabel } from '../outbox/entryLabels.js'

// Outbox kinds of the domain with the icon of their entry in the "Nicht übertragen" list; entity of the exercise kinds is
// the exercise, of the note kinds the note with the exercise as parentId
const kindIcons = {
  exerciseCreate: icons.action.add,
  exercisePatch: icons.action.edit,
  exerciseDelete: icons.action.delete,
  exerciseFavoritePatch: icons.action.favorite,
  exerciseFeedbackPatch: icons.tracker.feedbackClean,
  exerciseNoteCreate: icons.data.note,
  exerciseNotePatch: icons.action.edit,
  exerciseNoteDelete: icons.action.delete
}
const kinds = Object.keys(kindIcons)
const noteColumns = ['id', 'exerciseId', 'note', 'createdAt', 'updatedAt']
const createFields = ['id', 'name', 'description', 'muscleGroups', 'category', 'equipment', 'laterality', 'videoUrl',
  'recommendedRestSeconds', 'forkedFromId']

const newestFirst = 'ORDER BY createdAt DESC, id'

const ofExercise = (list, exerciseId) => list.filter(item => item.exerciseId === exerciseId)

// Muscle groups keep the order they were stored in (rowid)
async function loadRecords (where, values) {
  const rows = await queryRows(`SELECT * FROM exercises ${where}`, values)
  const ids = `SELECT id FROM exercises ${where}`
  const groups = await queryRows(`SELECT exerciseId, muscleGroup FROM exerciseMuscleGroups WHERE exerciseId IN (${ids}) ORDER BY rowid`, values)
  const notes = await queryRows(`SELECT * FROM exerciseNotes WHERE exerciseId IN (${ids}) ${newestFirst}`, values)
  return rows.map(row => ({
    ...row,
    searchTerms: JSON.parse(row.searchTerms),
    primaryMuscles: JSON.parse(row.primaryMuscles),
    secondaryMuscles: JSON.parse(row.secondaryMuscles),
    muscleGroups: ofExercise(groups, row.id).map(group => group.muscleGroup),
    isSystem: row.isSystem === 1,
    isFavorite: row.isFavorite === 1,
    notes: ofExercise(notes, row.id)
  }))
}

// Row and muscle groups of a record, replaced as a whole
function recordStatements (record) {
  return [
    {
      statement: `INSERT OR REPLACE INTO exercises (id, name, description, category, equipment, laterality, videoUrl, recommendedRestSeconds,
        isSystem, isFavorite, forkedFromId, createdById, executionFeedback, updatedAt, summary, searchTerms, primaryMuscles, secondaryMuscles)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      values: [record.id, record.name, record.description, record.category, record.equipment, record.laterality, record.videoUrl, record.recommendedRestSeconds,
        Number(record.isSystem), Number(record.isFavorite), record.forkedFromId, record.createdById, record.executionFeedback, record.updatedAt,
        record.summary, JSON.stringify(record.searchTerms), JSON.stringify(record.primaryMuscles), JSON.stringify(record.secondaryMuscles)]
    },
    { statement: 'DELETE FROM exerciseMuscleGroups WHERE exerciseId = ?', values: [record.id] },
    ...record.muscleGroups.map(muscleGroup => ({
      statement: 'INSERT INTO exerciseMuscleGroups (exerciseId, muscleGroup) VALUES (?, ?)',
      values: [record.id, muscleGroup]
    }))
  ]
}

const noteStatement = note => ({
  statement: `INSERT OR REPLACE INTO exerciseNotes (${noteColumns.join(', ')}) VALUES (${placeholders(noteColumns)})`,
  values: noteColumns.map(column => note[column])
})

export async function listExercises () {
  const { compare } = new Intl.Collator(i18n.global.locale.value)
  return (await loadRecords('', [])).sort((a, b) => compare(a.name, b.name))
}

export async function getExercise (id) {
  const [record] = await loadRecords('WHERE id = ?', [id])
  return record ?? null
}

// Exercise a write belongs to: the entity of the exercise kinds, the parent of the note kinds
const exerciseIdOf = entry => entry.parentId ?? entry.entityId

export async function failedExerciseIds () {
  const entries = await listEntries()
  return new Set(entries.filter(entry => entry.state === 'failed' && kinds.includes(entry.kind)).map(exerciseIdOf))
}

export async function createExercise (fields) {
  const me = await getValue('me')
  const exercise = {
    description: '',
    muscleGroups: [],
    equipment: null,
    laterality: 'EITHER',
    videoUrl: null,
    recommendedRestSeconds: null,
    forkedFromId: null,
    ...fields,
    summary: '',
    searchTerms: [],
    primaryMuscles: [],
    secondaryMuscles: [],
    id: crypto.randomUUID(),
    isSystem: false,
    isFavorite: false,
    createdById: me.id,
    executionFeedback: null,
    notes: [],
    updatedAt: new Date().toISOString()
  }
  await runStatements(recordStatements(exercise))
  await enqueue({ kind: 'exerciseCreate', entityId: exercise.id, payload: Object.fromEntries(createFields.map(field => [field, exercise[field]])) })
  return exercise
}

// createExercise replaces the catalog fields, id, isSystem, isFavorite, createdById, executionFeedback, notes and updatedAt of the source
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

// The server deletes the notes with the exercise, so their open writes are dropped; the name labels the entry in the
// "Nicht übertragen" list, the row is gone by then
export async function deleteExercise (exercise) {
  await runStatements([
    { statement: 'DELETE FROM exerciseMuscleGroups WHERE exerciseId = ?', values: [exercise.id] },
    { statement: 'DELETE FROM exerciseNotes WHERE exerciseId = ?', values: [exercise.id] },
    { statement: 'DELETE FROM exercises WHERE id = ?', values: [exercise.id] },
    { statement: 'DELETE FROM outbox WHERE parentId = ?', values: [exercise.id] }
  ])
  await enqueue({ kind: 'exerciseDelete', entityId: exercise.id, payload: { name: exercise.name } })
}

export async function setFavorite (exercise, isFavorite) {
  exercise.isFavorite = isFavorite
  await runStatement('UPDATE exercises SET isFavorite = ? WHERE id = ?', [Number(isFavorite), exercise.id])
  await enqueue({ kind: 'exerciseFavoritePatch', entityId: exercise.id, payload: { isFavorite } })
}

export async function setExecutionFeedback (exercise, feedback) {
  exercise.executionFeedback = feedback
  await runStatement('UPDATE exercises SET executionFeedback = ? WHERE id = ?', [feedback, exercise.id])
  await enqueue({ kind: 'exerciseFeedbackPatch', entityId: exercise.id, payload: { feedback } })
}

// createdAt comes from the device, so "vor 3 Tagen" reads the same offline and online (#28)
export async function addExerciseNote (exercise, text) {
  const createdAt = new Date().toISOString()
  const note = { id: crypto.randomUUID(), exerciseId: exercise.id, note: text, createdAt, updatedAt: createdAt }
  exercise.notes.unshift(note)
  await runStatements([noteStatement(note)])
  await enqueue({ kind: 'exerciseNoteCreate', entityId: note.id, parentId: exercise.id, payload: { id: note.id, note: text, createdAt } })
  return note
}

export async function patchExerciseNote (note, text) {
  note.note = text
  note.updatedAt = new Date().toISOString()
  await runStatements([noteStatement(note)])
  await enqueue({ kind: 'exerciseNotePatch', entityId: note.id, parentId: note.exerciseId, payload: { note: text } })
}

export async function deleteExerciseNote (note) {
  await runStatement('DELETE FROM exerciseNotes WHERE id = ?', [note.id])
  await enqueue({ kind: 'exerciseNoteDelete', entityId: note.id, parentId: note.exerciseId, payload: {} })
}

// The answer is stored only while the sent entry, unchanged, is the only outbox entry of the exercise and its notes:
// a later write (or one merged during the send) keeps its device values until it is sent itself (device wins)
const onlySentEntry = 'NOT EXISTS (SELECT 1 FROM outbox WHERE (entityId = ? OR parentId = ?) AND NOT (id = ? AND payload = ?))'
const sentEntryValues = entry => [exerciseIdOf(entry), exerciseIdOf(entry), entry.id, JSON.stringify(entry.payload)]

// A row deleted on the device while its write was sent stays deleted; the notes of the answer are left to the pull
async function storeResponse (entry, record) {
  const [row] = await queryRows(`SELECT id FROM exercises WHERE id = ? AND ${onlySentEntry}`, [record.id, ...sentEntryValues(entry)])
  if (row != null) {
    await runStatements(recordStatements(record))
  }
}

async function storeNote (entry, note) {
  const [row] = await queryRows(`SELECT id FROM exerciseNotes WHERE id = ? AND ${onlySentEntry}`, [note.id, ...sentEntryValues(entry)])
  if (row != null) {
    await runStatements([noteStatement(note)])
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

registerSender('exerciseCreate', async entry => storeResponse(entry, (await api.post('/exercises', entry.payload)).data))

registerSender('exercisePatch', async entry => storeResponse(entry, (await api.patch(`/exercises/${entry.entityId}`, entry.payload)).data))

registerSender('exerciseDelete', ({ entityId }) => deleteIgnoringNotFound(`/exercises/${entityId}`))

registerSender('exerciseFavoritePatch', async (entry) => {
  const { data } = await api.put(`/exercises/${entry.entityId}/favorite`, entry.payload)
  await runStatement(`UPDATE exercises SET isFavorite = ? WHERE id = ? AND ${onlySentEntry}`,
    [Number(data.isFavorite), data.exerciseId, ...sentEntryValues(entry)])
})

registerSender('exerciseFeedbackPatch', async (entry) => {
  const { data } = await api.put(`/exercises/${entry.entityId}/execution-feedback`, entry.payload)
  await runStatement(`UPDATE exercises SET executionFeedback = ? WHERE id = ? AND ${onlySentEntry}`,
    [data.feedback, data.exerciseId, ...sentEntryValues(entry)])
})

registerSender('exerciseNoteCreate', async entry =>
  storeNote(entry, (await api.post(`/exercises/${entry.parentId}/notes`, entry.payload)).data))

registerSender('exerciseNotePatch', async entry =>
  storeNote(entry, (await api.patch(`/exercises/${entry.parentId}/notes/${entry.entityId}`, entry.payload)).data))

registerSender('exerciseNoteDelete', ({ entityId, parentId }) => deleteIgnoringNotFound(`/exercises/${parentId}/notes/${entityId}`))

async function heldExerciseIds () {
  const rows = await queryRows(`SELECT DISTINCT COALESCE(parentId, entityId) AS exerciseId FROM outbox WHERE kind IN (${placeholders(kinds)})`, kinds)
  return rows.map(row => row.exerciseId)
}

// Held exercises keep their row and all their notes and are not inserted again (device wins)
registerPull('exercises', async () => {
  const { data } = await api.get('/exercises/snapshot')
  const keep = await heldExerciseIds()
  await runStatements([
    { statement: `DELETE FROM exerciseMuscleGroups WHERE exerciseId NOT IN (${placeholders(keep)})`, values: keep },
    { statement: `DELETE FROM exerciseNotes WHERE exerciseId NOT IN (${placeholders(keep)})`, values: keep },
    { statement: `DELETE FROM exercises WHERE id NOT IN (${placeholders(keep)})`, values: keep },
    ...data.filter(record => !keep.includes(record.id)).flatMap(record => [...recordStatements(record), ...record.notes.map(noteStatement)])
  ])
})

// Title from the stored row; after a local delete from the name the newest entry of the exercise carries (create, patch, delete).
// Note entries exist only while their exercise is stored (deleteExercise drops them)
async function exerciseTitle (exerciseId) {
  const [row] = await queryRows('SELECT name FROM exercises WHERE id = ?', [exerciseId])
  return row?.name ?? (await listEntries()).findLast(entry => entry.entityId === exerciseId && entry.payload.name != null).payload.name
}

async function labelExerciseEntry (entry) {
  return { domain: 'exercises', title: await exerciseTitle(exerciseIdOf(entry)), action: `unsent.actions.${entry.kind}`, icon: kindIcons[entry.kind] }
}

kinds.forEach(kind => registerEntryLabel(kind, labelExerciseEntry))
