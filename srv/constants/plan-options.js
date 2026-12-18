const { PlanDayType } = require('@prisma/client')

// Limits of the plan exercise targets, step is checked by the plan service
const PLAN_EXERCISE_LIMITS = {
  sets: { min: 1, max: 10, step: 1 },
  minReps: { min: 1, max: 50, step: 1 },
  maxReps: { min: 1, max: 50, step: 1 },
  targetWeight: { min: 0, max: 500, step: 0.5 },
  restSeconds: { min: 0, max: 600, step: 15 },
  warmupRestSeconds: { min: 0, max: 600, step: 15 }
}

const PLAN_EXERCISE_DEFAULTS = {
  dayType: PlanDayType.BOTH,
  sets: 3,
  minReps: 8,
  maxReps: 12
}

module.exports = {
  PLAN_DAY_TYPES: Object.values(PlanDayType),
  PLAN_EXERCISE_LIMITS,
  PLAN_EXERCISE_DEFAULTS
}
