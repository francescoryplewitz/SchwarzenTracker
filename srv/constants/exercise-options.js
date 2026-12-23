const { MuscleGroup, Muscle, ExerciseCategory, Equipment, ExerciseLaterality, WorkoutStatus, WorkoutDayType, ExerciseExecutionFeedback } = require('@prisma/client')

module.exports = {
  MUSCLE_GROUPS: Object.values(MuscleGroup),
  MUSCLES: Object.values(Muscle),
  EXERCISE_CATEGORIES: Object.values(ExerciseCategory),
  EQUIPMENT: Object.values(Equipment),
  EXERCISE_LATERALITIES: Object.values(ExerciseLaterality),
  WORKOUT_STATUSES: Object.values(WorkoutStatus),
  WORKOUT_DAY_TYPES: Object.values(WorkoutDayType),
  EXECUTION_FEEDBACKS: Object.values(ExerciseExecutionFeedback)
}
