import { describe, expect, it } from 'vitest'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import { isUnilateral, restSecondsOf, setsPerMuscleGroup, warmupRestSecondsOf } from '../../src/plans/planMetrics.js'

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

  describe('Mode', () => {
    it.each([
      ['UNILATERAL', false, true],
      ['BILATERAL', true, false],
      ['EITHER', true, true],
      ['EITHER', false, false]
    ])('of a %s exercise with unilateral %s in the plan is unilateral: %s', (laterality, unilateral, expected) => {
      expect(isUnilateral({ exercise: { laterality }, unilateral })).toBe(expected)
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
