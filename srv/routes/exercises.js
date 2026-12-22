const { validate } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const { MUSCLE_GROUPS, EXERCISE_CATEGORIES, EQUIPMENT, EXERCISE_LATERALITIES, EXECUTION_FEEDBACKS } = require('../constants/exercise-options')
const service = require('../services/exercises')

const exerciseFields = {
  name: { type: 'STRING', notNull: true },
  description: { type: 'STRING', notNull: true },
  muscleGroups: Object.assign([{ type: 'STRING', values: MUSCLE_GROUPS }], { notNull: true }),
  category: { type: 'STRING', notNull: true, values: EXERCISE_CATEGORIES },
  equipment: { type: 'STRING', values: EQUIPMENT },
  laterality: { type: 'STRING', notNull: true, values: EXERCISE_LATERALITIES },
  videoUrl: { type: 'STRING' },
  recommendedRestSeconds: { type: 'NUMBER' }
}

module.exports = (app) => {
  app.get('/api/exercises/snapshot', authorize([USER_ROLES.USER]), service.getExerciseSnapshot)

  app.post('/api/exercises', authorize([USER_ROLES.USER]), validate({
    ...exerciseFields,
    id: { type: 'UUID', required: true },
    name: { type: 'STRING', required: true },
    category: { type: 'STRING', required: true, values: EXERCISE_CATEGORIES },
    forkedFromId: { type: 'STRING' }
  }), service.createExercise)

  app.patch('/api/exercises/:id', authorize([USER_ROLES.USER]), validate(exerciseFields), service.updateExercise)

  app.delete('/api/exercises/:id', authorize([USER_ROLES.USER]), service.deleteExercise)

  app.put('/api/exercises/:id/favorite', authorize([USER_ROLES.USER]), validate({
    isFavorite: { type: 'BOOLEAN', required: true }
  }), service.setFavorite)

  app.put('/api/exercises/:id/execution-feedback', authorize([USER_ROLES.USER]), validate({
    feedback: { type: 'STRING', required: true, values: EXECUTION_FEEDBACKS }
  }), service.setExecutionFeedback)

  app.post('/api/exercises/:id/notes', authorize([USER_ROLES.USER]), validate({
    id: { type: 'UUID', required: true },
    note: { type: 'STRING', required: true },
    createdAt: { type: 'TIMESTAMP', required: true }
  }), service.createNote)

  app.patch('/api/exercises/:id/notes/:noteId', authorize([USER_ROLES.USER]), validate({
    note: { type: 'STRING', required: true }
  }), service.updateNote)

  app.delete('/api/exercises/:id/notes/:noteId', authorize([USER_ROLES.USER]), service.deleteNote)
}
