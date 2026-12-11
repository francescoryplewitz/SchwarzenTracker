import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { UiToast, useUiToast } from '@schwarzentracker/ui-kit'
import planSnapshot from '../../fixtures/planSnapshot.json'
import PlanOrderList from '../../../src/components/plans/planOrderList.vue'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [, ownPlan] = planSnapshot
const [firstBench, ownCurls, secondBench] = ownPlan.exercises

// The toast is rendered once in the app frame; the host stands in for it.
// The transition stub removes a closed toast at once instead of after its leave transition
const Host = defineComponent({
  props: { plan: { type: Object, required: true }, sorting: { type: Boolean, default: true } },
  setup: props => () => [props.sorting && h(PlanOrderList, { plan: props.plan }), h(UiToast)]
})

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const numbers = () => [firstBench, ownCurls, secondBench].map(({ id }) => text(`[data-test="plan-order-row-${id}-number"]`))
const storedOrder = async () => (await getPlan(ownPlan.id)).exercises.map(({ id }) => id)
const orderPayloads = async () => (await listEntries()).filter(entry => entry.kind === 'planOrderPatch').map(entry => entry.payload.ids)

const press = async (id, key) => {
  query(`[data-test="plan-order-handle-${id}"]`).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await flushPromises()
}

const mountList = async () => {
  const plan = reactive(await getPlan(ownPlan.id))
  const { wrapper } = mountWithQuasar(Host, { props: { plan }, attachTo: document.body, global: { stubs: { transition: true } } })
  await flushPromises()
  return { plan, wrapper }
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  useUiToast().hide()
  await stopSync()
})

describe('PlanOrderList', () => {
  it('shows one numbered row per exercise with its day and a handle', async () => {
    await mountList()

    expect(text('[data-test="plan-order-caption"]')).toBe('3 Übungen')
    expect(numbers()).toEqual(['1', '2', '3'])
    expect(text(`[data-test="plan-order-row-${firstBench.id}"]`)).toContain('Tag A')
    expect(query(`[data-test="plan-order-handle-${firstBench.id}"]`).getAttribute('aria-label')).toBe('Ziehen zum Sortieren')
  })

  it('saves the new order of every drop with a toast', async () => {
    const { plan } = await mountList()

    await press(secondBench.id, 'ArrowUp')
    await press(secondBench.id, 'ArrowUp')

    expect(plan.exercises.map(({ id }) => id)).toEqual([secondBench.id, firstBench.id, ownCurls.id])
    expect(await storedOrder()).toEqual([secondBench.id, firstBench.id, ownCurls.id])
    expect(await orderPayloads()).toEqual([[secondBench.id, firstBench.id, ownCurls.id]])
    expect(text('[data-test="ui-toast-message"]')).toBe('Schrägbankdrücken (Langhantel) auf Platz 1')
    expect(text('[data-test="ui-toast-action"]')).toBe('Rückgängig')
  })

  it('restores and sends the order before the last drop on undo', async () => {
    const { plan } = await mountList()
    await press(firstBench.id, 'ArrowDown')
    await press(firstBench.id, 'ArrowDown')

    query('[data-test="ui-toast-action"]').click()
    await flushPromises()

    expect(plan.exercises.map(({ id }) => id)).toEqual([ownCurls.id, firstBench.id, secondBench.id])
    expect(await storedOrder()).toEqual([ownCurls.id, firstBench.id, secondBench.id])
    expect(await orderPayloads()).toEqual([[ownCurls.id, firstBench.id, secondBench.id]])
  })

  it('closes the undo toast when the list is left', async () => {
    const { wrapper } = await mountList()
    await press(firstBench.id, 'ArrowDown')
    expect(query('[data-test="ui-toast"]')).not.toBe(null)

    await wrapper.setProps({ sorting: false })
    await flushPromises()

    expect(query('[data-test="ui-toast"]')).toBe(null)
  })

  it('ignores a move beyond the list end', async () => {
    await mountList()

    await press(firstBench.id, 'ArrowUp')

    expect(await orderPayloads()).toEqual([])
    expect(query('[data-test="ui-toast"]')).toBe(null)
  })
})
