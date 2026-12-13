// Enum values of the exercise fields (prisma/schema.prisma) and their option lists for the kit selects
export const muscleGroups = ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'ABS', 'OBLIQUES', 'QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES']
export const equipments = ['BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT', 'KETTLEBELL', 'BAND', 'OTHER']
export const categories = ['COMPOUND', 'ISOLATION', 'CARDIO', 'STRETCHING']

export const toOptions = (t, section, values) => values.map(value => ({ value, label: t(`${section}.${value}`) }))

export const muscleLabels = t => Object.fromEntries(muscleGroups.map(key => [key, t(`muscleGroups.${key}`)]))

// "Muskelgruppen · Ausrüstung · Kategorie" without the missing parts
export const exerciseSummary = (t, exercise) => [
  exercise.muscleGroups.map(key => t(`muscleGroups.${key}`)).join(', '),
  exercise.equipment && t(`equipment.${exercise.equipment}`),
  t(`categories.${exercise.category}`)
].filter(Boolean).join(' · ')
