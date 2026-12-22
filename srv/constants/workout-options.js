// Limits of workout values, step is checked by the workout service (#12)
const WORKOUT_SET_LIMITS = {
  setNumber: { min: 1, max: 100, step: 1 },
  sortOrder: { min: 0, max: 10000, step: 1 },
  weight: { min: 0, max: 500, step: 0.5 },
  reps: { min: 0, max: 100, step: 1 },
  rightWeight: { min: 0, max: 500, step: 0.5 },
  rightReps: { min: 0, max: 100, step: 1 },
  targetWeight: { min: 0, max: 500, step: 0.5 },
  targetMinReps: { min: 0, max: 100, step: 1 },
  targetMaxReps: { min: 0, max: 100, step: 1 },
  restSeconds: { min: 0, max: 600, step: 1 }
}

const WORKOUT_EXERCISE_LIMITS = {
  warmupRestSeconds: { min: 0, max: 600, step: 1 }
}

// totalPausedMs is stored as a 32 bit integer
const WORKOUT_LIMITS = {
  totalPausedMs: { min: 0, max: 2147483647, step: 1 }
}

module.exports = {
  WORKOUT_SET_LIMITS,
  WORKOUT_EXERCISE_LIMITS,
  WORKOUT_LIMITS
}
