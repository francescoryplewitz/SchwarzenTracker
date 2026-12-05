const { validate, validateQuery } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const { WORKOUT_STATUSES } = require('../constants/exercise-options')
const service = require('../services/workouts')

module.exports = (app) => {
  app.get('/api/workouts', authorize([USER_ROLES.USER]), validateQuery({
    status: { type: 'STRING', values: WORKOUT_STATUSES },
    count: { type: 'BOOLEAN' },
    skip: { type: 'NUMBER' }
  }), service.getWorkouts)

  app.get('/api/workouts/active', authorize([USER_ROLES.USER]), service.getActiveWorkout)

  app.get('/api/workouts/start-options', authorize([USER_ROLES.USER]), validateQuery({
    planId: { type: 'STRING', required: true }
  }), service.getWorkoutStartOptions)

  app.get('/api/workouts/:id', authorize([USER_ROLES.USER]), service.getWorkout)

  app.post('/api/workouts', authorize([USER_ROLES.USER]), validate({
    planId: { type: 'STRING', required: true },
    dayType: { type: 'STRING' }
  }), service.createWorkout)

  app.patch('/api/workouts/:id', authorize([USER_ROLES.USER]), validate({
    action: { type: 'STRING', required: true },
    forceComplete: { type: 'BOOLEAN' }
  }), service.updateWorkoutStatus)

  app.patch('/api/workouts/:id/sets/:setId', authorize([USER_ROLES.USER]), validate({
    weight: { type: 'NUMBER' },
    reps: { type: 'NUMBER' }
  }), service.updateSet)

  app.post('/api/workouts/:id/sets/:setId/complete', authorize([USER_ROLES.USER]), service.completeSet)

  app.patch('/api/workouts/:id/exercises/:exerciseId/execution-feedback', authorize([USER_ROLES.USER]), validate({
    feedback: { type: 'STRING', required: true }
  }), service.updateExerciseExecutionFeedback)

  app.delete('/api/workouts/:id', authorize([USER_ROLES.USER]), service.deleteWorkout)
}
