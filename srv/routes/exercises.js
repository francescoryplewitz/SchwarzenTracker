const { validate, validateQuery } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const { MUSCLE_GROUPS, EXERCISE_CATEGORIES, EQUIPMENT } = require('../constants/exercise-options')
const service = require('../services/exercises')

module.exports = (app) => {
  app.get('/api/exercises', authorize([USER_ROLES.USER]), validateQuery({
    search: { type: 'STRING' },
    muscleGroup: { type: 'STRING', values: MUSCLE_GROUPS },
    equipment: { type: 'STRING', values: EQUIPMENT },
    category: { type: 'STRING', values: EXERCISE_CATEGORIES },
    onlyFavorites: { type: 'BOOLEAN' },
    onlyOwn: { type: 'BOOLEAN' },
    count: { type: 'BOOLEAN' },
    skip: { type: 'NUMBER' }
  }), service.getExercises)

  app.get('/api/exercises/:id', authorize([USER_ROLES.USER]), service.getExercise)

  app.post('/api/exercises', authorize([USER_ROLES.USER]), validate({
    name: { type: 'STRING', required: true },
    description: { type: 'STRING', required: true },
    muscleGroups: [{ type: 'STRING', values: MUSCLE_GROUPS }],
    category: { type: 'STRING', required: true, values: EXERCISE_CATEGORIES },
    equipment: { type: 'STRING', values: EQUIPMENT },
    videoUrl: { type: 'STRING' },
    recommendedRestSeconds: { type: 'NUMBER' }
  }), service.createExercise)

  app.patch('/api/exercises/:id', authorize([USER_ROLES.USER]), validate({
    name: { type: 'STRING' },
    description: { type: 'STRING' },
    muscleGroups: [{ type: 'STRING', values: MUSCLE_GROUPS }],
    category: { type: 'STRING', values: EXERCISE_CATEGORIES },
    equipment: { type: 'STRING', values: EQUIPMENT },
    videoUrl: { type: 'STRING' },
    recommendedRestSeconds: { type: 'NUMBER' }
  }), service.updateExercise)

  app.get('/api/exercises/:id/note-history', authorize([USER_ROLES.USER]), service.getExerciseNoteHistory)

  app.post('/api/exercises/:id/note', authorize([USER_ROLES.USER]), validate({
    note: { type: 'STRING', required: true }
  }), service.createExerciseNote)

  app.patch('/api/exercises/:id/note/:noteId', authorize([USER_ROLES.USER]), validate({
    note: { type: 'STRING', required: true }
  }), service.updateExerciseNote)

  app.delete('/api/exercises/:id', authorize([USER_ROLES.USER]), service.deleteExercise)

  app.post('/api/exercises/:id/fork', authorize([USER_ROLES.USER]), service.forkExercise)

  app.post('/api/exercises/:id/variants', authorize([USER_ROLES.USER]), validate({
    title: { type: 'STRING', required: true },
    description: { type: 'STRING' },
    equipment: { type: 'STRING', values: EQUIPMENT }
  }), service.addVariant)

  app.post('/api/exercises/:id/favorite', authorize([USER_ROLES.USER]), service.addFavorite)
  app.delete('/api/exercises/:id/favorite', authorize([USER_ROLES.USER]), service.removeFavorite)
}
