// Date of a note: within a week relative ("heute", "gestern", "vor 3 Tagen"), older as date ("22.11.2026")
import { kitLocale } from '../../i18n/index.js'

const dayMs = 24 * 60 * 60 * 1000

const startOfDay = (date) => {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

export function noteDateText (iso, now = Date.now()) {
  const days = Math.round((startOfDay(now) - startOfDay(iso)) / dayMs)
  return days < 7
    ? new Intl.RelativeTimeFormat(kitLocale.value, { numeric: 'auto' }).format(-days, 'day')
    : new Intl.DateTimeFormat(kitLocale.value, { dateStyle: 'medium' }).format(new Date(iso))
}
