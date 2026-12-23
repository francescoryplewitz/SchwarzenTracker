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
  addExerciseNote, copyExercise, createExercise, deleteExercise, deleteExerciseNote, failedExerciseIds, getExercise,
  listExercises, patchExercise, patchExerciseNote, setExecutionFeedback, setFavorite
} from '../../src/exercises/exerciseStore.js'

// Stored notes of an exercise, newest first (also after the exercise is gone)
const storedNotes = exerciseId => queryRows('SELECT * FROM exerciseNotes WHERE exerciseId = ? ORDER BY createdAt DESC, id', [exerciseId])

const [systemExercise, ownExercise, otherSystemExercise] = exerciseSnapshot
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

// Records the requests to one endpoint; answers like the default handler unless a response is given
function recordRequests (method, path, response) {
  const requests = []
  server.use(http[method](apiUrl(path), async ({ request, params }) => {
    requests.push({ id: params.noteId ?? params.id, body: request.method === 'DELETE' ? null : await request.clone().json() })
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
const [newestNote, olderNote] = systemExercise.notes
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
        summary: '',
        searchTerms: [],
        muscleGroups: ['QUADS', 'GLUTES'],
        primaryMuscles: [],
        secondaryMuscles: [],
        category: 'COMPOUND',
        equipment: null,
        laterality: 'EITHER',
        videoUrl: null,
        recommendedRestSeconds: null,
        isSystem: false,
        isFavorite: false,
        forkedFromId: null,
        createdById: 1,
        executionFeedback: null,
        notes: [],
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
          laterality: 'EITHER',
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

    it('copies the editable fields without the catalog data and keeps the source as forkedFromId', async () => {
      const copy = await copyExercise(systemExercise)

      expect(copy.id).not.toBe(systemExercise.id)
      expect(await getExercise(copy.id)).toEqual({
        ...systemExercise,
        summary: '',
        searchTerms: [],
        primaryMuscles: [],
        secondaryMuscles: [],
        id: copy.id,
        isSystem: false,
        isFavorite: false,
        forkedFromId: systemExercise.id,
        createdById: 1,
        executionFeedback: null,
        notes: [],
        updatedAt: copy.updatedAt
      })
      expect((await listEntries())[0].payload).toMatchObject({ forkedFromId: systemExercise.id, name: systemExercise.name, laterality: 'BILATERAL' })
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

    it('stores and sends a changed laterality', async () => {
      const requests = recordRequests('patch', '/exercises/:id')
      await patchExercise(await getExercise(ownExercise.id), { laterality: 'UNILATERAL' })

      expect((await getExercise(ownExercise.id)).laterality).toBe('UNILATERAL')

      await syncWithoutPull()

      expect(requests).toEqual([{ id: ownExercise.id, body: { laterality: 'UNILATERAL' } }])
      expect((await getExercise(ownExercise.id)).laterality).toBe('UNILATERAL')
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

    it('removes the notes of the exercise and drops their open entries', async () => {
      const exercise = await getExercise(systemExercise.id)
      await addExerciseNote(exercise, 'Pause länger')
      await patchExerciseNote(exercise.notes[1], 'Griff enger')
      await setExecutionFeedback(exercise, 'NEGATIVE')

      await deleteExercise(exercise)

      expect(await storedNotes(systemExercise.id)).toEqual([])
      expect(await outboxEntries()).toEqual([
        { kind: 'exerciseFeedbackPatch', entityId: systemExercise.id, payload: { feedback: 'NEGATIVE' }, state: 'pending' },
        { kind: 'exerciseDelete', entityId: systemExercise.id, payload: { name: systemExercise.name }, state: 'pending' }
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

  describe('Execution feedback', () => {
    it('reads the feedback of the snapshot', async () => {
      expect((await getExercise(systemExercise.id)).executionFeedback).toBe('POSITIVE')
      expect((await getExercise(ownExercise.id)).executionFeedback).toBe(null)
    })

    it('stores the feedback and merges repeated changes into one entry', async () => {
      const exercise = await getExercise(ownExercise.id)

      await setExecutionFeedback(exercise, 'POSITIVE')
      await setExecutionFeedback(exercise, 'NEGATIVE')

      expect(exercise.executionFeedback).toBe('NEGATIVE')
      expect((await getExercise(ownExercise.id)).executionFeedback).toBe('NEGATIVE')
      expect(await outboxEntries()).toEqual([
        { kind: 'exerciseFeedbackPatch', entityId: ownExercise.id, payload: { feedback: 'NEGATIVE' }, state: 'pending' }
      ])
    })

    it('sends the feedback and stores the answer of the server', async () => {
      const requests = recordRequests('put', '/exercises/:id/execution-feedback',
        () => HttpResponse.json({ exerciseId: systemExercise.id, feedback: 'NEGATIVE' }))
      await setExecutionFeedback(await getExercise(systemExercise.id), 'NEGATIVE')

      await syncWithoutPull()

      expect(requests).toEqual([{ id: systemExercise.id, body: { feedback: 'NEGATIVE' } }])
      expect(await listEntries()).toEqual([])
      expect((await getExercise(systemExercise.id)).executionFeedback).toBe('NEGATIVE')
    })

    it('keeps the device feedback when the answer of an earlier patch arrives', async () => {
      server.use(http.put(apiUrl('/exercises/:id/execution-feedback'), () => new HttpResponse(null, { status: 503 })))
      const exercise = await getExercise(ownExercise.id)
      await patchExercise(exercise, { name: 'Hammer-Curls' })
      await setExecutionFeedback(exercise, 'NEGATIVE')

      await syncWithoutPull()

      expect(await getExercise(ownExercise.id)).toEqual(exercise)
      expect(await outboxEntries()).toEqual([
        { kind: 'exerciseFeedbackPatch', entityId: ownExercise.id, payload: { feedback: 'NEGATIVE' }, state: 'pending' }
      ])
    })
  })

  describe('Notes', () => {
    it('reads the notes of the snapshot newest first', async () => {
      expect(await storedNotes(systemExercise.id)).toEqual([newestNote, olderNote])
      expect((await getExercise(systemExercise.id)).notes).toEqual([newestNote, olderNote])
      expect(await storedNotes(ownExercise.id)).toEqual([])
    })

    it('adds a note with a device id and createdAt as child entry of the exercise', async () => {
      const exercise = await getExercise(systemExercise.id)

      const note = await addExerciseNote(exercise, 'Pause länger')

      expect(note).toEqual({ id: expect.stringMatching(uuidPattern), exerciseId: systemExercise.id, note: 'Pause länger', createdAt: note.createdAt, updatedAt: note.createdAt })
      expect(exercise.notes).toEqual([note, newestNote, olderNote])
      expect(await storedNotes(systemExercise.id)).toEqual([note, newestNote, olderNote])
      expect((await listEntries()).map(({ kind, entityId, parentId, payload }) => ({ kind, entityId, parentId, payload }))).toEqual([{
        kind: 'exerciseNoteCreate', entityId: note.id, parentId: systemExercise.id, payload: { id: note.id, note: 'Pause länger', createdAt: note.createdAt }
      }])
    })

    it('sends the new note and stores the answer of the server', async () => {
      const requests = recordRequests('post', '/exercises/:id/notes')
      const note = await addExerciseNote(await getExercise(systemExercise.id), 'Pause länger')

      await syncWithoutPull()

      expect(requests).toEqual([{ id: systemExercise.id, body: { id: note.id, note: 'Pause länger', createdAt: note.createdAt } }])
      expect(await listEntries()).toEqual([])
      expect((await storedNotes(systemExercise.id))[0]).toEqual({ ...note, updatedAt: serverUpdatedAt })
    })

    it('merges repeated changes of a note and sends them as one patch', async () => {
      const requests = recordRequests('patch', '/exercises/:id/notes/:noteId')
      const [note] = await storedNotes(systemExercise.id)
      await patchExerciseNote(note, 'Griff enger')
      await patchExerciseNote(note, 'Griff enger, Ellbogen tief')

      expect(await outboxEntries()).toEqual([
        { kind: 'exerciseNotePatch', entityId: newestNote.id, payload: { note: 'Griff enger, Ellbogen tief' }, state: 'pending' }
      ])
      expect((await storedNotes(systemExercise.id))[0]).toEqual(note)

      await syncWithoutPull()

      expect(requests).toEqual([{ id: newestNote.id, body: { note: 'Griff enger, Ellbogen tief' } }])
      expect((await storedNotes(systemExercise.id))[0]).toEqual({ ...newestNote, note: 'Griff enger, Ellbogen tief', updatedAt: serverUpdatedAt })
    })

    it('keeps the device text when a later patch of a sent note create waits', async () => {
      server.use(http.patch(apiUrl('/exercises/:id/notes/:noteId'), () => new HttpResponse(null, { status: 503 })))
      const note = await addExerciseNote(await getExercise(systemExercise.id), 'Pause länger')
      await patchExerciseNote(note, 'Pause viel länger')

      await syncWithoutPull()

      expect((await storedNotes(systemExercise.id))[0]).toEqual(note)
      expect(await outboxEntries()).toEqual([
        { kind: 'exerciseNotePatch', entityId: note.id, payload: { note: 'Pause viel länger' }, state: 'pending' }
      ])
    })

    it.each([
      ['204', () => new HttpResponse(null, { status: 204 })],
      ['404, the note is gone already', () => HttpResponse.json(apiErrors.exerciseNotFound, { status: 404 })]
    ])('deletes a note and treats %s as done', async (label, response) => {
      const requests = recordRequests('delete', '/exercises/:id/notes/:noteId', response)
      const [note] = await storedNotes(systemExercise.id)

      await deleteExerciseNote(note)

      expect(await storedNotes(systemExercise.id)).toEqual([olderNote])
      expect(await outboxEntries()).toEqual([{ kind: 'exerciseNoteDelete', entityId: newestNote.id, payload: {}, state: 'pending' }])

      await syncNow()

      expect(requests).toEqual([{ id: newestNote.id, body: null }])
      expect(await listEntries()).toEqual([])
    })

    it('marks the exercise when a note write failed', async () => {
      server.use(http.post(apiUrl('/exercises/:id/notes'), () => HttpResponse.json(apiErrors.exerciseValidationFailed, { status: 422 })))
      await addExerciseNote(await getExercise(ownExercise.id), ' ')

      await syncNow()

      expect(await failedExerciseIds()).toEqual(new Set([ownExercise.id]))
    })
  })

  describe('Pull', () => {
    it('replaces the stored exercises with the snapshot', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([{ ...systemExercise, name: 'Schrägbankdrücken' }])))

      await syncNow()

      expect(await listExercises()).toEqual([{ ...systemExercise, name: 'Schrägbankdrücken' }])
      expect(await queryRows('SELECT exerciseId FROM exerciseMuscleGroups GROUP BY exerciseId')).toEqual([{ exerciseId: systemExercise.id }])
    })

    it('replaces the stored notes and feedback with the snapshot', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([
        { ...systemExercise, executionFeedback: 'NEGATIVE', notes: [olderNote] },
        { ...ownExercise, notes: [{ ...newestNote, exerciseId: ownExercise.id }] }
      ])))

      await syncNow()

      expect((await getExercise(systemExercise.id)).executionFeedback).toBe('NEGATIVE')
      expect(await storedNotes(systemExercise.id)).toEqual([olderNote])
      expect(await storedNotes(ownExercise.id)).toEqual([{ ...newestNote, exerciseId: ownExercise.id }])
    })

    // Each write of a note or the feedback returns the device state of the exercise the pull must keep
    it.each([
      ['an unsent note create', 'post', '/exercises/:id/notes', 503, async (exercise) => {
        await addExerciseNote(exercise, 'Pause länger')
      }],
      ['a failed note patch', 'patch', '/exercises/:id/notes/:noteId', 422, async (exercise) => {
        await patchExerciseNote(exercise.notes[0], 'Griff enger')
      }],
      ['a pending note delete', 'delete', '/exercises/:id/notes/:noteId', 503, async (exercise) => {
        await deleteExerciseNote(exercise.notes.shift())
      }],
      ['a pending feedback', 'put', '/exercises/:id/execution-feedback', 503, async (exercise) => {
        await setExecutionFeedback(exercise, 'NEGATIVE')
      }]
    ])('keeps the exercise and all its notes with %s', async (label, method, path, status, write) => {
      server.use(
        http[method](apiUrl(path), () => HttpResponse.json(apiErrors.exerciseValidationFailed, { status })),
        http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([{ ...systemExercise, name: 'Schrägbankdrücken', executionFeedback: null, notes: [] }]))
      )
      const exercise = await getExercise(systemExercise.id)
      await write(exercise)

      await syncNow()

      expect(await getExercise(systemExercise.id)).toEqual(exercise)
      expect(await getExercise(ownExercise.id)).toBe(null)
      expect(await outboxEntries()).toHaveLength(1)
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

    it('labels the note and feedback entries with the name of their exercise', async () => {
      const exercise = await getExercise(systemExercise.id)
      await addExerciseNote(exercise, 'Pause länger')
      await patchExerciseNote(exercise.notes[1], 'Griff enger')
      await deleteExerciseNote(exercise.notes[2])
      await setExecutionFeedback(exercise, 'NEGATIVE')

      const labels = await Promise.all((await listEntries()).map(labelEntry))

      expect(labels).toEqual([
        { domain: 'exercises', title: systemExercise.name, action: 'unsent.actions.exerciseNoteCreate', icon: icons.data.note },
        { domain: 'exercises', title: systemExercise.name, action: 'unsent.actions.exerciseNotePatch', icon: icons.action.edit },
        { domain: 'exercises', title: systemExercise.name, action: 'unsent.actions.exerciseNoteDelete', icon: icons.action.delete },
        { domain: 'exercises', title: systemExercise.name, action: 'unsent.actions.exerciseFeedbackPatch', icon: icons.tracker.feedbackClean }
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
