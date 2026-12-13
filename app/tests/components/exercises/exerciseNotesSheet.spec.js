import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import ExerciseNotesSheet from '../../../src/components/exercises/exerciseNotesSheet.vue'
import '../../../src/session/currentUser.js'
import { getExercise } from '../../../src/exercises/exerciseStore.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [benchPress, curls] = exerciseSnapshot
const [newestNote, olderNote] = benchPress.notes
const now = new Date('2026-12-11T09:00:00.000Z')

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const noteTexts = () => [...document.querySelectorAll('[data-test^="exercise-note-"][data-test$="-description"]')].map(node => node.textContent.trim())
const noteEntries = async () => (await listEntries()).map(({ kind, parentId, payload }) => ({ kind, parentId, payload }))

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const type = async (value) => {
  const input = query('[data-test="exercise-notes-input"]')
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

// Quasar reports the blur from focusout after a timer tick, so the focus really moves in and out
const blur = async () => {
  const input = query('[data-test="exercise-notes-input"]')
  input.focus()
  input.blur()
  await new Promise(resolve => setTimeout(resolve))
  await flushPromises()
}

const selectMenu = async (noteId, key) => {
  await click(`[data-test="exercise-note-${noteId}-menu-trigger"]`)
  await click(`[data-test="exercise-note-${noteId}-menu-item-${key}"]`)
}

const mountSheet = async (id) => {
  const exercise = reactive(await getExercise(id))
  const { wrapper } = mountWithQuasar(ExerciseNotesSheet, { props: { modelValue: true, exercise }, attachTo: document.body })
  await flushPromises()
  return { exercise, wrapper }
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(now)
  await syncNow()
})

afterEach(async () => {
  await stopSync()
  vi.useRealTimers()
})

describe('ExerciseNotesSheet', () => {
  it('shows the history newest first with relative and full dates', async () => {
    await mountSheet(benchPress.id)

    expect(text('[data-test="exercise-notes-title"]')).toBe(`Notizen · ${benchPress.name}`)
    expect(noteTexts()).toEqual([newestNote.note, olderNote.note])
    expect(text(`[data-test="exercise-note-${newestNote.id}-label"]`)).toBe('vor 5 Tagen')
    expect(text(`[data-test="exercise-note-${olderNote.id}-label"]`)).toBe('02.12.2026')
  })

  it('adds a note on commit and puts it first', async () => {
    const { exercise } = await mountSheet(curls.id)

    await type('  Ellbogen fixieren  ')
    await blur()

    expect(noteTexts()).toEqual(['Ellbogen fixieren'])
    expect(text(`[data-test="exercise-note-${exercise.notes[0].id}-label"]`)).toBe('heute')
    expect(await noteEntries()).toEqual([
      { kind: 'exerciseNoteCreate', parentId: curls.id, payload: { id: exercise.notes[0].id, note: 'Ellbogen fixieren', createdAt: now.toISOString() } }
    ])
    expect(query('[data-test="exercise-notes-input"]').value).toBe('')
  })

  it('saves nothing for an empty text', async () => {
    await mountSheet(curls.id)

    await type('   ')
    await blur()

    expect(await noteEntries()).toEqual([])
  })

  it('saves a started note when the sheet closes', async () => {
    const { wrapper } = await mountSheet(curls.id)

    await type('Langsam ablassen')
    await click('[data-test="exercise-notes-close"]')

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect((await getExercise(curls.id)).notes.map(note => note.note)).toEqual(['Langsam ablassen'])
  })

  it('edits a note from its menu', async () => {
    await mountSheet(benchPress.id)

    await selectMenu(olderNote.id, 'edit')
    expect(query('[data-test="exercise-notes-input"]').value).toBe(olderNote.note)
    await type('Schulter ist wieder gut')
    await blur()

    expect(noteTexts()).toEqual([newestNote.note, 'Schulter ist wieder gut'])
    expect(await noteEntries()).toEqual([{ kind: 'exerciseNotePatch', parentId: benchPress.id, payload: { note: 'Schulter ist wieder gut' } }])
  })

  it('deletes a note after the confirmation', async () => {
    await mountSheet(benchPress.id)

    await selectMenu(newestNote.id, 'delete')
    expect(text('[data-test="exercise-note-delete-title"]')).toBe('Notiz löschen?')
    await click('[data-test="exercise-note-delete-confirm"]')

    expect(noteTexts()).toEqual([olderNote.note])
    expect((await getExercise(benchPress.id)).notes.map(note => note.id)).toEqual([olderNote.id])
    expect(await noteEntries()).toEqual([{ kind: 'exerciseNoteDelete', parentId: benchPress.id, payload: {} }])
  })

  it('ends the edit when the edited note is deleted, so no patch follows', async () => {
    await mountSheet(benchPress.id)

    await selectMenu(olderNote.id, 'edit')
    await type('Schulter ist wieder gut')
    await selectMenu(olderNote.id, 'delete')
    await click('[data-test="exercise-note-delete-confirm"]')
    await blur()

    expect(query('[data-test="exercise-notes-input"]').value).toBe('')
    expect(noteTexts()).toEqual([newestNote.note])
    expect(await noteEntries()).toEqual([{ kind: 'exerciseNoteDelete', parentId: benchPress.id, payload: {} }])
  })
})
