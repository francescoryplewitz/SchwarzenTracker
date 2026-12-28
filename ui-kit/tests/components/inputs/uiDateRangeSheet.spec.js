import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { UiDateRangeSheet } from '../../../src/components/inputs/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const find = name => document.body.querySelector(`[data-test="ui-date-range-sheet-${name}"]`)
const text = name => find(name).textContent.trim()
const selectedDays = () => [...document.body.querySelectorAll('[aria-pressed="true"]')].map(day => day.textContent.trim())

const click = async (name) => {
  find(name).click()
  await flushPromises()
}

const mountSheet = async (props) => {
  const { wrapper, locale } = mountWithQuasar(UiDateRangeSheet, {
    attachTo: document.body,
    props: {
      modelValue: true,
      from: '2026-12-02',
      to: '2026-12-05',
      min: '2026-11-10',
      max: '2026-12-28',
      markedDates: ['2026-12-04'],
      title: 'Eigener Zeitraum',
      fromLabel: 'Von',
      toLabel: 'Bis',
      doneLabel: 'Fertig',
      closeLabel: 'Schließen',
      previousLabel: 'Voriger Monat',
      nextLabel: 'Nächster Monat',
      ...props
    }
  })
  await flushPromises()
  return { wrapper, locale }
}

describe('UiDateRangeSheet', () => {
  it('shows the range in the month of its last day, with the first day under its weekday and marked days', async () => {
    await mountSheet({ from: '2026-11-20' })

    expect(text('month')).toBe('Dezember 2026')
    expect(text('from')).toContain('20.11.2026')
    expect(text('to')).toContain('05.12.2026')
    // 1 December 2026 is a Tuesday
    expect(find('day-2026-12-01').style.gridColumnStart).toBe('2')
    expect(selectedDays()).toEqual(['1', '2', '3', '4', '5'])
    expect(find('day-2026-12-04').className).toContain('--marked')
    expect(find('day-2026-12-03').className).not.toContain('--marked')
    expect(find('day-2026-12-31')).not.toBe(null)
  })

  it.each([
    ['forwards', '2026-12-08', '2026-12-11'],
    ['backwards', '2026-12-11', '2026-12-08']
  ])('selects a range %s and hands it over with done', async (_, first, second) => {
    const { wrapper } = await mountSheet()

    await click(`day-${first}`)
    expect(text('to')).toContain('–')
    await click(`day-${second}`)
    expect(selectedDays()).toEqual(['8', '9', '10', '11'])
    expect(wrapper.emitted('select')).toBe(undefined)
    await click('done')

    expect(wrapper.emitted('select')).toEqual([[{ from: '2026-12-08', to: '2026-12-11' }]])
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('takes a single day after one tap', async () => {
    const { wrapper } = await mountSheet()

    await click('day-2026-12-08')
    await click('done')

    expect(wrapper.emitted('select')).toEqual([[{ from: '2026-12-08', to: '2026-12-08' }]])
  })

  it('moves between the months of min and max and blocks the days outside', async () => {
    await mountSheet()

    expect(find('next').disabled).toBe(true)
    expect(find('day-2026-12-28').disabled).toBe(false)
    expect(find('day-2026-12-29').disabled).toBe(true)

    await click('previous')

    expect(text('month')).toBe('November 2026')
    expect(find('previous').disabled).toBe(true)
    expect(find('day-2026-11-09').disabled).toBe(true)
    expect(find('day-2026-11-10').disabled).toBe(false)

    await click('next')
    expect(text('month')).toBe('Dezember 2026')
  })

  it('starts again with the given range when it opens', async () => {
    const { wrapper } = await mountSheet()
    await click('previous')
    await click('day-2026-11-12')

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(text('month')).toBe('Dezember 2026')
    expect(text('from')).toContain('02.12.2026')
    expect(text('to')).toContain('05.12.2026')
  })

  it('closes with the grip without a selection', async () => {
    const { wrapper } = await mountSheet()

    await click('close')

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(wrapper.emitted('select')).toBe(undefined)
  })

  it('names months and weekdays in the locale of the kit', async () => {
    const { locale } = await mountSheet()

    locale.value = 'en-US'
    await flushPromises()

    expect(text('month')).toBe('December 2026')
    expect(document.body.querySelector('.ui-date-range-sheet__weekday').textContent).toBe('Mon')
  })
})
