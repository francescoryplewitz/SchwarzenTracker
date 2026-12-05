const { validate, validateQuery } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const service = require('../services/plans')

module.exports = (app) => {
  app.get('/api/plans', authorize([USER_ROLES.USER]), validateQuery({
    search: { type: 'STRING' },
    onlyFavorites: { type: 'BOOLEAN' },
    onlyOwn: { type: 'BOOLEAN' },
    onlySystem: { type: 'BOOLEAN' },
    muscleGroups: { type: 'STRING' },
    count: { type: 'BOOLEAN' },
    skip: { type: 'NUMBER' }
  }), service.getPlans)

  app.get('/api/plans/:id', authorize([USER_ROLES.USER]), service.getPlan)

  app.post('/api/plans', authorize([USER_ROLES.USER]), validate({
    name: { type: 'STRING', required: true },
    description: { type: 'STRING' }
  }), service.createPlan)

  app.patch('/api/plans/:id', authorize([USER_ROLES.USER]), validate({
    name: { type: 'STRING' },
    description: { type: 'STRING' }
  }), service.updatePlan)

  app.delete('/api/plans/:id', authorize([USER_ROLES.USER]), service.deletePlan)

  app.post('/api/plans/:id/copy', authorize([USER_ROLES.USER]), service.copyPlan)

  app.post('/api/plans/:id/exercises', authorize([USER_ROLES.USER]), validate({
    exerciseId: { type: 'STRING', required: true },
    sets: { type: 'NUMBER' },
    minReps: { type: 'NUMBER' },
    maxReps: { type: 'NUMBER' },
    targetWeight: { type: 'NUMBER' },
    restSeconds: { type: 'NUMBER' },
    notes: { type: 'STRING' },
    dayType: { type: 'STRING' }
  }), service.addExercise)

  // reorder must be before :exerciseId to avoid route collision
  app.patch('/api/plans/:id/exercises/reorder', authorize([USER_ROLES.USER]), validate({
    order: { type: 'ARRAY', required: true }
  }), service.reorderExercises)

  app.patch('/api/plans/:id/exercises/:exerciseId', authorize([USER_ROLES.USER]), validate({
    sets: { type: 'NUMBER' },
    minReps: { type: 'NUMBER' },
    maxReps: { type: 'NUMBER' },
    targetWeight: { type: 'NUMBER' },
    restSeconds: { type: 'NUMBER' },
    notes: { type: 'STRING' },
    dayType: { type: 'STRING' }
  }), service.updatePlanExercise)

  app.delete('/api/plans/:id/exercises/:exerciseId', authorize([USER_ROLES.USER]), service.removeExercise)

  app.post('/api/plans/:id/favorite', authorize([USER_ROLES.USER]), service.addFavorite)
  app.delete('/api/plans/:id/favorite', authorize([USER_ROLES.USER]), service.removeFavorite)
}
