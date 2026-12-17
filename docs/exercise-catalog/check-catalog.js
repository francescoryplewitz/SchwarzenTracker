const fs = require('fs')
const path = require('path')

const GROUPS = {
  chest: ['CHEST'],
  shoulders: ['FRONT_DELTS', 'SIDE_DELTS', 'REAR_DELTS', 'ROTATOR_CUFF'],
  back: ['LATS', 'UPPER_BACK', 'TRAPS', 'LOWER_BACK'],
  biceps: ['BICEPS'],
  triceps: ['TRICEPS'],
  forearms: ['FOREARMS'],
  core: ['ABS', 'OBLIQUES', 'HIP_FLEXORS'],
  quads: ['QUADS'],
  hamstrings: ['HAMSTRINGS'],
  glutes: ['GLUTES', 'ABDUCTORS', 'ADDUCTORS'],
  calves: ['CALVES'],
  neck: ['NECK']
}
const MUSCLES = Object.values(GROUPS).flat()
const EQUIPMENT = ['BARBELL', 'EZ_BAR', 'TRAP_BAR', 'DUMBBELL', 'KETTLEBELL', 'CABLE', 'MACHINE', 'SMITH_MACHINE', 'LANDMINE', 'BODYWEIGHT', 'BAND', 'SUSPENSION', 'PLATE', 'STABILITY_BALL', 'OTHER']
const CATEGORIES = ['COMPOUND', 'ISOLATION']
const LATERALITY = ['BILATERAL', 'UNILATERAL', 'EITHER']
const REST_SECONDS = { COMPOUND: [240, 120], ISOLATION: [120] }

const errors = []
const keys = new Set()
const names = new Set()

const isText = value => typeof value === 'string' && value.trim().length > 0
const words = value => value.toLowerCase().replace(/[^a-z0-9 -]/g, '').split(/[ -]+/).filter(Boolean).sort().join(' ')
const isTerms = value => Array.isArray(value) && value.every(isText) && new Set(value.map(term => term.toLowerCase())).size === value.length
const isSteps = value => Array.isArray(value) && value.length >= 5 && value.length <= 8 && value.every(isText)

function checkEntry (group, entry) {
  const fail = message => errors.push(`${group}/${entry.key}: ${message}`)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.key)) fail('key is not kebab-case')
  if (keys.has(entry.key)) fail('duplicate key')
  if (words(entry.key) !== words(entry.name?.en || '')) fail('key does not match name.en')
  keys.add(entry.key)
  for (const locale of ['de', 'en']) {
    if (!isText(entry.name?.[locale])) fail(`name.${locale} missing`)
    if (!isText(entry.summary?.[locale])) fail(`summary.${locale} missing`)
    if (!isSteps(entry.instructions?.[locale])) fail(`instructions.${locale} needs 5-8 steps`)
    if (!isTerms(entry.searchTerms?.[locale])) fail(`searchTerms.${locale} must be a list of unique terms`)
    if (entry.searchTerms?.[locale]?.some(term => term.toLowerCase() === entry.name?.[locale]?.toLowerCase())) fail(`searchTerms.${locale} repeats the name`)
    const name = `${locale}:${entry.name?.[locale]?.toLowerCase()}`
    if (names.has(name)) fail(`duplicate name ${name}`)
    names.add(name)
  }
  if (entry.instructions?.de?.length !== entry.instructions?.en?.length) fail('de and en step count differ')
  if (!entry.primaryMuscles?.length || entry.primaryMuscles.length > 2) fail('primaryMuscles needs 1-2 entries')
  for (const muscle of [...(entry.primaryMuscles || []), ...(entry.secondaryMuscles || [])]) {
    if (!MUSCLES.includes(muscle)) fail(`unknown muscle ${muscle}`)
  }
  if (entry.secondaryMuscles?.some(muscle => entry.primaryMuscles.includes(muscle))) fail('muscle is primary and secondary')
  if (!GROUPS[group].includes(entry.primaryMuscles?.[0])) fail(`first primary muscle does not belong to ${group}`)
  if (!CATEGORIES.includes(entry.category)) fail(`unknown category ${entry.category}`)
  if (group === 'core' && entry.category !== 'ISOLATION') fail('core exercises are ISOLATION')
  if (!EQUIPMENT.includes(entry.equipment)) fail(`unknown equipment ${entry.equipment}`)
  if (!LATERALITY.includes(entry.laterality)) fail(`unknown laterality ${entry.laterality}`)
  if (!REST_SECONDS[entry.category]?.includes(entry.recommendedRestSeconds)) fail(`recommendedRestSeconds must be ${REST_SECONDS[entry.category]?.join(' or ')}`)
  if (!Array.isArray(entry.sources?.wger) || !Array.isArray(entry.sources?.freeExerciseDb)) fail('sources.wger and sources.freeExerciseDb must be lists')
}

let total = 0
for (const group of Object.keys(GROUPS)) {
  const file = path.join(__dirname, `${group}.json`)
  if (!fs.existsSync(file)) continue
  const entries = JSON.parse(fs.readFileSync(file, 'utf8'))
  entries.forEach(entry => checkEntry(group, entry))
  total += entries.length
  console.log(`${group}: ${entries.length}`)
}

console.log(`total: ${total}`)
if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
