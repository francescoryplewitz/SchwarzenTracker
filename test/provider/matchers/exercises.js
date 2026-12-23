const { MUSCLE_GROUPS, MUSCLES, EXERCISE_CATEGORIES, EQUIPMENT, EXERCISE_LATERALITIES } = require('../../../srv/constants/exercise-options')

// Matcher functions for validating API response structure
// Used by provider tests to ensure contract between client and server

const isString = (v) => typeof v === 'string'
const isBoolean = (v) => typeof v === 'boolean'
const isArray = (v) => Array.isArray(v)
const isOptionalString = (v) => v === null || typeof v === 'string'
const isOptionalNumber = (v) => v === null || typeof v === 'number'
const isOneOf = (values) => (v) => values.includes(v)
const EXECUTION_FEEDBACKS = ['POSITIVE', 'NEGATIVE']

// Matcher for a note of the user on an exercise (embedded in the exercise record and note responses)
const exerciseNoteMatcher = {
  id: isString,
  exerciseId: isString,
  note: isString,
  createdAt: isString,
  updatedAt: isString
}

const matchesExactly = (obj, matcher) => validateAgainstMatcher(obj, matcher).length === 0 &&
  Object.keys(obj).length === Object.keys(matcher).length

// Matcher for an exercise record (snapshot, create and patch responses)
const exerciseRecordMatcher = {
  id: isString,
  name: isString,
  description: isString,
  summary: isString,
  searchTerms: (v) => isArray(v) && v.every(isString),
  muscleGroups: (v) => isArray(v) && v.every(isOneOf(MUSCLE_GROUPS)),
  primaryMuscles: (v) => isArray(v) && v.every(isOneOf(MUSCLES)),
  secondaryMuscles: (v) => isArray(v) && v.every(isOneOf(MUSCLES)),
  category: isOneOf(EXERCISE_CATEGORIES),
  equipment: (v) => v === null || EQUIPMENT.includes(v),
  laterality: isOneOf(EXERCISE_LATERALITIES),
  videoUrl: isOptionalString,
  recommendedRestSeconds: isOptionalNumber,
  isSystem: isBoolean,
  forkedFromId: isOptionalString,
  createdById: isOptionalNumber,
  isFavorite: isBoolean,
  executionFeedback: (v) => v === null || EXECUTION_FEEDBACKS.includes(v),
  notes: (v) => isArray(v) && v.every(note => matchesExactly(note, exerciseNoteMatcher)),
  updatedAt: isString
}

// Matcher for the favorite state (PUT /api/exercises/:id/favorite)
const exerciseFavoriteMatcher = {
  exerciseId: isString,
  isFavorite: isBoolean
}

// Matcher for the execution feedback state (PUT /api/exercises/:id/execution-feedback)
const exerciseFeedbackMatcher = {
  exerciseId: isString,
  feedback: isOneOf(EXECUTION_FEEDBACKS)
}

// Matcher for error responses ({ code, message })
const apiErrorMatcher = {
  code: isString,
  message: isString
}

// Matcher for validation error responses ({ code, message, fieldErrors })
const validationErrorMatcher = {
  ...apiErrorMatcher,
  fieldErrors: (v) => typeof v === 'object' && Object.values(v).every(isString)
}

// Helper function to validate object against matcher
const validateAgainstMatcher = (obj, matcher, path = '') => {
  const errors = []

  for (const [key, validator] of Object.entries(matcher)) {
    const fullPath = path ? `${path}.${key}` : key
    const value = obj[key]

    if (!(key in obj)) {
      errors.push(`Missing field: ${fullPath}`)
      continue
    }

    if (!validator(value)) {
      errors.push(`Invalid type for ${fullPath}: got ${typeof value} (value: ${JSON.stringify(value)})`)
    }
  }

  return errors
}

module.exports = {
  exerciseRecordMatcher,
  exerciseFavoriteMatcher,
  exerciseFeedbackMatcher,
  exerciseNoteMatcher,
  apiErrorMatcher,
  validationErrorMatcher,
  validateAgainstMatcher
}
