// Chart data of the statistics page: weekly points as UiBarChart bars, workout dates as short day labels
import { kitLocale } from '../../i18n/index.js'
import { isoWeekNumber } from '../../statistics/statisticsMetrics.js'

export const weekBars = (t, points) => points.map(point => ({
  key: point.weekStart,
  label: t('statistics.week', { n: isoWeekNumber(point.weekStart) }),
  value: point.value
}))

// "09.12." in German, "12/09" in English
export const dayLabel = iso => new Intl.DateTimeFormat(kitLocale.value, { day: '2-digit', month: '2-digit' }).format(new Date(iso))
