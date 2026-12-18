// Plan figures from plan exercises with their local exercise attached (planStore records).
//
// restSecondsOf(planExercise)          rest between two sets: own rest, else the rest of the exercise, else 90 s
// warmupRestSecondsOf(planExercise)    rest after the warm-up: own warm-up rest, else restSecondsOf
// planDurationMinutes(planExercises)   estimated duration of all days together (#22), rounded to minutes; the warm-up
//                                      rest does not count
// setsPerMuscleGroup(planExercises)    muscle group → number of sets; each muscle group of an exercise counts all its sets (#10)
const setSeconds = 45
const defaultRestSeconds = 90

export const restSecondsOf = planExercise => planExercise.restSeconds ?? planExercise.exercise.recommendedRestSeconds ?? defaultRestSeconds

export const warmupRestSecondsOf = planExercise => planExercise.warmupRestSeconds ?? restSecondsOf(planExercise)

export function planDurationMinutes (planExercises) {
  const seconds = planExercises.reduce((sum, planExercise) =>
    sum + planExercise.sets * setSeconds + (planExercise.sets - 1) * restSecondsOf(planExercise), 0)
  return Math.round(seconds / 60)
}

export function setsPerMuscleGroup (planExercises) {
  const sets = {}
  for (const planExercise of planExercises) {
    for (const muscleGroup of planExercise.exercise.muscleGroups) {
      sets[muscleGroup] = (sets[muscleGroup] ?? 0) + planExercise.sets
    }
  }
  return sets
}
