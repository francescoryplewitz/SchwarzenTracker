// Limits of workout values, mirrored from srv/constants/workout-options.js (#12)
export const WORKOUT_SET_LIMITS = {
  setNumber: { min: 1, max: 100, step: 1 },
  weight: { min: 0, max: 500, step: 0.5 },
  reps: { min: 0, max: 100, step: 1 },
  restSeconds: { min: 0, max: 600, step: 1 }
}

export const WORKOUT_EXERCISE_LIMITS = {
  warmupRestSeconds: { min: 0, max: 600, step: 1 }
}

export const WORKOUT_STATUSES = {
  inProgress: 'IN_PROGRESS',
  paused: 'PAUSED',
  completed: 'COMPLETED',
  abandoned: 'ABANDONED'
}

// Workouts of the history
export const finishedStatuses = [WORKOUT_STATUSES.completed, WORKOUT_STATUSES.abandoned]
