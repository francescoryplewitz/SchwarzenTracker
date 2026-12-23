// Workout figures computed on the device (#1): sets and exercises of a new workout, day suggestion, duration, volume, progress, records.
// Sets are workoutStore records (WorkoutSet), history sets come from completedSetsOfExercises (newest workout first).
//
// hasSplitDays(planExercises)                        true when the plan has exercises of day A or B
// suggestedDayType(planExercises, lastWorkout)       'A' | 'B' for a plan with split days (opposite of the last completed
//                                                    workout of the plan, else 'A', #18), null without split days
// buildWorkoutSets(planExercises, dayType, history)  new sets of the day in plan order without id, workoutId and updatedAt,
//                                                    prefilled from the history (#2); unilateral by isUnilateral
// prefillSet(set, unilateral, history, fallback)     { weight, reps, rightWeight, rightReps } for the mode: values of the last set of
//                                                    the same mode with the same number (plan exercise first, else exercise),
//                                                    else of the fallback set (optional), else weight and reps of the given set
//                                                    for both sides; right* null when bilateral
// lastSetOfMode(history, unilateral)                 last set of the mode in the latest workout that has one, undefined without one;
//                                                    history of one exercise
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
//                                                    workout exercise and while no set of the exercise is started or the
//                                                    warm-up is done), then per set { key: <setId>, kind: 'set', group, set },
//                                                    both sides of a unilateral set are one step
// isStepDone(step)                                   warm-up: warmupCompletedAt is set, set: completedAt is set
// canStepBack(steps, step)                           false on the first step; true without a step (all done: back to the last)
// nextOpenStep(steps, afterKey)                      next step that is not done after the step with the key, then the earlier ones
//                                                    up to that step itself; the first open step for an unknown key, null when
//                                                    all are done
// canAddSet(group)                                   false once the exercise has the highest set number (WORKOUT_SET_LIMITS)
// buildAddedSet(group)                               new set of the exercise of the group without id, workoutId and updatedAt:
//                                                    next set number, sortOrder, targets, rest, mode and values of its last set
//                                                    (sets of one exercise may share a sortOrder: exercises are ordered by
//                                                    their smallest sortOrder, the sets of an exercise by setNumber)
// buildAddedExercise(exercise, history, sortOrder)   { workoutExercise: { exerciseId, warmupRestSeconds }, sets } of an exercise added
//                                                    during the workout: 3 sets of 8–12 reps without target weight and plan exercise,
//                                                    rest and warm-up rest of the exercise (else 90 s), prefilled from the history,
//                                                    sortOrder counted from the given value; unilateral only for 'UNILATERAL'
// renumberSets(sets)                                 numbers the sets of one exercise 1…n in the given order (mutated)
// reorderSets(sets, workoutExercises, ids)           sorts the sets by the exercise order (ids of the workout exercises, one
//                                                    that is not listed follows the listed ones like on the server), then by
//                                                    setNumber, and sets sortOrder 0…N (list and sets mutated)
// sidesOf(set)                                       [{ side, weight, reps, completedAt }]: one side (null) of a bilateral set,
//                                                    'left' and 'right' of a unilateral one
// weakerSide(set)                                    { weight, reps } of the weaker side by isBetter (the values of a bilateral set);
//                                                    null when a side has no weight or no reps: the set does not count
// isSetStarted(set)                                  true once the set or one of its sides is done
// leftWeightFields(set, weight)                      fields to patch for a new (left) weight, called before the set is changed:
//                                                    rightWeight follows while the right side is open and had the same weight
// setVolume(set)                                     Σ weight × reps of the sides
// workoutVolume(sets)                                Σ setVolume of the completed sets
// setExerciseName(t, set)                            name of the exercise of a set; "Unbekannte Übung" (t = i18n translate)
//                                                    for a set whose exercise is not stored
// openSets(sets)                                     sets without completedAt in the order of exerciseGroups
// nextOpenSet(sets)                                  first open set in that order, null when all are done
// setProgress(sets)                                  { done, total }
// isBetter(side, best)                               true when { weight, reps } beat the best ones: higher weight, at the same weight
//                                                    more reps (records #29, statistics top set)
// topSet(sets)                                       completed set of an exercise with the best weaker side, undefined without one; with
//                                                    both modes the best one of the mode of its first completed set
// completedSetsPerMuscleGroup(sets)                  muscle group → number of completed sets, sets without stored exercise left out
// personalRecords(sets, history)                     [{ exerciseId, setId, type: 'WEIGHT' | 'REPS', weight, reps, delta }] (#5, #29) of the
//                                                    weaker sides; only sets of the same mode are compared, so an exercise trained
//                                                    in both modes may have two records
import { isUnilateral, restSecondsOf, setsPerMuscleGroup, warmupRestSecondsOf } from '../plans/planMetrics.js'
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

// A set of an added exercise has no plan exercise; 0 is a value like any other
export function prefillSet ({ planExerciseId, exerciseId, setNumber, weight, reps }, unilateral, history, fallback) {
  const sameSets = history.filter(set => set.exerciseId === exerciseId && set.setNumber === setNumber && set.unilateral === unilateral)
  const last = sameSets.find(set => planExerciseId != null && set.planExerciseId === planExerciseId) ?? sameSets[0] ?? fallback
  return last == null
    ? { weight, reps, rightWeight: unilateral ? weight : null, rightReps: unilateral ? reps : null }
    : { weight: last.weight, reps: last.reps, rightWeight: last.rightWeight, rightReps: last.rightReps }
}

export function lastSetOfMode (history, unilateral) {
  const sets = history.filter(set => set.unilateral === unilateral)
  return sets.filter(set => set.workoutId === sets[0].workoutId).sort((a, b) => b.setNumber - a.setNumber)[0]
}

function buildPlannedSet (planExercise, setNumber, history) {
  const unilateral = isUnilateral(planExercise)
  const target = {
    planExerciseId: planExercise.id, exerciseId: planExercise.exerciseId, setNumber, weight: planExercise.targetWeight, reps: planExercise.maxReps
  }
  return {
    ...target,
    unilateral,
    ...prefillSet(target, unilateral, history),
    targetWeight: planExercise.targetWeight,
    targetMinReps: planExercise.minReps,
    targetMaxReps: planExercise.maxReps,
    restSeconds: Math.min(restSecondsOf(planExercise), WORKOUT_SET_LIMITS.restSeconds.max),
    completedAt: null,
    leftCompletedAt: null,
    rightCompletedAt: null
  }
}

export function buildWorkoutSets (planExercises, dayType, history) {
  const sets = planExercisesOfDay(planExercises, dayType)
    .flatMap(planExercise => Array.from({ length: planExercise.sets }, (_, index) => buildPlannedSet(planExercise, index + 1, history)))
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

export const isSetStarted = set => set.completedAt != null || set.leftCompletedAt != null || set.rightCompletedAt != null

const hasWarmupStep = ({ workoutExercise, sets }) => workoutExercise != null &&
  (workoutExercise.warmupCompletedAt != null || !sets.some(isSetStarted))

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
    unilateral: last.unilateral,
    weight: last.weight,
    reps: last.reps,
    rightWeight: last.rightWeight,
    rightReps: last.rightReps,
    targetWeight: last.targetWeight,
    targetMinReps: last.targetMinReps,
    targetMaxReps: last.targetMaxReps,
    restSeconds: last.restSeconds,
    completedAt: null,
    leftCompletedAt: null,
    rightCompletedAt: null
  }
}

// Targets of an exercise added during the workout, the defaults of a plan exercise (planStore); it has no plan exercise
const addedExerciseTargets = {
  id: null, sets: 3, minReps: 8, maxReps: 12, targetWeight: null, restSeconds: null, warmupRestSeconds: null, unilateral: false
}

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

export const sidesOf = set => set.unilateral
  ? [
      { side: 'left', weight: set.weight, reps: set.reps, completedAt: set.leftCompletedAt },
      { side: 'right', weight: set.rightWeight, reps: set.rightReps, completedAt: set.rightCompletedAt }
    ]
  : [{ side: null, weight: set.weight, reps: set.reps, completedAt: set.completedAt }]

export const leftWeightFields = (set, weight) => set.unilateral && set.rightCompletedAt == null && set.rightWeight === set.weight
  ? { weight, rightWeight: weight }
  : { weight }

export const setVolume = set => sidesOf(set).reduce((sum, { weight, reps }) => sum + (weight ?? 0) * (reps ?? 0), 0)

export const workoutVolume = sets => completedSets(sets).reduce((sum, set) => sum + setVolume(set), 0)

export const setProgress = sets => ({ done: completedSets(sets).length, total: sets.length })

export const isBetter = (side, best) => best == null || side.weight > best.weight || (side.weight === best.weight && side.reps > best.reps)

export function weakerSide (set) {
  const sides = sidesOf(set)
  if (sides.some(({ weight, reps }) => weight == null || !(reps > 0))) {
    return null
  }
  const { weight, reps } = sides.reduce((weaker, side) => (isBetter(weaker, side) ? side : weaker))
  return { weight, reps }
}

// Exercise and mode → { set, weight, reps } of the set with the best weaker side
function bestSets (sets) {
  const best = new Map()
  for (const set of completedSets(sets)) {
    const key = `${set.exerciseId} ${set.unilateral}`
    const side = weakerSide(set)
    if (side != null && isBetter(side, best.get(key))) {
      best.set(key, { set, ...side })
    }
  }
  return best
}

export function topSet (sets) {
  const completed = completedSets(sets)
  const [best] = bestSets(completed.filter(set => set.unilateral === completed[0].unilateral)).values()
  return best?.set
}

export const completedSetsPerMuscleGroup = sets => setsPerMuscleGroup(completedSets(sets)
  .filter(set => set.exercise != null)
  .map(set => ({ sets: 1, exercise: set.exercise })))

function recordOf ({ set, weight, reps }, previous) {
  if (weight > previous.weight) {
    return { exerciseId: set.exerciseId, setId: set.id, type: 'WEIGHT', weight, reps, delta: weight - previous.weight }
  }
  if (weight === previous.weight && reps > previous.reps) {
    return { exerciseId: set.exerciseId, setId: set.id, type: 'REPS', weight, reps, delta: reps - previous.reps }
  }
  return null
}

// An exercise without earlier sets of the same mode has no record
export function personalRecords (sets, history) {
  const previous = bestSets(history)
  return [...bestSets(sets)]
    .filter(([key]) => previous.has(key))
    .map(([key, best]) => recordOf(best, previous.get(key)))
    .filter(record => record != null)
}
