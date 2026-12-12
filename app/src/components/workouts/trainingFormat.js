// Texts of the training page and the start sheet: times and dates through Intl in the app language (#14), history groups
import { kitLocale } from '../../i18n/index.js'

const dayMs = 24 * 60 * 60 * 1000

const pad = value => String(value).padStart(2, '0')

const formatDate = (date, options) => new Intl.DateTimeFormat(kitLocale.value, options).format(new Date(date))

const startOfDay = (date) => {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

// Weeks start on Monday
const startOfWeek = (date) => {
  const day = startOfDay(date)
  day.setDate(day.getDate() - (day.getDay() + 6) % 7)
  return day
}

// "58 min" below an hour, "1:04 h" from an hour
export function shortDurationText (t, ms) {
  const minutes = Math.round(ms / 60000)
  return minutes < 60
    ? t('training.history.minutes', { n: minutes })
    : t('training.history.hours', { time: `${Math.floor(minutes / 60)}:${pad(minutes % 60)}` })
}

export const timeText = iso => formatDate(iso, { hour: 'numeric', minute: '2-digit' })

export const shortDateText = iso => formatDate(iso, { day: 'numeric', month: 'short' })

// "Heute", "Gestern", else "Mi., 9. Dez."
export function dayText (t, iso, now) {
  const days = Math.round((startOfDay(now) - startOfDay(iso)) / dayMs)
  if (days === 0) {
    return t('training.history.today')
  }
  return days === 1 ? t('training.history.yesterday') : formatDate(iso, { weekday: 'short', day: 'numeric', month: 'short' })
}

// "Zuletzt: Tag A am 9. Dez." or "Zuletzt am 9. Dez." for a plan without split days
export function lastUsedText (t, workout) {
  const date = shortDateText(workout.startedAt)
  return workout.dayType == null
    ? t('training.lastUsed', { date })
    : t('training.lastUsedDay', { day: t(`dayTypes.${workout.dayType}`), date })
}

function groupKey (startedAt, thisWeek, lastWeek) {
  const started = new Date(startedAt)
  if (started >= thisWeek) {
    return 'thisWeek'
  }
  return started >= lastWeek ? 'lastWeek' : `${started.getFullYear()}-${pad(started.getMonth() + 1)}`
}

function groupCaption (t, key, workouts, now) {
  if (key === 'thisWeek' || key === 'lastWeek') {
    return t(`training.history.${key}`)
  }
  const sameYear = new Date(workouts[0].startedAt).getFullYear() === new Date(now).getFullYear()
  const month = formatDate(workouts[0].startedAt, sameYear ? { month: 'long' } : { month: 'long', year: 'numeric' })
  return t('training.history.month', { month }, workouts.length)
}

// Workouts newest first → [{ key, caption, workouts }]: this week, last week, then per month
export function historyGroups (t, workouts, now) {
  const thisWeek = startOfWeek(now)
  const lastWeek = new Date(thisWeek)
  lastWeek.setDate(lastWeek.getDate() - 7)
  const groups = new Map()
  for (const workout of workouts) {
    const key = groupKey(workout.startedAt, thisWeek, lastWeek)
    groups.set(key, [...(groups.get(key) ?? []), workout])
  }
  return [...groups].map(([key, list]) => ({ key, caption: groupCaption(t, key, list, now), workouts: list }))
}
