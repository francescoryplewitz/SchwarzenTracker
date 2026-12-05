const { MuscleGroup, ExerciseCategory, Equipment, WorkoutStatus, WorkoutDayType } = require('@prisma/client')

module.exports = {
  MUSCLE_GROUPS: Object.values(MuscleGroup),
  EXERCISE_CATEGORIES: Object.values(ExerciseCategory),
  EQUIPMENT: Object.values(Equipment),
  WORKOUT_STATUSES: Object.values(WorkoutStatus),
  WORKOUT_DAY_TYPES: Object.values(WorkoutDayType)
}
