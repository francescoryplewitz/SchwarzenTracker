// Workout figures computed on the device (#1): sets and exercises of a new workout, day suggestion, duration, volume, progress, records.
// Sets are workoutStore records (WorkoutSet), history sets come from completedSetsOfExercises (newest workout first).
//
// hasSplitDays(planExercises)                        true when the plan has exercises of day A or B
// suggestedDayType(planExercises, lastWorkout)       'A' | 'B' for a plan with split days (opposite of the last completed
//                                                    workout of the plan, else 'A', #18), null without split days
// buildWorkoutSets(planExercises, dayType, history)  new sets of the day in plan order without id, workoutId and updatedAt,
//                                                    prefilled from the history (#2)
// buildWorkoutExercises(planExercises, dayType)      [{ exerciseId, warmupRestSeconds }] of the day in plan order, one per
//                                                    exercise with the warm-up rest of its first plan exercise
// workoutDurationMs(workout, now)                    started → completed (or now) without the pauses, a running pause included (#14)
// formatDuration(ms)                                 "m:ss", from one hour "h:mm:ss" (#14)
// exerciseGroups(sets, workoutExercises)             [{ exerciseId, exercise, sets, workoutExercise }] in workout order: exercises by
//                                                    their first set in the given list (workout.sets is in sortOrder), the sets
//                                                    of a group by setNumber; workoutExercise is the workoutStore record of the
//                                                    exercise, null without one (workouts started before the warm-up was stored)
// workoutSteps(groups)                               steps of the guided view in workout order: per group the warm-up
//                                                    { key: 'warmup-<workoutExerciseId>', kind: 'warmup', group } (only with a
//                                                    workout exercise and while no set of the exercise is completed or the
//                                                    warm-up is done), then per set { key: <setId>, kind: 'set', group, set }
// isStepDone(step)                                   warm-up: warmupCompletedAt is set, set: completedAt is set
// canStepBack(steps, step)                           false on the first step; true without a step (all done: back to the last)
// nextOpenStep(steps, afterKey)                      next step that is not done after the step with the key, then the earlier ones
//                                                    up to that step itself; the first open step for an unknown key, null when
//                                                    all are done
// canAddSet(group)                                   false once the exercise has the highest set number (WORKOUT_SET_LIMITS)
// buildAddedSet(group)                               new set of the exercise of the group without id, workoutId and updatedAt:
//                                                    next set number, sortOrder, targets, rest, weight and reps of its last set
//                                                    (sets of one exercise may share a sortOrder: exercises are ordered by
//                                                    their smallest sortOrder, the sets of an exercise by setNumber)
// buildAddedExercise(exercise, history, sortOrder)   { workoutExercise: { exerciseId, warmupRestSeconds }, sets } of an exercise added
//                                                    during the workout: 3 sets of 8–12 reps without target weight and plan exercise,
//                                                    rest and warm-up rest of the exercise (else 90 s), prefilled from the history,
//                                                    sortOrder counted from the given value
// renumberSets(sets)                                 numbers the sets of one exercise 1…n in the given order (mutated)
// reorderSets(sets, workoutExercises, ids)           sorts the sets by the exercise order (ids of the workout exercises, one
//                                                    that is not listed follows the listed ones like on the server), then by
//                                                    setNumber, and sets sortOrder 0…N (list and sets mutated)
// workoutVolume(sets)                                Σ weight × reps of the completed sets
// setExerciseName(t, set)                            name of the exercise of a set; "Unbekannte Übung" (t = i18n translate)
//                                                    for a set whose exercise is not stored
// openSets(sets)                                     sets without completedAt in the order of exerciseGroups
// nextOpenSet(sets)                                  first open set in that order, null when all are done
// setProgress(sets)                                  { done, total }
// isBetter(set, best)                                true when the set beats the best one: higher weight, at the same weight
//                                                    more reps (records #29, statistics top set)
// topSet(sets)                                       best completed set by isBetter, undefined without one
// completedSetsPerMuscleGroup(sets)                  muscle group → number of completed sets, sets without stored exercise left out
// personalRecords(sets, history)                     [{ exerciseId, setId, type: 'WEIGHT' | 'REPS', weight, reps, delta }] (#5, #29)
import { restSecondsOf, setsPerMuscleGroup, warmupRestSecondsOf } from '../plans/planMetrics.js'
import { WORKOUT_EXERCISE_LIMITS, WORKOUT_SET_LIMITS } from './workoutOptions.js'

export const hasSplitDays = planExercises => planExercises.some(planExercise => planExercise.dayType !== 'BOTH')

export function suggestedDayType (planExercises, lastWorkout) {
  if (!hasSplitDays(planExercises)) {
    return null
  }
  return lastWorkout?.dayType === 'A' ? 'B' : 'A'
}

const isOfDay = (planExercise, dayType) => dayType == null || planExercise.dayType === 'BOTH' || planExercise.dayType === dayType

const planExercisesOfDay = (planExercises, dayType) => planExercises.filter(planExercise => isOfDay(planExercise, dayType))
  .sort((a, b) => a.sortOrder - b.sortOrder)

// Same set number of the same plan exercise (an added exercise has none), else of the same exercise, else the targets;
// 0 is a value like any other
function prefill (planExercise, setNumber, history) {
  const sameSet = history.find(set => planExercise.id != null && set.planExerciseId === planExercise.id && set.setNumber === setNumber) ??
    history.find(set => set.exerciseId === planExercise.exerciseId && set.setNumber === setNumber)
  return sameSet == null
    ? { weight: planExercise.targetWeight, reps: planExercise.maxReps }
    : { weight: sameSet.weight, reps: sameSet.reps }
}

export function buildWorkoutSets (planExercises, dayType, history) {
  const sets = planExercisesOfDay(planExercises, dayType)
    .flatMap(planExercise => Array.from({ length: planExercise.sets }, (_, index) => ({
      planExerciseId: planExercise.id,
      exerciseId: planExercise.exerciseId,
      setNumber: index + 1,
      ...prefill(planExercise, index + 1, history),
      targetWeight: planExercise.targetWeight,
      targetMinReps: planExercise.minReps,
      targetMaxReps: planExercise.maxReps,
      restSeconds: Math.min(restSecondsOf(planExercise), WORKOUT_SET_LIMITS.restSeconds.max),
      completedAt: null
    })))
  return sets.map((set, sortOrder) => ({ ...set, sortOrder }))
}

export function buildWorkoutExercises (planExercises, dayType) {
  const workoutExercises = new Map()
  for (const planExercise of planExercisesOfDay(planExercises, dayType)) {
    if (!workoutExercises.has(planExercise.exerciseId)) {
      workoutExercises.set(planExercise.exerciseId, {
        exerciseId: planExercise.exerciseId,
        warmupRestSeconds: Math.min(warmupRestSecondsOf(planExercise), WORKOUT_EXERCISE_LIMITS.warmupRestSeconds.max)
      })
    }
  }
  return [...workoutExercises.values()]
}

const msOf = timestamp => new Date(timestamp).getTime()

export function workoutDurationMs (workout, now = Date.now()) {
  const end = workout.completedAt == null ? now : msOf(workout.completedAt)
  const runningPause = workout.pausedAt == null ? 0 : end - msOf(workout.pausedAt)
  return end - msOf(workout.startedAt) - workout.totalPausedMs - runningPause
}

const pad = value => String(value).padStart(2, '0')

export function formatDuration (ms) {
  const seconds = Math.floor(ms / 1000)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`
}

export function exerciseGroups (sets, workoutExercises = []) {
  const groups = new Map()
  for (const set of sets) {
    if (!groups.has(set.exerciseId)) {
      groups.set(set.exerciseId, {
        exerciseId: set.exerciseId,
        exercise: set.exercise,
        sets: [],
        workoutExercise: workoutExercises.find(workoutExercise => workoutExercise.exerciseId === set.exerciseId) ?? null
      })
    }
    groups.get(set.exerciseId).sets.push(set)
  }
  const list = [...groups.values()]
  list.forEach(group => group.sets.sort((a, b) => a.setNumber - b.setNumber))
  return list
}

const hasWarmupStep = ({ workoutExercise, sets }) => workoutExercise != null &&
  (workoutExercise.warmupCompletedAt != null || sets.every(set => set.completedAt == null))

export function workoutSteps (groups) {
  return groups.flatMap(group => [
    ...(hasWarmupStep(group) ? [{ key: `warmup-${group.workoutExercise.id}`, kind: 'warmup', group }] : []),
    ...group.sets.map(set => ({ key: set.id, kind: 'set', group, set }))
  ])
}

export const isStepDone = step => (step.kind === 'warmup' ? step.group.workoutExercise.warmupCompletedAt : step.set.completedAt) != null

export const canStepBack = (steps, step) => !step || steps.indexOf(step) > 0

export function nextOpenStep (steps, afterKey) {
  const index = steps.findIndex(step => step.key === afterKey)
  return [...steps.slice(index + 1), ...steps.slice(0, index + 1)].find(step => !isStepDone(step)) ?? null
}

export const canAddSet = group => group.sets.length < WORKOUT_SET_LIMITS.setNumber.max

export function buildAddedSet (group) {
  const last = group.sets.at(-1)
  return {
    planExerciseId: last.planExerciseId,
    exerciseId: last.exerciseId,
    setNumber: group.sets.length + 1,
    sortOrder: last.sortOrder,
    weight: last.weight,
    reps: last.reps,
    targetWeight: last.targetWeight,
    targetMinReps: last.targetMinReps,
    targetMaxReps: last.targetMaxReps,
    restSeconds: last.restSeconds,
    completedAt: null
  }
}

// Targets of an exercise added during the workout, the defaults of a plan exercise (planStore); it has no plan exercise
const addedExerciseTargets = { id: null, sets: 3, minReps: 8, maxReps: 12, targetWeight: null, restSeconds: null, warmupRestSeconds: null }

export function buildAddedExercise (exercise, history, sortOrder) {
  const planExercises = [{ ...addedExerciseTargets, exerciseId: exercise.id, exercise }]
  const sets = buildWorkoutSets(planExercises, null, history)
  sets.forEach((set, index) => {
    set.sortOrder = sortOrder + index
  })
  return { workoutExercise: buildWorkoutExercises(planExercises, null)[0], sets }
}

export function renumberSets (sets) {
  sets.forEach((set, index) => {
    set.setNumber = index + 1
  })
}

export function reorderSets (sets, workoutExercises, ids) {
  const position = group => (ids.includes(group.workoutExercise.id) ? ids.indexOf(group.workoutExercise.id) : ids.length)
  const groups = exerciseGroups(sets, workoutExercises).sort((a, b) => position(a) - position(b))
  sets.splice(0, sets.length, ...groups.flatMap(group => group.sets))
  sets.forEach((set, index) => {
    set.sortOrder = index
  })
}

export const setExerciseName = (t, set) => set.exercise?.name ?? t('workout.unknownExercise')

export const openSets = sets => exerciseGroups(sets).flatMap(group => group.sets).filter(set => set.completedAt == null)

export const nextOpenSet = sets => openSets(sets)[0] ?? null

const completedSets = sets => sets.filter(set => set.completedAt != null)

export const workoutVolume = sets => completedSets(sets).reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0)

export const setProgress = sets => ({ done: completedSets(sets).length, total: sets.length })

// Highest weight, at the same weight more reps; sets without weight or reps do not count
export const isBetter = (set, best) => best == null || set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps)

function bestSetsByExercise (sets) {
  const best = new Map()
  for (const set of completedSets(sets).filter(set => set.weight != null && set.reps > 0)) {
    if (isBetter(set, best.get(set.exerciseId))) {
      best.set(set.exerciseId, set)
    }
  }
  return best
}

export const topSet = sets => [...bestSetsByExercise(sets).values()][0]

export const completedSetsPerMuscleGroup = sets => setsPerMuscleGroup(completedSets(sets)
  .filter(set => set.exercise != null)
  .map(set => ({ sets: 1, exercise: set.exercise })))

function recordOf (set, previous) {
  if (set.weight > previous.weight) {
    return { exerciseId: set.exerciseId, setId: set.id, type: 'WEIGHT', weight: set.weight, reps: set.reps, delta: set.weight - previous.weight }
  }
  if (set.weight === previous.weight && set.reps > previous.reps) {
    return { exerciseId: set.exerciseId, setId: set.id, type: 'REPS', weight: set.weight, reps: set.reps, delta: set.reps - previous.reps }
  }
  return null
}

// An exercise without earlier sets has no record
export function personalRecords (sets, history) {
  const previous = bestSetsByExercise(history)
  return [...bestSetsByExercise(sets).values()]
    .filter(set => previous.has(set.exerciseId))
    .map(set => recordOf(set, previous.get(set.exerciseId)))
    .filter(record => record != null)
}
