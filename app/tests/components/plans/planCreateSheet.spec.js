import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import PlanCreateSheet from '../../../src/components/plans/planCreateSheet.vue'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.querySelector(selector)

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const typeName = async (text) => {
  const input = query('[data-test="plan-create-name"]')
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

const mountSheet = async () => {
  const { wrapper } = mountWithQuasar(PlanCreateSheet, { props: { modelValue: true }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanCreateSheet', () => {
  it('requires a name and creates nothing without it', async () => {
    const wrapper = await mountSheet()

    await typeName('   ')
    await click('[data-test="plan-create-submit"]')

    expect(query('[data-test="plan-create-name-error"]').textContent).toContain('Bitte gib einen Namen ein.')
    expect(wrapper.emitted('created')).toBe(undefined)
    expect(await listEntries()).toEqual([])
  })

  it('clears the message once the name is typed', async () => {
    await mountSheet()
    await click('[data-test="plan-create-submit"]')

    await typeName('Ganzkörper')

    expect(query('[data-test="plan-create-name-error"]')).toBe(null)
  })

  it('stores the trimmed plan, enqueues the create, closes and hands the plan over', async () => {
    const wrapper = await mountSheet()

    await typeName('  Ganzkörper ')
    await click('[data-test="plan-create-submit"]')

    const [plan] = wrapper.emitted('created')[0]
    expect(await getPlan(plan.id)).toMatchObject({ name: 'Ganzkörper', description: null, isSystem: false, exercises: [] })
    expect((await listEntries()).map(entry => entry.kind)).toEqual(['planCreate'])
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(query('[data-test="plan-create-name"]').value).toBe('')
  })

  it('creates one plan on a double tap', async () => {
    const wrapper = await mountSheet()
    await typeName('Ganzkörper')

    query('[data-test="plan-create-submit"]').click()
    query('[data-test="plan-create-submit"]').click()
    await flushPromises()

    expect(wrapper.emitted('created')).toHaveLength(1)
    expect(await listEntries()).toHaveLength(1)
  })
})
