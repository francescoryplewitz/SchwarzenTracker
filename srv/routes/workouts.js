const { validate } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const { WORKOUT_STATUSES, WORKOUT_DAY_TYPES } = require('../constants/exercise-options')
const { WORKOUT_SET_LIMITS, WORKOUT_EXERCISE_LIMITS, WORKOUT_LIMITS } = require('../constants/workout-options')
const service = require('../services/workouts')
const structure = require('../services/workout-structure')

const { setNumber, sortOrder, weight, reps, rightWeight, rightReps, targetWeight, targetMinReps, targetMaxReps, restSeconds } = WORKOUT_SET_LIMITS

const workoutFields = {
  status: { type: 'STRING', notNull: true, values: WORKOUT_STATUSES },
  completedAt: { type: 'TIMESTAMP' },
  pausedAt: { type: 'TIMESTAMP' },
  totalPausedMs: { type: 'NUMBER', notNull: true, ...WORKOUT_LIMITS.totalPausedMs }
}

const setFields = {
  weight: { type: 'NUMBER', ...weight },
  reps: { type: 'NUMBER', ...reps },
  completedAt: { type: 'TIMESTAMP' },
  unilateral: { type: 'BOOLEAN', notNull: true },
  rightWeight: { type: 'NUMBER', ...rightWeight },
  rightReps: { type: 'NUMBER', ...rightReps },
  leftCompletedAt: { type: 'TIMESTAMP' },
  rightCompletedAt: { type: 'TIMESTAMP' }
}

const setCreateFields = {
  ...setFields,
  id: { type: 'UUID', required: true },
  planExerciseId: { type: 'STRING' },
  exerciseId: { type: 'STRING', required: true },
  setNumber: { type: 'NUMBER', required: true, ...setNumber },
  sortOrder: { type: 'NUMBER', required: true, ...sortOrder },
  targetWeight: { type: 'NUMBER', ...targetWeight },
  targetMinReps: { type: 'NUMBER', required: true, ...targetMinReps },
  targetMaxReps: { type: 'NUMBER', required: true, ...targetMaxReps },
  restSeconds: { type: 'NUMBER', required: true, ...restSeconds }
}

const exerciseCreateFields = {
  id: { type: 'UUID', required: true },
  exerciseId: { type: 'STRING', required: true },
  warmupRestSeconds: { type: 'NUMBER', required: true, ...WORKOUT_EXERCISE_LIMITS.warmupRestSeconds }
}

module.exports = (app) => {
  app.get('/api/workouts/snapshot', authorize([USER_ROLES.USER]), service.getWorkoutSnapshot)

  app.post('/api/workouts', authorize([USER_ROLES.USER]), validate({
    ...workoutFields,
    id: { type: 'UUID', required: true },
    planId: { type: 'STRING' },
    planName: { type: 'STRING', required: true, minLength: 1 },
    dayType: { type: 'STRING', values: WORKOUT_DAY_TYPES },
    startedAt: { type: 'TIMESTAMP', required: true },
    sets: Object.assign([setCreateFields], { required: true }),
    exercises: Object.assign([exerciseCreateFields], { required: true })
  }), service.createWorkout)

  app.patch('/api/workouts/:id', authorize([USER_ROLES.USER]), validate(workoutFields), service.updateWorkout)

  app.delete('/api/workouts/:id', authorize([USER_ROLES.USER]), service.deleteWorkout)

  app.patch('/api/workouts/:id/sets/:setId', authorize([USER_ROLES.USER]), validate(setFields), service.updateWorkoutSet)

  app.patch('/api/workouts/:id/exercises/:workoutExerciseId', authorize([USER_ROLES.USER]), validate({
    warmupCompletedAt: { type: 'TIMESTAMP' }
  }), service.updateWorkoutExercise)

  app.post('/api/workouts/:id/sets', authorize([USER_ROLES.USER]), validate(setCreateFields), structure.createWorkoutSet)

  app.delete('/api/workouts/:id/sets/:setId', authorize([USER_ROLES.USER]), structure.deleteWorkoutSet)

  app.post('/api/workouts/:id/exercises', authorize([USER_ROLES.USER]), validate({
    ...exerciseCreateFields,
    sets: Object.assign([setCreateFields], { required: true })
  }), structure.createWorkoutExercise)

  app.delete('/api/workouts/:id/exercises/:workoutExerciseId', authorize([USER_ROLES.USER]), structure.deleteWorkoutExercise)

  app.put('/api/workouts/:id/exercise-order', authorize([USER_ROLES.USER]), validate({
    ids: Object.assign([{ type: 'UUID' }], { required: true })
  }), structure.setWorkoutExerciseOrder)
}
