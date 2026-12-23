// Enum values of the exercise fields (prisma/schema.prisma) and their option lists for the kit selects
export const muscleGroups = ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'ABS', 'OBLIQUES', 'QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES']
export const equipments = ['BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT', 'KETTLEBELL', 'BAND', 'EZ_BAR', 'TRAP_BAR', 'SMITH_MACHINE',
  'LANDMINE', 'SUSPENSION', 'PLATE', 'STABILITY_BALL', 'OTHER']
export const categories = ['COMPOUND', 'ISOLATION', 'CARDIO', 'STRETCHING']
export const lateralities = ['BILATERAL', 'UNILATERAL', 'EITHER']

export const toOptions = (t, section, values) => values.map(value => ({ value, label: t(`${section}.${value}`) }))

export const muscleLabels = t => Object.fromEntries(muscleGroups.map(key => [key, t(`muscleGroups.${key}`)]))

// "Ausrüstung · Kategorie" without a missing equipment; the muscle groups show as figure and group heading
export const exerciseSummary = (t, exercise) => [
  exercise.equipment && t(`equipment.${exercise.equipment}`),
  t(`categories.${exercise.category}`)
].filter(Boolean).join(' · ')

// Values of the muscle figure when the groups only count as used or not used
export const muscleValues = groups => Object.fromEntries(groups.map(key => [key, 1]))

// Exercises per muscle group in the order of muscleGroups. Every exercise stands once, under its first group (the main
// muscle) or, with a muscle filter, under its first filtered group; exercises without muscle group come last (NONE)
export function groupExercises (exercises, filteredGroups) {
  const groupOf = exercise => exercise.muscleGroups.find(key => filteredGroups.includes(key)) ?? exercise.muscleGroups[0] ?? 'NONE'
  return [...muscleGroups, 'NONE']
    .map(key => ({ key, exercises: exercises.filter(exercise => groupOf(exercise) === key) }))
    .filter(group => group.exercises.length > 0)
}
