// Texts of the running workout (UI-17)
import { icons } from '@schwarzentracker/ui-kit'
import { isSetStarted, sidesOf } from '../../workouts/workoutMetrics.js'

// "6–8" or "8"
const targetReps = (t, set) => (set.targetMinReps === set.targetMaxReps
  ? String(set.targetMaxReps)
  : t('workout.targetReps', { min: set.targetMinReps, max: set.targetMaxReps }))

// Target of a guided step: "8–12 Wdh. · 60 kg" or "10–12 Wdh." without target weight, "8–12 Wdh. je Seite · 60 kg" of a
// unilateral set
export function targetLine (t, format, set, perSide = set.unilateral) {
  const reps = targetReps(t, set)
  const suffix = perSide ? 'PerSide' : ''
  return set.targetWeight == null
    ? t(`workout.guided.targetReps${suffix}`, { reps })
    : t(`workout.guided.targetWithWeight${suffix}`, { reps, weight: format.formatNumber(set.targetWeight) })
}

// Field of a set that holds 'weight' or 'reps' of a side ('left' | 'right', null for a bilateral set)
const rightFields = { weight: 'rightWeight', reps: 'rightReps' }
export const sideField = (side, field) => (side === 'right' ? rightFields[field] : field)

// Text that names the side, e.g. "Satz abhaken · Links"; without a side the text itself
export const withSide = (t, text, side) => (side == null ? text : `${text} · ${t(`workout.sides.${side}`)}`)

// Weight and reps of a set or of one of its sides (sidesOf) as value button text; '–' while not set
export const weightText = (format, set) => (set.weight == null ? '–' : format.formatNumber(set.weight))
export const repsText = set => (set.reps == null ? '–' : String(set.reps))

// "L 16 kg × 8" of a side ('left' | 'right'), without a side the text itself
export const sideText = (t, text, side) => (side == null ? text : `${t(`workout.sides.${side}Short`)} ${text}`)

// Values of a finished set: "80 kg × 8", both sides of a unilateral one "L 16 kg × 8 · R 16 kg × 6". No-break spaces keep
// each side together, so a narrow line breaks only between the sides
export const setText = (t, format, set) => sidesOf(set)
  .map(values => sideText(t, `${weightText(format, values)} ${t('workout.kg')} × ${repsText(values)}`, values.side))
  .map(text => (set.unilateral ? text.replaceAll(' ', '\u00a0') : text))
  .join('\u00a0· ')

// A value shows as entered when its side (entry of sidesOf, a bilateral set has one) is done or it was saved in this
// page session (entered holds "<setId>-<field>", e.g. "<setId>-weight" or "<setId>-rightReps"), else as prefilled
export const isPrefilled = (entered, set, { side, completedAt }, field) => completedAt == null &&
  !entered.has(`${set.id}-${sideField(side, field)}`)

// Symbol of the execution feedback stored at the exercise ('POSITIVE' | 'NEGATIVE')
export const feedbackIcons = { POSITIVE: icons.tracker.feedbackClean, NEGATIVE: icons.tracker.feedbackIssue }

// Exercise of a group; "Unbekannte Übung" when it is not stored
export const groupName = (t, group) => group.exercise?.name ?? t('workout.unknownExercise')

// "Danach" of a guided step, the step that follows the check (next, another open step or null): the next set of the
// same exercise "Satz 3 · 8–12 Wdh. · 60 kg", its warm-up, another exercise "<Übung> · 3 Sätze", or finishing the workout.
// side: the side the check confirms, null for a bilateral set. The first side leads to the other one ("Rechts, ohne
// Pause"), the second one to the rest ("Pause 2:00, dann Satz 3")
export function nextStepText (t, format, step, next, side) {
  if (side != null && !isSetStarted(step.set)) {
    return t('workout.guided.nextSide', { side: t(`workout.sides.${side === 'left' ? 'right' : 'left'}`) })
  }
  if (next == null) {
    return t('workout.guided.nextFinish')
  }
  if (side != null && step.set.completedAt == null && step.set.restSeconds > 0) {
    return t('workout.guided.nextAfterRest', {
      rest: format.formatDuration(step.set.restSeconds),
      next: next.group === step.group ? t('workout.overview.set', { number: next.set.setNumber }) : groupName(t, next.group)
    })
  }
  if (next.group !== step.group) {
    return t('workout.guided.nextExercise', { exercise: groupName(t, next.group) }, next.group.sets.length)
  }
  return next.kind === 'warmup'
    ? t('workout.warmup.label')
    : t('workout.guided.nextSet', { number: next.set.setNumber, target: targetLine(t, format, next.set) })
}

// One side of the set is done
export const isHalfDone = set => set.completedAt == null && isSetStarted(set)

// Dot of a set in UiStepDots
export function setDot (set) {
  if (isHalfDone(set)) {
    return 'half'
  }
  return set.completedAt == null ? 'open' : 'done'
}

// Dots of the sets of the exercise of a guided step: the set of the step is the current one, unless it is half done
export const stepDots = step => step.group.sets.map(set => (set === step.set && !isHalfDone(set) ? 'current' : setDot(set)))

// Accessible name of the dots with the partial progress: "1/3 Sätze · ein Satz zur Hälfte"
export function dotsLabel (t, text, sets) {
  const half = sets.filter(isHalfDone).length
  return half === 0 ? text : `${text} · ${t('workout.halfSets', half)}`
}

// Mode the sets of an exercise that are not started can be switched to: true for unilateral, false for bilateral, null
// when the exercise allows one mode only (or is not stored) or every set is started
export function switchTarget ({ exercise, sets }) {
  const set = sets.find(item => !isSetStarted(item))
  return exercise?.laterality !== 'EITHER' || set == null ? null : !set.unilateral
}

// The switch as list of menu actions, empty while it is not possible
export function switchActions (t, group) {
  const unilateral = switchTarget(group)
  if (unilateral == null) {
    return []
  }
  return [{
    key: 'switch-mode',
    label: t(unilateral ? 'workout.actions.toUnilateral' : 'workout.actions.toBilateral'),
    icon: unilateral ? icons.tracker.muscle : icons.tracker.exercise
  }]
}

// The exercise is trained unilaterally: the mode of its next set that is not started, else of its last set
export const isGroupUnilateral = ({ sets }) => (sets.find(set => !isSetStarted(set)) ?? sets.at(-1)).unilateral
