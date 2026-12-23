const { validate } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const { PLAN_DAY_TYPES, PLAN_EXERCISE_LIMITS } = require('../constants/plan-options')
const service = require('../services/plans')

const { sets, minReps, maxReps, targetWeight, restSeconds, warmupRestSeconds } = PLAN_EXERCISE_LIMITS

const planExerciseFields = {
  dayType: { type: 'STRING', notNull: true, values: PLAN_DAY_TYPES },
  sets: { type: 'NUMBER', notNull: true, ...sets },
  minReps: { type: 'NUMBER', notNull: true, ...minReps },
  maxReps: { type: 'NUMBER', notNull: true, ...maxReps },
  targetWeight: { type: 'NUMBER', ...targetWeight },
  restSeconds: { type: 'NUMBER', ...restSeconds },
  warmupRestSeconds: { type: 'NUMBER', ...warmupRestSeconds },
  unilateral: { type: 'BOOLEAN', notNull: true },
  notes: { type: 'STRING' }
}

const planExerciseCreateFields = {
  ...planExerciseFields,
  id: { type: 'UUID', required: true },
  exerciseId: { type: 'STRING', required: true },
  sortOrder: { type: 'NUMBER', required: true, min: 0, max: 10000 }
}

module.exports = (app) => {
  app.get('/api/plans/snapshot', authorize([USER_ROLES.USER]), service.getPlanSnapshot)

  app.post('/api/plans', authorize([USER_ROLES.USER]), validate({
    id: { type: 'UUID', required: true },
    name: { type: 'STRING', required: true, minLength: 1 },
    description: { type: 'STRING' },
    exercises: Object.assign([planExerciseCreateFields], { notNull: true })
  }), service.createPlan)

  app.patch('/api/plans/:id', authorize([USER_ROLES.USER]), validate({
    name: { type: 'STRING', notNull: true, minLength: 1 },
    description: { type: 'STRING' }
  }), service.updatePlan)

  app.delete('/api/plans/:id', authorize([USER_ROLES.USER]), service.deletePlan)

  app.put('/api/plans/:id/favorite', authorize([USER_ROLES.USER]), validate({
    isFavorite: { type: 'BOOLEAN', required: true }
  }), service.setFavorite)

  // STRING: plan exercises from before the device ids still have a cuid
  app.put('/api/plans/:id/exercise-order', authorize([USER_ROLES.USER]), validate({
    ids: Object.assign([{ type: 'STRING' }], { required: true })
  }), service.setExerciseOrder)

  app.post('/api/plans/:id/exercises', authorize([USER_ROLES.USER]), validate(planExerciseCreateFields), service.createPlanExercise)

  app.patch('/api/plans/:id/exercises/:planExerciseId', authorize([USER_ROLES.USER]), validate(planExerciseFields), service.updatePlanExercise)

  app.delete('/api/plans/:id/exercises/:planExerciseId', authorize([USER_ROLES.USER]), service.deletePlanExercise)
}
