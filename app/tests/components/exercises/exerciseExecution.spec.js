import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import ExerciseExecution from '../../../src/components/exercises/exerciseExecution.vue'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { createExercise, getExercise } from '../../../src/exercises/exerciseStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [systemExercise, ownExercise] = exerciseSnapshot

const query = selector => document.querySelector(selector)
const steps = wrapper => wrapper.findAll('[data-test^="exercise-execution-step-"][data-test$="-description"]').map(step => step.text())

const mountExecution = async (exercise, props = {}) => {
  const { wrapper } = mountWithQuasar(ExerciseExecution, { props: { exercise: reactive(exercise), ...props }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('ExerciseExecution', () => {
  it('numbers the lines of the description without the typed numbering', async () => {
    const wrapper = await mountExecution(await getExercise(systemExercise.id))

    expect(steps(wrapper)).toEqual([
      'Lege die Hantel auf Schulterhöhe ab',
      'Senke die Stange kontrolliert zur oberen Brust',
      'Drücke die Stange explosiv nach oben',
      'Halte die Schulterblätter stabil'
    ])
    expect(wrapper.find('[data-test="exercise-execution-step-4-label"]').text()).toBe('Schritt 4')
    expect(wrapper.find('[data-test="exercise-execution-step-1"]').element.tagName).toBe('DIV')
    expect(wrapper.find('[data-test="exercise-execution-edit"]').exists()).toBe(false)
  })

  it('hides the group for a system exercise without description', async () => {
    const wrapper = await mountExecution({ ...systemExercise, description: '' })

    expect(wrapper.find('[data-test="exercise-execution"]').exists()).toBe(false)
  })

  it('invites to describe the steps of an own exercise without description', async () => {
    const wrapper = await mountExecution(await getExercise(ownExercise.id))

    expect(steps(wrapper)).toEqual([])
    expect(wrapper.find('[data-test="exercise-execution-edit-description"]').text()).toBe('Noch keine Schritte beschrieben')
  })

  it('shows only the steps of an own exercise when it is read only', async () => {
    const exercise = await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND', description: 'Mache einen großen Schritt' })
    const wrapper = await mountExecution(exercise, { readonly: true })

    expect(steps(wrapper)).toEqual(['Mache einen großen Schritt'])
    expect(wrapper.find('[data-test="exercise-execution-edit"]').exists()).toBe(false)
  })

  it('hides the group of an own exercise without description when it is read only', async () => {
    const wrapper = await mountExecution(await getExercise(ownExercise.id), { readonly: true })

    expect(wrapper.find('[data-test="exercise-execution"]').exists()).toBe(false)
  })

  it('saves the edited description when the sheet closes', async () => {
    const exercise = await createExercise({ name: 'Ausfallschritte', category: 'COMPOUND' })
    const wrapper = await mountExecution(exercise)

    await wrapper.find('[data-test="exercise-execution-edit"]').trigger('click')
    await flushPromises()
    const input = query('[data-test="exercise-execution-input"]')
    input.value = 'Mache einen großen Schritt\nSenke das hintere Knie'
    input.dispatchEvent(new Event('input'))
    query('[data-test="exercise-execution-sheet-close"]').click()
    await flushPromises()

    expect(steps(wrapper)).toEqual(['Mache einen großen Schritt', 'Senke das hintere Knie'])
    expect((await getExercise(exercise.id)).description).toBe('Mache einen großen Schritt\nSenke das hintere Knie')
    expect((await listEntries()).map(entry => entry.kind)).toEqual(['exerciseCreate', 'exercisePatch'])
  })
})
