const fs = require('fs')
const path = require('path')
const prisma = require('../prisma')
const LOG = new Logger('SEED-EXERCISES')

const CATALOG_DIR = path.join(__dirname, '../exercise-catalog')

// Muscle group of the figure, the filters and the statistics for each muscle that is no group itself
const GROUP_OF_MUSCLE = {
  FRONT_DELTS: 'SHOULDERS',
  SIDE_DELTS: 'SHOULDERS',
  REAR_DELTS: 'SHOULDERS',
  ROTATOR_CUFF: 'SHOULDERS',
  LATS: 'BACK',
  UPPER_BACK: 'BACK',
  TRAPS: 'BACK',
  LOWER_BACK: 'BACK',
  NECK: 'BACK',
  HIP_FLEXORS: 'ABS',
  ABDUCTORS: 'GLUTES',
  ADDUCTORS: 'GLUTES'
}

// System exercises from before the catalog: the seed turns them into their catalog entry, so plans and workouts keep them
const LEGACY_NAMES = {
  'barbell-incline-bench-press': ['Incline barbell bench press', 'Schrägbankdrücken (Langhantel)'],
  'pec-deck': ['Pec deck machine', 'Butterfly (Maschine)'],
  'hack-squat': ['Hack squat', 'Hackenschmidt-Kniebeuge'],
  'leg-extension': ['Leg extension machine', 'Beinstrecker (Maschine)'],
  'cable-rope-pushdown': ['Cable triceps pushdown', 'Trizepsdrücken am Seil'],
  'machine-lateral-raise': ['Machine lateral raise', 'Seitheben (Maschine)'],
  'wide-grip-lat-pulldown': ['Wide-grip lat pulldown', 'Latzug breit'],
  'seated-cable-row': ['Close-grip cable row', 'Rudern eng (Kabel)'],
  'wide-grip-seated-cable-row': ['Wide-grip cable row', 'Rudern breit (Kabel)'],
  'machine-biceps-curl': ['Biceps curl machine', 'Bizepsmaschine'],
  'machine-crunch': ['Ab crunch machine', 'Crunchmaschine'],
  'barbell-romanian-deadlift': ['Romanian deadlift (barbell)', 'Rumänisches Kreuzheben (Langhantel)'],
  'lying-leg-curl': ['Leg curl machine', 'Beinbeuger (Maschine)'],
  'reverse-pec-deck': ['Reverse pec deck machine', 'Reverse Butterfly (Maschine)']
}

// Own exercises of the old web app (production dump) that are in the catalog now, adopted the same way to keep their history
const LEGACY_OWN_IDS = {
  'machine-chest-press': 'cmnefvb3v0093md1e0l5wnp7q',
  'machine-shoulder-press': 'cmnsmidzi00g9md1ezu0h4hkv',
  'machine-seated-dip': 'cmnsmj2bm00gbmd1eldducjg0'
}

const catalog = fs.readdirSync(CATALOG_DIR)
  .filter(file => file.endsWith('.json'))
  .flatMap(file => JSON.parse(fs.readFileSync(path.join(CATALOG_DIR, file), 'utf8')))

const toMuscleGroups = ({ primaryMuscles, secondaryMuscles }) =>
  [...new Set([...primaryMuscles, ...secondaryMuscles].map(muscle => GROUP_OF_MUSCLE[muscle] ?? muscle))]

const toTexts = (entry, locale) => ({
  name: entry.name[locale],
  description: entry.instructions[locale].map((step, index) => `${index + 1}. ${step}`).join('\n'),
  summary: entry.summary[locale],
  searchTerms: entry.searchTerms[locale]
})

// The exercise itself holds the English texts, every other language is a translation
const systemExercises = catalog.map(entry => ({
  catalogKey: entry.key,
  ...toTexts(entry, 'en'),
  muscleGroups: toMuscleGroups(entry),
  primaryMuscles: entry.primaryMuscles,
  secondaryMuscles: entry.secondaryMuscles,
  category: entry.category,
  equipment: entry.equipment,
  laterality: entry.laterality,
  recommendedRestSeconds: entry.recommendedRestSeconds,
  isSystem: true
}))

const adoptLegacyExercises = () => prisma.$transaction([
  ...Object.entries(LEGACY_NAMES).map(([catalogKey, names]) =>
    prisma.exercise.updateMany({ where: { isSystem: true, catalogKey: null, name: { in: names } }, data: { catalogKey } })),
  ...Object.entries(LEGACY_OWN_IDS).map(([catalogKey, id]) =>
    prisma.exercise.updateMany({ where: { id, catalogKey: null }, data: { catalogKey, createdById: null } }))
])

const loadCatalogExercises = () => prisma.exercise.findMany({ where: { catalogKey: { not: null } }, select: { id: true, catalogKey: true } })

const replaceTranslations = async () => {
  const idOf = new Map((await loadCatalogExercises()).map(exercise => [exercise.catalogKey, exercise.id]))
  await prisma.$transaction([
    prisma.exerciseTranslation.deleteMany({ where: { exerciseId: { in: catalog.map(entry => idOf.get(entry.key)) } } }),
    prisma.exerciseTranslation.createMany({
      data: catalog.map(entry => ({ exerciseId: idOf.get(entry.key), locale: 'de', ...toTexts(entry, 'de') }))
    })
  ])
}

async function seedExercises () {
  LOG.info('Seeding exercises...')
  await adoptLegacyExercises()
  const existingKeys = new Set((await loadCatalogExercises()).map(exercise => exercise.catalogKey))
  const updates = systemExercises.filter(exercise => existingKeys.has(exercise.catalogKey))
  const { count } = await prisma.exercise.createMany({ data: systemExercises, skipDuplicates: true })
  await prisma.$transaction(updates.map(data => prisma.exercise.update({ where: { catalogKey: data.catalogKey }, data })))
  await replaceTranslations()
  LOG.info(`Exercise seeding complete: ${count} created, ${updates.length} updated`)
}

module.exports = { seedExercises, systemExercises, catalog }
