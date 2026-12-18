// Day types and target limits of the plan exercises (#12, srv/constants/plan-options.js) and the plan texts of lists and rows
import { muscleGroups, toOptions } from '../exercises/exerciseOptions.js'
import { planDurationMinutes, restSecondsOf } from '../../plans/planMetrics.js'

export const dayTypes = ['BOTH', 'A', 'B']

export const planExerciseLimits = {
  sets: { min: 1, max: 10, step: 1 },
  reps: { min: 1, max: 50, step: 1 },
  targetWeight: { min: 0, max: 500, step: 0.5 },
  restSeconds: { min: 0, max: 600, step: 15 },
  warmupRestSeconds: { min: 0, max: 600, step: 15 }
}

export const dayTypeOptions = t => toOptions(t, 'dayTypes', dayTypes)

// Muscle groups of all exercises of the plan in the order of the muscle group list
export const planMuscleGroups = plan =>
  muscleGroups.filter(key => plan.exercises.some(planExercise => planExercise.exercise.muscleGroups.includes(key)))

export const totalSets = plan => plan.exercises.reduce((sum, planExercise) => sum + planExercise.sets, 0)

// "N Übungen · ca. X min"
export const planOverview = (t, plan) => [
  t('plans.exerciseCount', plan.exercises.length),
  t('plans.duration', { minutes: planDurationMinutes(plan.exercises) })
].join(' · ')

// "N Übungen · ca. X min · Muskelgruppen" for the plan list
export const planSummary = (t, plan) => [
  planOverview(t, plan),
  planMuscleGroups(plan).map(key => t(`muscleGroups.${key}`)).join(', ')
].filter(Boolean).join(' · ')

// "8–12", a fixed number without range
export const repsLabel = planExercise => (planExercise.minReps === planExercise.maxReps
  ? String(planExercise.minReps)
  : `${planExercise.minReps}–${planExercise.maxReps}`)

// "4 × 6–8 · 80 kg · 2:30 Pause"; format comes from useUiFormat()
export const targetsSummary = (t, format, planExercise) => [
  t('plans.targets.reps', { sets: planExercise.sets, reps: repsLabel(planExercise) }),
  planExercise.targetWeight != null && t('plans.targets.weight', { weight: format.formatNumber(planExercise.targetWeight) }),
  t('plans.targets.rest', { time: format.formatDuration(restSecondsOf(planExercise)) })
].filter(Boolean).join(' · ')
