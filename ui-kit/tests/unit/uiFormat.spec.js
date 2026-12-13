import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'
import { useUiFormat } from '../../src/composables/useUiFormat.js'

// Renders every formatter result so the spec asserts on the DOM like a consumer would see it
const FormatProbe = defineComponent({
  name: 'FormatProbe',
  props: { run: { type: Function, required: true } },
  setup (props) {
    const format = useUiFormat()
    return () => h('span', { 'data-test': 'out' }, String(props.run(format)))
  }
})

const render = (run, locale = 'de-DE') => {
  const { wrapper, locale: localeRef } = mountWithQuasar(FormatProbe, { props: { run }, locale: ref(locale) })
  return { text: () => wrapper.get('[data-test="out"]').text(), localeRef }
}

describe('useUiFormat', () => {
  describe('formatNumber', () => {
    it('uses a comma for de-DE and a dot for en-US', () => {
      expect(render(f => f.formatNumber(82.5, { decimals: 1 })).text()).toBe('82,5')
      expect(render(f => f.formatNumber(82.5, { decimals: 1 }), 'en-US').text()).toBe('82.5')
    })

    it('pads to the requested decimals', () => {
      expect(render(f => f.formatNumber(80, { decimals: 2 })).text()).toBe('80,00')
    })

    it('keeps natural decimals without a decimals option', () => {
      expect(render(f => f.formatNumber(2.25)).text()).toBe('2,25')
      expect(render(f => f.formatNumber(1250), 'en-US').text()).toBe('1,250')
    })

    it('follows a locale switch reactively', async () => {
      const probe = render(f => f.formatNumber(2.5, { decimals: 1 }))
      probe.localeRef.value = 'en-US'
      await nextTick()
      expect(probe.text()).toBe('2.5')
    })
  })

  describe('parseNumber', () => {
    it('accepts comma and dot as decimal separator', () => {
      expect(render(f => f.parseNumber('82,5')).text()).toBe('82.5')
      expect(render(f => f.parseNumber(' 82.5 ')).text()).toBe('82.5')
    })

    it('returns null for blank input', () => {
      expect(render(f => f.parseNumber('  ')).text()).toBe('null')
    })

    it('returns NaN for text that is not a number', () => {
      expect(render(f => f.parseNumber('abc')).text()).toBe('NaN')
    })
  })

  describe('formatDate', () => {
    it('formats an ISO date per locale', () => {
      expect(render(f => f.formatDate('2026-12-05')).text()).toBe('05.12.2026')
      expect(render(f => f.formatDate('2026-12-05'), 'en-US').text()).toBe('12/05/2026')
    })
  })

  describe('formatDuration', () => {
    it('formats seconds as m:ss and mm:ss', () => {
      expect(render(f => f.formatDuration(90)).text()).toBe('1:30')
      expect(render(f => f.formatDuration(5)).text()).toBe('0:05')
      expect(render(f => f.formatDuration(605)).text()).toBe('10:05')
    })

    it('rounds fractional seconds up to whole seconds', () => {
      expect(render(f => f.formatDuration(83.4)).text()).toBe('1:24')
      expect(render(f => f.formatDuration(59.2)).text()).toBe('1:00')
    })
  })
})
