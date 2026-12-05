import { inject } from 'vue'
import { uiLocaleKey } from '../plugin.js'

const fractionDigits = decimals => decimals === undefined
  ? {}
  : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }

export function useUiFormat () {
  const locale = inject(uiLocaleKey)

  const formatNumber = (value, { decimals } = {}) => new Intl.NumberFormat(locale.value, fractionDigits(decimals)).format(value)

  const parseNumber = (text) => {
    const trimmed = text.trim()
    return trimmed === '' ? null : Number(trimmed.replace(',', '.'))
  }

  const formatDate = isoDate => new Intl.DateTimeFormat(locale.value, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(isoDate))

  // Fractional seconds round up, so a countdown shows 0:01 until it really ends
  const formatDuration = (seconds) => {
    const whole = Math.ceil(seconds)
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
  }

  return { formatNumber, parseNumber, formatDate, formatDuration }
}
