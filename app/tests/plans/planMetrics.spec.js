import { describe, expect, it } from 'vitest'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import { planDurationMinutes, restSecondsOf, setsPerMuscleGroup, warmupRestSecondsOf } from '../../src/plans/planMetrics.js'

const exercisesById = new Map(exerciseSnapshot.map(exercise => [exercise.id, exercise]))
const [systemPlan, ownPlan] = planSnapshot.map(plan => plan.exercises.map(planExercise => ({ ...planExercise, exercise: exercisesById.get(planExercise.exerciseId) })))
const [benchPress] = exerciseSnapshot

describe('Plan metrics', () => {
  describe('Rest', () => {
    it('uses the own rest, then the rest of the exercise, then 90 seconds', () => {
      expect(restSecondsOf(ownPlan[0])).toBe(150)
      expect(restSecondsOf(ownPlan[2])).toBe(180)
      expect(restSecondsOf({ restSeconds: null, exercise: { ...benchPress, recommendedRestSeconds: null } })).toBe(90)
    })

    it('keeps a rest of 0 seconds', () => {
      expect(restSecondsOf({ restSeconds: 0, exercise: benchPress })).toBe(0)
    })
  })

  describe('Warm-up rest', () => {
    it('uses the own warm-up rest, then the rest between two sets', () => {
      expect(warmupRestSecondsOf(ownPlan[0])).toBe(60)
      expect(warmupRestSecondsOf(systemPlan[1])).toBe(120)
      expect(warmupRestSecondsOf(ownPlan[2])).toBe(180)
      expect(warmupRestSecondsOf({ warmupRestSeconds: null, restSeconds: null, exercise: { ...benchPress, recommendedRestSeconds: null } })).toBe(90)
    })

    it('keeps a warm-up rest of 0 seconds', () => {
      expect(warmupRestSecondsOf({ warmupRestSeconds: 0, restSeconds: 120, exercise: benchPress })).toBe(0)
    })
  })

  describe('Duration', () => {
    it('adds 45 seconds per set and the rests between the sets of all days without the warm-up rest, rounded to minutes', () => {
      // 4 × 45 + 3 × 150 = 630, 3 × 45 + 2 × 90 = 315, 3 × 45 + 2 × 180 = 495 → 1440 s
      expect(planDurationMinutes(ownPlan)).toBe(24)
      // 3 × 45 + 2 × 180 = 495, 2 × 45 + 1 × 120 = 210 → 705 s
      expect(planDurationMinutes(systemPlan)).toBe(12)
    })

    it('is 0 for a plan without exercises', () => {
      expect(planDurationMinutes([])).toBe(0)
    })
  })

  describe('Sets per muscle group', () => {
    it('counts all sets of an exercise for each of its muscle groups', () => {
      expect(setsPerMuscleGroup(ownPlan)).toEqual({ CHEST: 7, SHOULDERS: 7, TRICEPS: 7, BICEPS: 3, FOREARMS: 3 })
      expect(setsPerMuscleGroup(systemPlan)).toEqual({ CHEST: 3, SHOULDERS: 3, TRICEPS: 3, QUADS: 2 })
    })

    it('is empty for a plan without exercises', () => {
      expect(setsPerMuscleGroup([])).toEqual({})
    })
  })
})
