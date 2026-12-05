const { validateQuery } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const { WORKOUT_DAY_TYPES } = require('../constants/exercise-options')
const service = require('../services/stats')

module.exports = (app) => {
  app.get('/api/stats/workouts-trend', authorize([USER_ROLES.USER]), validateQuery({
    range: { type: 'STRING' }
  }), service.getWorkoutsTrend)

  app.get('/api/stats/exercise-trend', authorize([USER_ROLES.USER]), validateQuery({
    range: { type: 'STRING' },
    exerciseId: { type: 'STRING' },
    planId: { type: 'STRING' },
    dayType: { type: 'STRING', values: WORKOUT_DAY_TYPES }
  }), service.getExerciseTrend)

  app.get('/api/stats/muscle-group-trend', authorize([USER_ROLES.USER]), validateQuery({
    range: { type: 'STRING' },
    muscleGroup: { type: 'STRING', required: true }
  }), service.getMuscleGroupTrend)
}
