// Statistics computed on the device over the local history (Etappe 6). Sets are workoutStore rows of completedSetsBetween with
// workoutCompletedAt, only completed sets of completed workouts (#15); exercises is a Map id → exerciseStore record; buckets
// are the weeks or months of statisticsPeriod.js.
//
// workoutsPerBucket(workouts, buckets)                             [{ ...bucket, value }] completed workouts by completedAt
// volumePerBucket(sets, buckets)                                   [{ ...bucket, value }] Σ weight × reps of all sides, without weight 0 (#12)
// setsPerBucketOfMuscleGroup(sets, exercises, muscleGroup, buckets) [{ ...bucket, value }] sets of exercises with the muscle group (#11)
// setsPerMuscleGroup(sets, exercises)            { CHEST: 12, … } only groups with sets; a set counts for every
//                                                muscle group of its exercise, sets of unknown exercises nowhere (#11)
// rankedExercises(sets, exercises, sort)         [{ exercise, workouts, sets, volume }] stored exercises with a set, sorted by
//                                                'workouts' (then volume) or 'volume' (then workouts), most first
// trainedModes(sets, exerciseId)                 unilateral values (true, false) of the sets of the exercise, latest
//                                                trained first (sets oldest first like from completedSetsBetween)
// exerciseTrend(sets, exerciseId, unilateral)    [{ workoutId, date, topSetWeight, topSetReps, e1rm }] per workout,
//                                                oldest first, of the weaker sides of the sets of one mode; sets without weight or
//                                                reps do not count (#9)
// e1rm(weight, reps)                             Epley: weight × (1 + reps / 30)
import { isBetter, setVolume, weakerSide } from '../workouts/workoutMetrics.js'
import { dayOf } from './statisticsPeriod.js'

function perBucket (items, buckets, timestampOf, valueOf) {
  const points = buckets.map(bucket => ({ ...bucket, value: 0 }))
  for (const item of items) {
    const day = dayOf(timestampOf(item))
    points.find(point => day >= point.from && day <= point.to).value += valueOf(item)
  }
  return points
}

export const workoutsPerBucket = (workouts, buckets) => perBucket(workouts, buckets, workout => workout.completedAt, () => 1)

export const volumePerBucket = (sets, buckets) => perBucket(sets, buckets, set => set.workoutCompletedAt, setVolume)

const muscleGroupsOf = (set, exercises) => exercises.get(set.exerciseId)?.muscleGroups ?? []

export const setsPerBucketOfMuscleGroup = (sets, exercises, muscleGroup, buckets) =>
  perBucket(sets.filter(set => muscleGroupsOf(set, exercises).includes(muscleGroup)), buckets, set => set.workoutCompletedAt, () => 1)

export function setsPerMuscleGroup (sets, exercises) {
  const counts = {}
  for (const muscleGroup of sets.flatMap(set => muscleGroupsOf(set, exercises))) {
    counts[muscleGroup] = (counts[muscleGroup] ?? 0) + 1
  }
  return counts
}

export function rankedExercises (sets, exercises, sort) {
  const other = sort === 'volume' ? 'workouts' : 'volume'
  const setsOf = new Map()
  for (const set of sets.filter(set => exercises.has(set.exerciseId))) {
    if (!setsOf.has(set.exerciseId)) {
      setsOf.set(set.exerciseId, [])
    }
    setsOf.get(set.exerciseId).push(set)
  }
  return [...setsOf]
    .map(([exerciseId, own]) => ({
      exercise: exercises.get(exerciseId),
      workouts: new Set(own.map(set => set.workoutId)).size,
      sets: own.length,
      volume: own.reduce((sum, set) => sum + setVolume(set), 0)
    }))
    .sort((a, b) => b[sort] - a[sort] || b[other] - a[other])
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
