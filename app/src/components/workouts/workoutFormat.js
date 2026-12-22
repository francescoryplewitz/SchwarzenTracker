// Texts of the running workout (UI-17)
import { icons } from '@schwarzentracker/ui-kit'

// "6–8" or "8"
const targetReps = (t, set) => (set.targetMinReps === set.targetMaxReps
  ? String(set.targetMaxReps)
  : t('workout.targetReps', { min: set.targetMinReps, max: set.targetMaxReps }))

// Target of a guided step: "8–12 Wdh. · 60 kg" or "10–12 Wdh." without target weight
export function targetLine (t, format, set) {
  const reps = targetReps(t, set)
  return set.targetWeight == null
    ? t('workout.guided.targetReps', { reps })
    : t('workout.guided.targetWithWeight', { reps, weight: format.formatNumber(set.targetWeight) })
}

// Weight and reps of a set as value button text; '–' while not set
export const weightText = (format, set) => (set.weight == null ? '–' : format.formatNumber(set.weight))
export const repsText = set => (set.reps == null ? '–' : String(set.reps))

// A value shows as entered when its set is complete or it was saved in this page session (entered holds
// "<setId>-weight" / "<setId>-reps"), else as prefilled
export const isPrefilled = (entered, set, field) => set.completedAt == null && !entered.has(`${set.id}-${field}`)

// Exercise of a group; "Unbekannte Übung" when it is not stored
// Symbol of the execution feedback stored at the exercise ('POSITIVE' | 'NEGATIVE')
export const feedbackIcons = { POSITIVE: icons.tracker.feedbackClean, NEGATIVE: icons.tracker.feedbackIssue }

export const groupName = (t, group) => group.exercise?.name ?? t('workout.unknownExercise')

// "Danach" of a guided step, the step that follows the check (next, another open step or null): the next set of the
// same exercise "Satz 3 · 8–12 Wdh. · 60 kg", its warm-up, another exercise "<Übung> · 3 Sätze", or finishing the workout
export function nextStepText (t, format, step, next) {
  if (next == null) {
    return t('workout.guided.nextFinish')
  }
  if (next.group !== step.group) {
    return t('workout.guided.nextExercise', { exercise: groupName(t, next.group) }, next.group.sets.length)
  }
  return next.kind === 'warmup'
    ? t('workout.warmup.label')
    : t('workout.guided.nextSet', { number: next.set.setNumber, target: targetLine(t, format, next.set) })
}

// Dots of the sets of the exercise of a guided step: the set of the step is the current one
export const stepDots = step => step.group.sets.map((set) => {
  if (set === step.set) {
    return 'current'
  }
  return set.completedAt == null ? 'open' : 'done'
})
