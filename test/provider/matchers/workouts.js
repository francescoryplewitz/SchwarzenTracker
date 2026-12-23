const { WORKOUT_STATUSES, WORKOUT_DAY_TYPES } = require('../../../srv/constants/exercise-options')

// Matcher functions for validating API response structure
// Used by provider tests to ensure contract between client and server

const isString = (v) => typeof v === 'string'
const isNumber = (v) => typeof v === 'number'
const isBoolean = (v) => typeof v === 'boolean'
const isOptionalString = (v) => v === null || typeof v === 'string'
const isOptionalNumber = (v) => v === null || typeof v === 'number'

// Matcher for a workout set record (part of the workout record and set patch response)
const workoutSetRecordMatcher = {
  id: isString,
  workoutId: isString,
  planExerciseId: isOptionalString,
  exerciseId: isString,
  setNumber: isNumber,
  sortOrder: isNumber,
  weight: isOptionalNumber,
  reps: isOptionalNumber,
  targetWeight: isOptionalNumber,
  targetMinReps: isNumber,
  targetMaxReps: isNumber,
  restSeconds: isNumber,
  completedAt: isOptionalString,
  unilateral: isBoolean,
  rightWeight: isOptionalNumber,
  rightReps: isOptionalNumber,
  leftCompletedAt: isOptionalString,
  rightCompletedAt: isOptionalString,
  updatedAt: isString
}

// Matcher for a workout exercise record (part of the workout record and workout exercise patch response)
const workoutExerciseRecordMatcher = {
  id: isString,
  workoutId: isString,
  exerciseId: isString,
  warmupRestSeconds: isNumber,
  warmupCompletedAt: isOptionalString,
  updatedAt: isString
}

// Matcher for a workout record (snapshot, create, patch, set and exercise create and exercise order responses), sets and exercises are checked separately
const workoutRecordMatcher = {
  id: isString,
  planId: isOptionalString,
  planName: isString,
  dayType: (v) => v === null || WORKOUT_DAY_TYPES.includes(v),
  status: (v) => WORKOUT_STATUSES.includes(v),
  startedAt: isString,
  completedAt: isOptionalString,
  pausedAt: isOptionalString,
  totalPausedMs: isNumber,
  updatedAt: isString,
  sets: Array.isArray,
  exercises: Array.isArray
}

module.exports = {
  workoutRecordMatcher,
  workoutSetRecordMatcher,
  workoutExerciseRecordMatcher
}
