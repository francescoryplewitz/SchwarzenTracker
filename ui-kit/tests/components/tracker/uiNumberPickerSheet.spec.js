import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { UiNumberPickerSheet } from '../../../src/components/tracker/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.body.querySelector(selector)
const queryAll = selector => Array.from(document.body.querySelectorAll(selector))

const weight = { title: 'Gewicht', unitLabel: 'kg', min: 0, max: 300, step: 0.25, value: 82.5 }
const reps = { title: 'Wiederholungen', unitLabel: 'Wdh.', min: 0, max: 50, step: 1, value: 8 }

// Host page with real v-models, so the sheet opens and closes like in the app
const Host = defineComponent({
  name: 'PickerHost',
  components: { UiNumberPickerSheet },
  props: {
    config: { type: Object, required: true },
    hint: { type: String, default: undefined },
    // Optional picker props such as emptyLabel or range
    extra: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'commit'],
  setup (props) {
    return { value: ref(props.config.value), open: ref(false) }
  },
  template: `
    <button data-test="host-open" @click="open = true">Öffnen</button>
    <span data-test="host-value">{{ value }}</span>
    <span data-test="host-open-state">{{ open }}</span>
    <ui-number-picker-sheet
      v-model="value"
      v-model:open="open"
      :title="config.title"
      :unit-label="config.unitLabel"
      :min="config.min"
      :max="config.max"
      :step="config.step"
      :hint="hint"
      v-bind="extra"
      done-label="Fertig"
      close-label="Schließen"
      direct-input-hint="Wert direkt eingeben"
      integer-label="Ganze Zahl"
      fraction-label="Nachkommastellen"
      @update:model-value="$emit('update:modelValue', $event)"
      @commit="$emit('commit')"
    />
  `
})

const openPicker = async (config, options = {}) => {
  const { wrapper, locale } = mountWithQuasar(Host, { attachTo: document.body, props: { config, hint: options.hint, extra: options.extra }, locale: options.locale })
  await wrapper.find('[data-test="host-open"]').trigger('click')
  await vi.waitFor(() => expect(query('[data-test="ui-number-picker-sheet"]')).not.toBe(null))
  return { wrapper, locale }
}

const flush = () => new Promise(resolve => setTimeout(resolve))
const tick = async (wrapper) => {
  await wrapper.vm.$nextTick()
  await flush()
}

const click = async (wrapper, selector) => {
  query(selector).click()
  await tick(wrapper)
}

const keydown = async (wrapper, selector, key) => {
  query(selector).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await tick(wrapper)
}

const displayText = () => `${query('.ui-number-picker-sheet__number').textContent} ${query('[data-test="ui-number-picker-sheet-unit"]').textContent}`
const selected = wheel => query(`[data-test="ui-number-picker-sheet-${wheel}"] .ui-wheel__row--d0`).textContent.trim()

const typeValue = async (wrapper, text, finish = 'enter') => {
  await click(wrapper, '[data-test="ui-number-picker-sheet-display"]')
  const input = query('[data-test="ui-number-picker-sheet-input"]')
  input.value = text
  input.dispatchEvent(new Event('input'))
  if (finish === 'enter') {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  } else {
    input.blur()
  }
  await tick(wrapper)
}

describe('UiNumberPickerSheet', () => {
  describe('Rendering', () => {
    it('shows title, the formatted value with unit, hint and the done button', async () => {
      await openPicker(weight, { hint: 'Tippe auf den Wert, um ihn direkt einzugeben' })

      expect(query('[data-test="ui-number-picker-sheet-title"]').textContent.trim()).toBe('Gewicht')
      expect(displayText()).toBe('82,5 kg')
      const display = query('[data-test="ui-number-picker-sheet-display"]')
      expect(display.getAttribute('aria-label')).toBe('Wert direkt eingeben')
      expect(display.querySelector('.q-icon').classList).toContain(icons.action.edit)
      expect(query('[data-test="ui-number-picker-sheet-hint"]').textContent.trim()).toBe('Tippe auf den Wert, um ihn direkt einzugeben')
      expect(query('[data-test="ui-number-picker-sheet-done"]').textContent.trim()).toBe('Fertig')
      expect(query('[data-test="ui-number-picker-sheet-header-actions"] [data-test="ui-number-picker-sheet-done"]')).not.toBe(null)
      expect(query('[data-test="ui-number-picker-sheet-close"]')).toBe(null)
      expect(query('.ui-number-picker-sheet__band-unit').textContent.trim()).toBe('kg')
    })

    it('uses an integer and a decimal wheel when the step is below 1', async () => {
      await openPicker(weight)

      expect(queryAll('.ui-wheel').map(item => item.getAttribute('aria-label'))).toEqual(['Ganze Zahl', 'Nachkommastellen'])
      expect(selected('integer')).toBe('82')
      expect(selected('fraction')).toBe('50')
      expect(queryAll('[data-test="ui-number-picker-sheet-fraction-row"]').map(row => row.textContent.trim())).toEqual(['00', '25', '50', '75'])
      expect(query('.ui-number-picker-sheet__separator').textContent).toBe(',')
    })

    it('uses one wheel when the step is 1 or more and renders no hint without one', async () => {
      await openPicker(reps)

      expect(queryAll('.ui-wheel').map(item => item.getAttribute('aria-label'))).toEqual([reps.title])
      expect(selected('wheel')).toBe('8')
      expect(displayText()).toBe('8 Wdh.')
      expect(query('[data-test="ui-number-picker-sheet-hint"]')).toBe(null)
    })

    it('formats value, wheel and separator per locale', async () => {
      const { wrapper, locale } = await openPicker(weight)

      locale.value = 'en-US'
      await tick(wrapper)

      expect(displayText()).toBe('82.5 kg')
      expect(query('.ui-number-picker-sheet__separator').textContent).toBe('.')
    })

    it('formats single wheel rows with decimals', async () => {
      await openPicker({ ...reps, step: 2.5, value: 7.5 }, { locale: ref('en-US') })

      expect(selected('wheel')).toBe('7.5')
      expect(queryAll('[data-test="ui-number-picker-sheet-wheel-row"]').map(row => row.textContent.trim())).toEqual(['0', '2.5', '5', '7.5', '10', '12.5', '15'])
    })
  })

  describe('Wheels', () => {
    it('combines the integer and decimal wheel into the shown value', async () => {
      const { wrapper } = await openPicker(weight)

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-integer"]', 'ArrowDown')
      await keydown(wrapper, '[data-test="ui-number-picker-sheet-fraction"]', 'ArrowDown')

      expect(displayText()).toBe('83,75 kg')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('keeps the combined value within max', async () => {
      const { wrapper } = await openPicker({ ...weight, max: 83, value: 82.75 })

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-integer"]', 'ArrowDown')

      expect(displayText()).toBe('83 kg')
      expect(selected('fraction')).toBe('00')
    })

    it('updates the single wheel', async () => {
      const { wrapper } = await openPicker(reps)

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-wheel"]', 'ArrowUp')

      expect(displayText()).toBe('7 Wdh.')
    })
  })

  describe('Direct input', () => {
    it('opens a decimal text input with the current value', async () => {
      const { wrapper } = await openPicker(weight)

      await click(wrapper, '[data-test="ui-number-picker-sheet-display"]')

      const input = query('[data-test="ui-number-picker-sheet-input"]')
      expect(input.value).toBe('82,5')
      expect(input.getAttribute('inputmode')).toBe('decimal')
      expect(input.getAttribute('placeholder')).toBe('Wert direkt eingeben')
      expect(document.activeElement).toBe(input)
    })

    it('applies a comma value on Enter and the wheels follow', async () => {
      const { wrapper } = await openPicker(weight)

      await typeValue(wrapper, '90,25')

      expect(query('[data-test="ui-number-picker-sheet-input"]')).toBe(null)
      expect(displayText()).toBe('90,25 kg')
      expect(selected('integer')).toBe('90')
      expect(selected('fraction')).toBe('25')
    })

    it('applies a dot value on blur', async () => {
      const { wrapper } = await openPicker(weight)

      await typeValue(wrapper, '77.5', 'blur')

      expect(displayText()).toBe('77,5 kg')
    })

    it('snaps to the step and clamps to min and max', async () => {
      const { wrapper } = await openPicker(weight)

      await typeValue(wrapper, '82,4')
      expect(displayText()).toBe('82,5 kg')

      await typeValue(wrapper, '412')
      expect(displayText()).toBe('300 kg')

      await typeValue(wrapper, '-3')
      expect(displayText()).toBe('0 kg')
    })

    it('keeps the value for empty or invalid text', async () => {
      const { wrapper } = await openPicker(weight)

      await typeValue(wrapper, '')
      expect(displayText()).toBe('82,5 kg')

      await typeValue(wrapper, 'abc')
      expect(displayText()).toBe('82,5 kg')
    })
  })

  describe('Commit', () => {
    it('emits update and commit once on done and closes', async () => {
      const { wrapper } = await openPicker(weight)

      await typeValue(wrapper, '85')
      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toEqual([[85]])
      expect(wrapper.emitted('commit')).toEqual([[]])
      expect(wrapper.find('[data-test="host-value"]').text()).toBe('85')
      expect(wrapper.find('[data-test="host-open-state"]').text()).toBe('false')
    })

    it('commits without update when the value is unchanged', async () => {
      const { wrapper } = await openPicker(reps)

      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toEqual([[]])
    })

    it('emits nothing when closed without done and starts from the model again', async () => {
      const { wrapper } = await openPicker(weight)

      await typeValue(wrapper, '100')
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }))
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', keyCode: 27 }))
      await vi.waitFor(() => expect(wrapper.find('[data-test="host-open-state"]').text()).toBe('false'))

      expect(wrapper.find('[data-test="host-open-state"]').text()).toBe('false')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()

      await wrapper.find('[data-test="host-open"]').trigger('click')
      await vi.waitFor(() => expect(query('[data-test="ui-number-picker-sheet-display"]')).not.toBe(null))
      expect(displayText()).toBe('82,5 kg')
    })
  })

  describe('Empty value', () => {
    const emptyLabel = { emptyLabel: 'Kein Ziel' }

    it('renders no footer action without emptyLabel', async () => {
      await openPicker(weight)

      expect(query('[data-test="ui-number-picker-sheet-empty"]')).toBe(null)
    })

    it('commits null from the footer action and closes', async () => {
      const { wrapper } = await openPicker(weight, { extra: emptyLabel })

      expect(query('[data-test="ui-number-picker-sheet-footer"] [data-test="ui-number-picker-sheet-empty"]').textContent.trim()).toBe('Kein Ziel')
      await click(wrapper, '[data-test="ui-number-picker-sheet-empty"]')

      expect(wrapper.emitted('update:modelValue')).toEqual([[null]])
      expect(wrapper.emitted('commit')).toEqual([[]])
      expect(wrapper.find('[data-test="host-value"]').text()).toBe('')
      expect(wrapper.find('[data-test="host-open-state"]').text()).toBe('false')
    })

    it('starts the wheels at min for null and commits the chosen value on done', async () => {
      const { wrapper } = await openPicker({ ...reps, min: 1, value: null }, { extra: emptyLabel })

      expect(displayText()).toBe('1 Wdh.')
      await keydown(wrapper, '[data-test="ui-number-picker-sheet-wheel"]', 'ArrowDown')
      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toEqual([[2]])
    })

    it('closes without emitting when done is tapped on null without moving the wheels', async () => {
      const { wrapper } = await openPicker({ ...reps, min: 1, value: null }, { extra: emptyLabel })

      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
      expect(wrapper.find('[data-test="host-value"]').text()).toBe('')
      expect(wrapper.find('[data-test="host-open-state"]').text()).toBe('false')
    })

    it('starts the wheels at emptyStart for null and commits it after a typed value', async () => {
      const { wrapper } = await openPicker({ ...reps, min: 1, value: null }, { extra: { ...emptyLabel, emptyStart: 10 } })

      expect(displayText()).toBe('10 Wdh.')
      expect(selected('wheel')).toBe('10')
      await typeValue(wrapper, '10')
      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toEqual([[10]])
      expect(wrapper.emitted('commit')).toEqual([[]])
    })

    it('forgets a move after closing without done', async () => {
      const { wrapper } = await openPicker({ ...reps, value: null }, { extra: { ...emptyLabel, emptyStart: 5 } })

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-wheel"]', 'ArrowDown')
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }))
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', keyCode: 27 }))
      await vi.waitFor(() => expect(wrapper.find('[data-test="host-open-state"]').text()).toBe('false'))
      await wrapper.find('[data-test="host-open"]').trigger('click')
      await vi.waitFor(() => expect(query('[data-test="ui-number-picker-sheet-display"]')).not.toBe(null))

      expect(displayText()).toBe('5 Wdh.')
      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('commits without update when the value is already empty', async () => {
      const { wrapper } = await openPicker({ ...reps, value: null }, { extra: emptyLabel })

      await click(wrapper, '[data-test="ui-number-picker-sheet-empty"]')

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toEqual([[]])
    })
  })

  describe('Duration format', () => {
    const rest = { title: 'Pause', unitLabel: 'min', min: 0, max: 600, step: 15, value: 90 }
    const duration = { format: 'duration' }

    it('shows the value and the wheel rows as m:ss', async () => {
      await openPicker(rest, { extra: duration })

      expect(displayText()).toBe('1:30 min')
      expect(selected('wheel')).toBe('1:30')
      expect(queryAll('[data-test="ui-number-picker-sheet-wheel-row"]').map(row => row.textContent.trim())).toEqual(['0:45', '1:00', '1:15', '1:30', '1:45', '2:00', '2:15'])
    })

    it('takes m:ss in the direct input with a text keyboard and commits seconds', async () => {
      const { wrapper } = await openPicker(rest, { extra: duration })

      await click(wrapper, '[data-test="ui-number-picker-sheet-display"]')
      const input = query('[data-test="ui-number-picker-sheet-input"]')
      expect(input.value).toBe('1:30')
      expect(input.getAttribute('inputmode')).toBe('text')
      input.value = '2:10'
      input.dispatchEvent(new Event('input'))
      input.blur()
      await tick(wrapper)
      expect(displayText()).toBe('2:15 min')

      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toEqual([[135]])
    })

    it('reads a plain number as seconds and keeps the value for invalid m:ss', async () => {
      const { wrapper } = await openPicker(rest, { extra: duration })

      await typeValue(wrapper, '45')
      expect(displayText()).toBe('0:45 min')

      await typeValue(wrapper, 'x:10')
      expect(displayText()).toBe('0:45 min')
    })

    it('accepts only number and duration as format', () => {
      const { validator } = UiNumberPickerSheet.props.format

      expect(['number', 'duration'].map(validator)).toEqual([true, true])
      expect(validator('time')).toBe(false)
    })
  })

  describe('Range', () => {
    const range = { range: true, minLabel: 'Min', maxLabel: 'Max', rangeSeparator: 'bis' }
    const repRange = { ...reps, min: 1, value: [8, 12] }
    const rangeText = () => Array.from(query('[data-test="ui-number-picker-sheet-display"]').children).map(part => part.textContent).join(' ')

    it('shows both values, headings and two named wheels without direct input', async () => {
      await openPicker(repRange, { extra: range })

      expect(rangeText()).toBe('8 – 12 Wdh.')
      expect(query('[data-test="ui-number-picker-sheet-display"]').tagName).toBe('DIV')
      expect(queryAll('.ui-number-picker-sheet__heads span').map(head => head.textContent.trim())).toEqual(['Min', 'Max'])
      expect(queryAll('.ui-wheel').map(item => item.getAttribute('aria-label'))).toEqual(['Min', 'Max'])
      expect(query('.ui-number-picker-sheet__range-separator').textContent).toBe('bis')
      expect(selected('min')).toBe('8')
      expect(selected('max')).toBe('12')
      expect(query('.ui-number-picker-sheet__band-unit')).toBe(null)
    })

    it('pulls max along when min turns above it and min when max turns below it', async () => {
      const { wrapper } = await openPicker({ ...repRange, value: [10, 11] }, { extra: range })

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-min"]', 'ArrowDown')
      await keydown(wrapper, '[data-test="ui-number-picker-sheet-min"]', 'ArrowDown')
      expect(rangeText()).toBe('12 – 12 Wdh.')

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-max"]', 'ArrowUp')
      await keydown(wrapper, '[data-test="ui-number-picker-sheet-max"]', 'ArrowUp')
      expect(rangeText()).toBe('10 – 10 Wdh.')

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-max"]', 'ArrowDown')
      expect(rangeText()).toBe('10 – 11 Wdh.')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('commits [min, max] only on done', async () => {
      const { wrapper } = await openPicker(repRange, { extra: range })

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-min"]', 'ArrowUp')
      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toEqual([[[7, 12]]])
      expect(wrapper.emitted('commit')).toEqual([[]])
      expect(wrapper.find('[data-test="host-value"]').text()).toBe('[\n  7,\n  12\n]')
    })

    it('discards moved wheels when closed without done', async () => {
      const { wrapper } = await openPicker(repRange, { extra: range })

      await keydown(wrapper, '[data-test="ui-number-picker-sheet-min"]', 'ArrowUp')
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }))
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', keyCode: 27 }))
      await vi.waitFor(() => expect(wrapper.find('[data-test="host-open-state"]').text()).toBe('false'))

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()

      await wrapper.find('[data-test="host-open"]').trigger('click')
      await vi.waitFor(() => expect(query('[data-test="ui-number-picker-sheet-display"]')).not.toBe(null))
      expect(rangeText()).toBe('8 – 12 Wdh.')
    })

    it('commits without update when the range is unchanged', async () => {
      const { wrapper } = await openPicker(repRange, { extra: range })

      await click(wrapper, '[data-test="ui-number-picker-sheet-done"]')

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toEqual([[]])
    })
  })

  describe('Props', () => {
    it('accepts only steps that divide 1 below 1', () => {
      const { validator } = UiNumberPickerSheet.props.step

      expect([0.25, 0.5, 0.1, 1, 2.5].map(validator)).toEqual([true, true, true, true, true])
      expect(validator(0.3)).toBe(false)
    })
  })
})
