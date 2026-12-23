import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import ExerciseCreateSheet from '../../../src/components/exercises/exerciseCreateSheet.vue'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getExercise } from '../../../src/exercises/exerciseStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.querySelector(selector)

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const typeName = async (text) => {
  const input = query('[data-test="exercise-create-name"]')
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

const mountSheet = async () => {
  const { wrapper } = mountWithQuasar(ExerciseCreateSheet, { props: { modelValue: true }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('ExerciseCreateSheet', () => {
  it('requires name and category and creates nothing without them', async () => {
    const wrapper = await mountSheet()

    await click('[data-test="exercise-create-submit"]')

    expect(query('[data-test="exercise-create-name-error"]').textContent).toContain('Bitte gib einen Namen ein.')
    expect(query('[data-test="exercise-create-category-description"]').textContent).toContain('Bitte wähle eine Kategorie.')
    expect(wrapper.emitted('created')).toBe(undefined)
    expect(await listEntries()).toEqual([])
  })

  it('clears the message once the field is filled', async () => {
    await mountSheet()
    await click('[data-test="exercise-create-submit"]')

    await typeName('Ausfallschritte')

    expect(query('[data-test="exercise-create-name-error"]')).toBe(null)
  })

  it('stores the exercise, enqueues the create, closes and hands the record over', async () => {
    const wrapper = await mountSheet()

    await typeName('  Ausfallschritte ')
    await click('[data-test="exercise-create-category"]')
    await click('[data-test="exercise-create-category-option-COMPOUND"]')
    await click('[data-test="exercise-create-submit"]')

    const [exercise] = wrapper.emitted('created')[0]
    expect(await getExercise(exercise.id)).toMatchObject({ name: 'Ausfallschritte', category: 'COMPOUND', laterality: 'EITHER', isSystem: false })
    expect((await listEntries()).map(entry => entry.kind)).toEqual(['exerciseCreate'])
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('creates the exercise with the chosen laterality', async () => {
    const wrapper = await mountSheet()
    await typeName('Ausfallschritte')
    await click('[data-test="exercise-create-category"]')
    await click('[data-test="exercise-create-category-option-COMPOUND"]')
    await click('[data-test="exercise-create-laterality"]')
    await click('[data-test="exercise-create-laterality-option-UNILATERAL"]')
    await click('[data-test="exercise-create-submit"]')

    const [exercise] = wrapper.emitted('created')[0]
    expect(exercise.laterality).toBe('UNILATERAL')
    expect((await listEntries())[0].payload.laterality).toBe('UNILATERAL')
  })

  it('creates one exercise on a double tap', async () => {
    const wrapper = await mountSheet()
    await typeName('Ausfallschritte')
    await click('[data-test="exercise-create-category"]')
    await click('[data-test="exercise-create-category-option-COMPOUND"]')

    query('[data-test="exercise-create-submit"]').click()
    query('[data-test="exercise-create-submit"]').click()
    await flushPromises()

    expect(wrapper.emitted('created')).toHaveLength(1)
    expect((await listEntries()).map(entry => entry.kind)).toEqual(['exerciseCreate'])
  })
})
