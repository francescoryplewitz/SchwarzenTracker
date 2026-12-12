import { describe, expect, it } from 'vitest'
import { UiSetRow } from '../../../src/components/tracker/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const editProps = {
  number: 4,
  weightText: '82,5',
  weightUnit: 'kg',
  repsText: '6',
  repsUnit: 'Wdh.',
  targetLabel: 'Ziel',
  targetText: '6–8 × 80 kg',
  weightLabel: 'Gewicht Satz 4',
  repsLabel: 'Wiederholungen Satz 4',
  completeLabel: 'Satz 4 abhaken'
}

const mountRow = props => mountWithQuasar(UiSetRow, { props: { ...editProps, ...props } }).wrapper

describe('UiSetRow', () => {
  describe('Edit mode', () => {
    it('shows number, target, both values as entered buttons and an unchecked check', () => {
      const wrapper = mountRow()

      expect(wrapper.find('[data-test="ui-set-row-number"]').text()).toBe('4')
      expect(wrapper.find('[data-test="ui-set-row-target"]').text()).toBe('Ziel6–8 × 80 kg')
      expect(wrapper.find('.ui-set-row__target-label').text()).toBe('Ziel')
      const weight = wrapper.find('[data-test="ui-set-row-weight"]')
      const reps = wrapper.find('[data-test="ui-set-row-reps"]')
      expect(weight.text()).toBe('82,5kg')
      expect(weight.attributes('aria-label')).toBe('Gewicht Satz 4 82,5 kg')
      expect(reps.text()).toBe('6Wdh.')
      expect(reps.attributes('aria-label')).toBe('Wiederholungen Satz 4 6 Wdh.')
      expect(weight.classes()).not.toContain('ui-set-row__value--prefilled')
      expect(reps.classes()).not.toContain('ui-set-row__value--prefilled')
      const check = wrapper.find('[data-test="ui-set-row-toggle"]')
      expect(check.attributes('aria-label')).toBe('Satz 4 abhaken')
      expect(check.attributes('aria-pressed')).toBe('false')
      expect(check.find('.q-icon').classes()).toContain(icons.form.check)
      expect(wrapper.classes()).not.toContain('ui-set-row--complete')
      expect(wrapper.classes()).not.toContain('ui-set-row--missed')
    })

    it('marks prefilled values separately for weight and reps', () => {
      const wrapper = mountRow({ weightPrefilled: true })

      expect(wrapper.find('[data-test="ui-set-row-weight"]').classes()).toContain('ui-set-row__value--prefilled')
      expect(wrapper.find('[data-test="ui-set-row-reps"]').classes()).not.toContain('ui-set-row__value--prefilled')
    })

    it('shows the completed state with a pressed check', () => {
      const wrapper = mountRow({ complete: true })

      expect(wrapper.classes()).toContain('ui-set-row--complete')
      expect(wrapper.find('[data-test="ui-set-row-toggle"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.find('[data-test="ui-set-row-toggle"]').classes()).toContain('ui-set-row__check--on')
    })

    it('leaves the target column empty without a target', () => {
      const wrapper = mountRow({ targetText: undefined })

      expect(wrapper.find('[data-test="ui-set-row-target"]').text()).toBe('')
    })

    it('marks a missed set', () => {
      expect(mountRow({ missed: true }).classes()).toContain('ui-set-row--missed')
    })

    it('emits edit-weight, edit-reps and toggle', async () => {
      const wrapper = mountRow({ testId: 'set-4' })

      await wrapper.find('[data-test="set-4-weight"]').trigger('click')
      await wrapper.find('[data-test="set-4-reps"]').trigger('click')
      await wrapper.find('[data-test="set-4-toggle"]').trigger('click')

      expect(wrapper.emitted('edit-weight')).toHaveLength(1)
      expect(wrapper.emitted('edit-reps')).toHaveLength(1)
      expect(wrapper.emitted('toggle')).toEqual([[]])
    })
  })

  describe('Read-only mode', () => {
    const readonly = { number: 2, weightText: '82,5', weightUnit: 'kg', repsText: '8', repsUnit: 'Wdh.', readonly: true }

    it('shows a summary line without buttons', () => {
      const wrapper = mountRow(readonly)

      expect(wrapper.classes()).toContain('ui-set-row--readonly')
      expect(wrapper.find('[data-test="ui-set-row-number"]').text()).toBe('2.')
      expect(wrapper.find('[data-test="ui-set-row-main"]').text()).toBe('82,5 kg × 8')
      expect(wrapper.find('button').exists()).toBe(false)
      expect(wrapper.find('[data-test="ui-set-row-end"]').exists()).toBe(false)
    })

    it('highlights a record with trophy and label', () => {
      const wrapper = mountRow({ ...readonly, record: true, recordLabel: 'Bestleistung' })

      expect(wrapper.classes()).toContain('ui-set-row--record')
      const end = wrapper.find('[data-test="ui-set-row-end"]')
      expect(end.text()).toBe('Bestleistung')
      expect(end.find('.q-icon').classes()).toContain(icons.tracker.record)
    })

    it('strikes a missed set through with its label and no trophy', () => {
      const wrapper = mountRow({ ...readonly, missed: true, missedLabel: 'nicht erledigt' })

      expect(wrapper.classes()).toContain('ui-set-row--missed')
      const end = wrapper.find('[data-test="ui-set-row-end"]')
      expect(end.text()).toBe('nicht erledigt')
      expect(end.find('.q-icon').exists()).toBe(false)
    })
  })
})
