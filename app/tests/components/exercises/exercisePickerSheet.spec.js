import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import ExercisePickerSheet from '../../../src/components/exercises/exercisePickerSheet.vue'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [benchPress, curls, legExtension] = exerciseSnapshot

const query = selector => document.querySelector(selector)
const rowLabels = () => Array.from(document.querySelectorAll('[data-test^="exercise-picker-row-"][data-test$="-label"]')).map(label => label.textContent.trim())

const search = async (text) => {
  const input = query('[data-test="exercise-picker-search-input"]')
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

const mountSheet = async (props = {}) => {
  const { wrapper } = mountWithQuasar(ExercisePickerSheet, { props: { modelValue: true, title: 'Übung hinzufügen', ...props }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('ExercisePickerSheet', () => {
  it('shows the given title and lists all local exercises with their muscle groups', async () => {
    await mountSheet()

    expect(query('[data-test="exercise-picker-sheet-title"]').textContent.trim()).toBe('Übung hinzufügen')
    expect(rowLabels()).toEqual([legExtension.name, curls.name, benchPress.name])
    expect(query(`[data-test="exercise-picker-row-${curls.id}-description"]`).textContent).toBe('Bizeps, Unterarme')
  })

  it('hides the excluded exercises', async () => {
    await mountSheet({ excludedIds: [curls.id, benchPress.id] })

    expect(rowLabels()).toEqual([legExtension.name])
  })

  it('finds exercises by search terms and by words in any order', async () => {
    await mountSheet()

    await search('incline bench')
    expect(rowLabels()).toEqual([benchPress.name])

    await search('langhantel schräg')
    expect(rowLabels()).toEqual([benchPress.name])
  })

  it('finds exercises by name and shows no matches', async () => {
    await mountSheet()

    await search('curl')
    expect(rowLabels()).toEqual([curls.name])

    await search('Kreuzheben')
    expect(rowLabels()).toEqual([])
    expect(query('[data-test="exercise-picker-empty"]').textContent).toContain('Keine Treffer')
    expect(query('[data-test="exercise-picker-empty"]').textContent).toContain('Keine Übung passt zu Deiner Suche.')
  })

  it('offers the search only, without a filter button', async () => {
    await mountSheet()

    expect(query('[data-test="exercise-picker-search-input"]')).not.toBe(null)
    expect(query('[data-test="exercise-picker-search-filter"]')).toBe(null)
  })

  it('hands the tapped exercise over, closes and writes nothing itself', async () => {
    const wrapper = await mountSheet()

    query(`[data-test="exercise-picker-row-${benchPress.id}"]`).click()
    await flushPromises()

    expect(wrapper.emitted('pick')).toHaveLength(1)
    expect(wrapper.emitted('pick')[0][0]).toMatchObject({ id: benchPress.id, name: benchPress.name })
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(await listEntries()).toEqual([])
  })

  it('hands over one exercise on a double tap and picks again after it was opened again', async () => {
    const wrapper = await mountSheet()

    query(`[data-test="exercise-picker-row-${curls.id}"]`).click()
    query(`[data-test="exercise-picker-row-${curls.id}"]`).click()
    await flushPromises()
    expect(wrapper.emitted('pick')).toHaveLength(1)

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    query(`[data-test="exercise-picker-row-${legExtension.id}"]`).click()
    await flushPromises()

    expect(wrapper.emitted('pick')).toHaveLength(2)
    expect(wrapper.emitted('pick')[1][0].id).toBe(legExtension.id)
  })
})
