import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import planSnapshot from '../../fixtures/planSnapshot.json'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import PlanExercisePickerSheet from '../../../src/components/plans/planExercisePickerSheet.vue'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [, ownPlan, emptyPlan] = planSnapshot
const [benchPress, curls, legExtension] = exerciseSnapshot

const query = selector => document.querySelector(selector)
const rowLabels = () => Array.from(document.querySelectorAll('[data-test^="plan-picker-row-"][data-test$="-label"]')).map(label => label.textContent.trim())

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const search = async (text) => {
  const input = query('[data-test="plan-picker-search-input"]')
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

const mountSheet = async (plan) => {
  const { wrapper } = mountWithQuasar(PlanExercisePickerSheet, { props: { modelValue: true, plan }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanExercisePickerSheet', () => {
  it('lists all local exercises with their muscle groups', async () => {
    await mountSheet(await getPlan(emptyPlan.id))

    expect(rowLabels()).toEqual([legExtension.name, curls.name, benchPress.name])
    expect(query(`[data-test="plan-picker-row-${curls.id}-description"]`).textContent).toBe('Bizeps, Unterarme')
  })

  it('finds exercises by name and shows no matches', async () => {
    await mountSheet(await getPlan(emptyPlan.id))

    await search('curl')
    expect(rowLabels()).toEqual([curls.name])

    await search('Kreuzheben')
    expect(rowLabels()).toEqual([])
    expect(query('[data-test="plan-picker-empty"]').textContent).toContain('Keine Treffer')
  })

  it('offers the search only, without a filter button', async () => {
    await mountSheet(await getPlan(emptyPlan.id))

    expect(query('[data-test="plan-picker-search-input"]')).not.toBe(null)
    expect(query('[data-test="plan-picker-search-filter"]')).toBe(null)
  })

  it('adds the tapped exercise with the default targets at the end and hands it over', async () => {
    const plan = await getPlan(ownPlan.id)
    const wrapper = await mountSheet(plan)

    await click(`[data-test="plan-picker-row-${benchPress.id}"]`)

    const [planExercise] = wrapper.emitted('added')[0]
    expect(plan.exercises.at(-1)).toBe(planExercise)
    expect((await getPlan(ownPlan.id)).exercises.find(({ id }) => id === planExercise.id)).toMatchObject({
      planId: ownPlan.id, exerciseId: benchPress.id, dayType: 'BOTH', sortOrder: 3, sets: 3, minReps: 8, maxReps: 12, restSeconds: null
    })
    expect((await listEntries()).map(({ kind, entityId, parentId }) => ({ kind, entityId, parentId }))).toEqual([
      { kind: 'planExerciseCreate', entityId: planExercise.id, parentId: ownPlan.id }
    ])
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('adds one exercise on a double tap', async () => {
    const wrapper = await mountSheet(await getPlan(emptyPlan.id))

    query(`[data-test="plan-picker-row-${curls.id}"]`).click()
    query(`[data-test="plan-picker-row-${curls.id}"]`).click()
    await flushPromises()

    expect(wrapper.emitted('added')).toHaveLength(1)
    expect(await listEntries()).toHaveLength(1)
  })
})
