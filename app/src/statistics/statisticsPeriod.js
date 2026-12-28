// Period of the statistics page. Days are local days of the device as 'YYYY-MM-DD' and sort as text; a period is
// { from, to } with both days included.
//
// dayOf(timestamp)                    local day of the ISO timestamp (or Date)
// presetPeriod(preset, now, firstDay) rolling period up to today: 'month', 'quarter', 'year' (1, 3, 12 months) or 'all' from
//                                     firstDay; 'quarter' on 28 December is 29 September to 28 December
// dayCount(period)                    number of days
// timeRange(period)                   { since, before } ISO timestamps of local midnight, before excluded
// isMonthly(period)                   true when the charts show months: weeks up to half a year, months above
// buckets(period)                     [{ key, from, to }] weeks from Monday or calendar months, oldest first; key is the first day
//                                     of the whole week or month, from and to end at the period
// isoWeekNumber(day)                  ISO calendar week of the day
const presetMonths = { month: 1, quarter: 3, year: 12 }
const maxWeeklyDays = 190

const pad = value => String(value).padStart(2, '0')

const formatDay = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const dayOf = timestamp => formatDay(new Date(timestamp))

const midnight = day => new Date(`${day}T00:00:00`)

// Day arithmetic through the date parts keeps local midnight across a DST change
const shiftDay = (day, days) => {
  const date = midnight(day)
  return formatDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days))
}

// The last day of a shorter month instead of an overflow into the next one (31 May minus 3 months is 28 February)
const monthsBefore = (date, months) => {
  const lastDay = new Date(date.getFullYear(), date.getMonth() - months + 1, 0).getDate()
  return formatDay(new Date(date.getFullYear(), date.getMonth() - months, Math.min(date.getDate(), lastDay)))
}

export function presetPeriod (preset, now, firstDay) {
  return {
    from: preset === 'all' ? firstDay : shiftDay(monthsBefore(now, presetMonths[preset]), 1),
    to: formatDay(now)
  }
}

// Whole days in UTC, so a DST change does not matter
export const dayCount = ({ from, to }) => (new Date(to) - new Date(from)) / 86400000 + 1

export const timeRange = ({ from, to }) => ({
  since: midnight(from).toISOString(),
  before: midnight(shiftDay(to, 1)).toISOString()
})

export const isMonthly = period => dayCount(period) > maxWeeklyDays

const mondayOf = day => shiftDay(day, -((midnight(day).getDay() + 6) % 7))

const lastDayOfMonth = (day) => {
  const date = midnight(day)
  return formatDay(new Date(date.getFullYear(), date.getMonth() + 1, 0))
}

export function buckets (period) {
  const monthly = isMonthly(period)
  const list = []
  let key = monthly ? `${period.from.slice(0, 7)}-01` : mondayOf(period.from)
  while (key <= period.to) {
    const last = monthly ? lastDayOfMonth(key) : shiftDay(key, 6)
    list.push({ key, from: key < period.from ? period.from : key, to: last > period.to ? period.to : last })
    key = shiftDay(last, 1)
  }
  return list
}

// The ISO week is the week of its Thursday in the year of that Thursday
export function isoWeekNumber (day) {
  const thursday = new Date(`${mondayOf(day)}T00:00:00Z`)
  thursday.setUTCDate(thursday.getUTCDate() + 3)
  const firstOfYear = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return Math.floor((thursday - firstOfYear) / 86400000 / 7) + 1
}
