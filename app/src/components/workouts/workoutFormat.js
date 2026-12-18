// Texts of the running workout (UI-17)

// "6–8 × 82,5 kg", "8 × 80 kg" or "10–12" without target weight
export function targetText (t, format, set) {
  const reps = set.targetMinReps === set.targetMaxReps
    ? String(set.targetMaxReps)
    : t('workout.targetReps', { min: set.targetMinReps, max: set.targetMaxReps })
  return set.targetWeight == null ? reps : t('workout.targetWithWeight', { reps, weight: format.formatNumber(set.targetWeight) })
}

// Weight and reps of a set as value button text; '–' while not set
export const weightText = (format, set) => (set.weight == null ? '–' : format.formatNumber(set.weight))
export const repsText = set => (set.reps == null ? '–' : String(set.reps))
