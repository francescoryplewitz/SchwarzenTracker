// Statistics computed on the device over the local history (Etappe 6). Weeks are local weeks of the device starting on
// Monday as 'YYYY-MM-DD' (#7). Sets are workoutStore rows of completedSetsSince with workoutCompletedAt, only completed sets
// of completed workouts (#15); exercises is a Map id → exerciseStore record.
//
// weekStarts(weeks, now)                                         local Mondays of the last weeks, oldest first, last = current week
// weekOf(timestamp)                                              local Monday of the ISO timestamp
// isoWeekNumber(weekStart)                                       ISO calendar week of the Monday
// workoutsPerWeek(workouts, weeks)                               [{ weekStart, value }] completed workouts by completedAt
// volumePerWeek(sets, weeks)                                     [{ weekStart, value }] Σ weight × reps of all sides, without weight 0 (#12)
// setsPerWeekOfMuscleGroup(sets, exercises, muscleGroup, weeks)  [{ weekStart, value }] sets of exercises with the muscle group (#11)
// setsPerMuscleGroup(sets, exercises)                            { CHEST: 12, … } only groups with sets; a set counts for every
//                                                                muscle group of its exercise, sets of unknown exercises nowhere (#11)
// trainedModes(sets, exerciseId)                                 unilateral values (true, false) of the sets of the exercise, latest
//                                                                trained first (sets oldest first like from completedSetsSince)
// exerciseTrend(sets, exerciseId, unilateral)                    [{ workoutId, date, topSetWeight, topSetReps, e1rm }] per workout,
//                                                                oldest first, of the weaker sides of the sets of one mode; sets without weight or
//                                                                reps do not count (#9)
// e1rm(weight, reps)                                             Epley: weight × (1 + reps / 30)
import { isBetter, setVolume, weakerSide } from '../workouts/workoutMetrics.js'

const pad = value => String(value).padStart(2, '0')

const formatDate = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Day arithmetic through the date parts keeps local midnight across a DST change
const mondayOf = date => new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getDay() + 6) % 7)

export const weekOf = timestamp => formatDate(mondayOf(new Date(timestamp)))

export function weekStarts (weeks, now = new Date()) {
  const monday = mondayOf(now)
  return Array.from({ length: weeks }, (_, index) =>
    formatDate(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (weeks - 1 - index))))
}

// The ISO week of a Monday is the week of its Thursday in the year of that Thursday
export function isoWeekNumber (weekStart) {
  const thursday = new Date(`${weekStart}T00:00:00Z`)
  thursday.setUTCDate(thursday.getUTCDate() + 3)
  const firstOfYear = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return Math.floor((thursday - firstOfYear) / 86400000 / 7) + 1
}

function perWeek (items, weeks, timestampOf, valueOf) {
  const totals = new Map(weeks.map(weekStart => [weekStart, 0]))
  for (const item of items) {
    const week = weekOf(timestampOf(item))
    if (totals.has(week)) {
      totals.set(week, totals.get(week) + valueOf(item))
    }
  }
  return weeks.map(weekStart => ({ weekStart, value: totals.get(weekStart) }))
}

export const workoutsPerWeek = (workouts, weeks) => perWeek(workouts, weeks, workout => workout.completedAt, () => 1)

export const volumePerWeek = (sets, weeks) => perWeek(sets, weeks, set => set.workoutCompletedAt, setVolume)

const muscleGroupsOf = (set, exercises) => exercises.get(set.exerciseId)?.muscleGroups ?? []

export const setsPerWeekOfMuscleGroup = (sets, exercises, muscleGroup, weeks) =>
  perWeek(sets.filter(set => muscleGroupsOf(set, exercises).includes(muscleGroup)), weeks, set => set.workoutCompletedAt, () => 1)

export function setsPerMuscleGroup (sets, exercises) {
  const counts = {}
  for (const muscleGroup of sets.flatMap(set => muscleGroupsOf(set, exercises))) {
    counts[muscleGroup] = (counts[muscleGroup] ?? 0) + 1
  }
  return counts
}

export const e1rm = (weight, reps) => weight * (1 + reps / 30)

export const trainedModes = (sets, exerciseId) =>
  [...new Set(sets.filter(set => set.exerciseId === exerciseId).map(set => set.unilateral).reverse())]

export function exerciseTrend (sets, exerciseId, unilateral) {
  const topSets = new Map()
  for (const set of sets.filter(set => set.exerciseId === exerciseId && set.unilateral === unilateral)) {
    const side = weakerSide(set)
    if (side != null && isBetter(side, topSets.get(set.workoutId))) {
      topSets.set(set.workoutId, { workoutId: set.workoutId, workoutCompletedAt: set.workoutCompletedAt, ...side })
    }
  }
  return [...topSets.values()]
    .sort((a, b) => a.workoutCompletedAt.localeCompare(b.workoutCompletedAt))
    .map(set => ({
      workoutId: set.workoutId,
      date: set.workoutCompletedAt,
      topSetWeight: set.weight,
      topSetReps: set.reps,
      e1rm: Math.round(e1rm(set.weight, set.reps) * 10) / 10
    }))
}
