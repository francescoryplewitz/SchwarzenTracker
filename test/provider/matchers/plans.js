const { PLAN_DAY_TYPES } = require('../../../srv/constants/plan-options')

// Matcher functions for validating API response structure
// Used by provider tests to ensure contract between client and server

const isString = (v) => typeof v === 'string'
const isNumber = (v) => typeof v === 'number'
const isBoolean = (v) => typeof v === 'boolean'
const isOptionalString = (v) => v === null || typeof v === 'string'
const isOptionalNumber = (v) => v === null || typeof v === 'number'

// Matcher for a plan exercise record (part of the plan record and plan exercise responses)
const planExerciseRecordMatcher = {
  id: isString,
  planId: isString,
  exerciseId: isString,
  dayType: (v) => PLAN_DAY_TYPES.includes(v),
  sortOrder: isNumber,
  sets: isNumber,
  minReps: isNumber,
  maxReps: isNumber,
  targetWeight: isOptionalNumber,
  restSeconds: isOptionalNumber,
  warmupRestSeconds: isOptionalNumber,
  unilateral: isBoolean,
  notes: isOptionalString,
  updatedAt: isString
}

// Matcher for a plan record (snapshot, create and patch responses), exercises are checked separately
const planRecordMatcher = {
  id: isString,
  name: isString,
  description: isOptionalString,
  isSystem: isBoolean,
  createdById: isOptionalNumber,
  isFavorite: isBoolean,
  updatedAt: isString,
  exercises: Array.isArray
}

// Matcher for the favorite state (PUT /api/plans/:id/favorite)
const planFavoriteMatcher = {
  planId: isString,
  isFavorite: isBoolean
}

// Matcher for the stored exercise order (PUT /api/plans/:id/exercise-order)
const planExerciseOrderMatcher = {
  planId: isString,
  ids: (v) => Array.isArray(v) && v.every(isString)
}

module.exports = {
  planRecordMatcher,
  planExerciseRecordMatcher,
  planFavoriteMatcher,
  planExerciseOrderMatcher
}
