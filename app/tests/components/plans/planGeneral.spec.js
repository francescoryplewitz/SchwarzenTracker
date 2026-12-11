import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import planSnapshot from '../../fixtures/planSnapshot.json'
import PlanGeneral from '../../../src/components/plans/planGeneral.vue'
import { createAppRouter } from '../../../src/router.js'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [systemPlan, ownPlan] = planSnapshot

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload }))

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const type = async (selector, value) => {
  const input = query(selector)
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

const pressEnter = async (selector) => {
  query(selector).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  await flushPromises()
}

const mountGeneral = async (id) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(`/plans/${id}`)
  await router.isReady()
  const plan = reactive(await getPlan(id))
  mountWithQuasar(PlanGeneral, { router, props: { plan }, attachTo: document.body })
  await flushPromises()
  return plan
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanGeneral', () => {
  describe('System plan', () => {
    it('shows the full description as a wrapping second line, read-only', async () => {
      await mountGeneral(systemPlan.id)

      expect(text('[data-test="plan-field-description-label"]')).toBe('Beschreibung')
      expect(text('[data-test="plan-field-description-description"]')).toBe('Push-Plan nach Vorgabe.')
      expect(query('[data-test="plan-field-description-description"]').classList).toContain('ui-list-row__description--wrap')
      expect(query('[data-test="plan-field-description-value"]')).toBe(null)
      expect(query('[data-test="plan-field-description-chevron"]')).toBe(null)
      expect(query('[data-test="plan-field-name"]')).toBe(null)
    })

    it('shows the estimated duration with its formula', async () => {
      await mountGeneral(systemPlan.id)

      expect(text('[data-test="plan-field-duration-value"]')).toBe('ca. 12 min')
      expect(text('[data-test="plan-field-duration-description"]')).toBe('5 Sätze × 45 s + Pausen')
    })
  })

  describe('Own plan', () => {
    it('shows the name and a missing description as "–"', async () => {
      await mountGeneral(ownPlan.id)

      expect(text('[data-test="plan-field-name-value"]')).toBe('Oberkörper A/B')
      expect(text('[data-test="plan-field-description-description"]')).toBe('–')
      expect(query('[data-test="plan-field-description-chevron"]')).not.toBe(null)
    })

    it('saves the name on Enter', async () => {
      const plan = await mountGeneral(ownPlan.id)

      await click('[data-test="plan-field-name"]')
      await type('[data-test="plan-field-name-input"]', 'Oberkörper')
      await pressEnter('[data-test="plan-field-name-input"]')

      expect(plan.name).toBe('Oberkörper')
      expect(text('[data-test="plan-field-name-value"]')).toBe('Oberkörper')
      expect((await getPlan(ownPlan.id)).name).toBe('Oberkörper')
      expect(await outboxEntries()).toEqual([{ kind: 'planPatch', entityId: ownPlan.id, payload: { name: 'Oberkörper' } }])
    })

    it('keeps an empty name unsaved with a message', async () => {
      await mountGeneral(ownPlan.id)

      await click('[data-test="plan-field-name"]')
      await type('[data-test="plan-field-name-input"]', '')
      await pressEnter('[data-test="plan-field-name-input"]')

      expect(text('[data-test="plan-field-name-input-error"]')).toBe('Bitte gib einen Namen ein.')
      expect(await outboxEntries()).toEqual([])
    })

    it('saves the description when its sheet closes and shows it below the label', async () => {
      await mountGeneral(ownPlan.id)

      await click('[data-test="plan-field-description"]')
      await type('[data-test="plan-field-description-input"]', 'Zwei Tage im Wechsel')
      await click('[data-test="plan-field-description-sheet-close"]')

      expect(text('[data-test="plan-field-description-description"]')).toBe('Zwei Tage im Wechsel')
      expect(await outboxEntries()).toEqual([{ kind: 'planPatch', entityId: ownPlan.id, payload: { description: 'Zwei Tage im Wechsel' } }])
    })
  })
})
