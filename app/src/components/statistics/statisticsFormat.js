// Texts of the statistics page: days, periods and the axis of the weekly or monthly bars
import { kitLocale } from '../../i18n/index.js'
import { isMonthly, isoWeekNumber } from '../../statistics/statisticsPeriod.js'

const format = (date, options) => new Intl.DateTimeFormat(kitLocale.value, options).format(date)
const localDate = day => new Date(`${day}T00:00:00`)

// Workout date: "09.12." in German, "12/09" in English
export const dayLabel = date => format(new Date(date), { day: '2-digit', month: '2-digit' })

export const dayText = date => format(new Date(date), { day: '2-digit', month: '2-digit', year: 'numeric' })

// "02.12.–20.12." with a year only where it is not clear: "29.12.25–28.12." across years, "02.03.–05.04.25" for a past
// one; short enough beside page title and search
export function rangeText ({ from, to }, today) {
  const text = (day, reference) => format(localDate(day), {
    day: '2-digit', month: '2-digit', ...(day.slice(0, 4) !== reference.slice(0, 4) && { year: '2-digit' })
  })
  return `${text(from, to)}–${text(to, today)}`
}

// Points of statisticsMetrics.js per week or month as BarChart bars
export function periodBars (t, points, period) {
  const monthly = isMonthly(period)
  return points.map(({ key, from, to, value }) => {
    const week = t('statistics.week', { n: isoWeekNumber(key) })
    return {
      key,
      value,
      label: monthly ? format(localDate(key), { month: 'short' }) : week,
      when: [
        monthly ? format(localDate(key), { month: 'long', year: 'numeric' }) : week,
        [...new Set([from, to])].map(day => dayLabel(localDate(day))).join(' – ')
      ]
    }
  })
}
