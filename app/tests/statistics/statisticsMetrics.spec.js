import { describe, expect, it } from 'vitest'
import {
  e1rm, exerciseTrend, rankedExercises, setsPerBucketOfMuscleGroup, setsPerMuscleGroup, trainedModes, volumePerBucket, workoutsPerBucket
} from '../../src/statistics/statisticsMetrics.js'

// Days are local to the device: a zone with a DST change makes the local/UTC difference visible (vitest isolates the file)
process.env.TZ = 'Europe/Berlin'

const exercises = new Map([
  ['bench', { id: 'bench', muscleGroups: ['CHEST', 'TRICEPS', 'SHOULDERS'] }],
  ['curls', { id: 'curls', muscleGroups: ['BICEPS'] }]
])

const set = fields => ({
  id: 'set', workoutId: 'w1', exerciseId: 'bench', weight: 80, reps: 8, completedAt: '2026-12-08T17:05:00.000Z', unilateral: false,
  workoutCompletedAt: '2026-12-08T18:00:00.000Z', ...fields
})

describe('Statistics metrics', () => {
  describe('Per week or month', () => {
    const weeks = [{ key: '2026-11-30', from: '2026-12-01', to: '2026-12-06' }, { key: '2026-12-07', from: '2026-12-07', to: '2026-12-10' }]

    it('counts the workouts by their completion in local time and fills empty weeks with 0', () => {
      const workouts = [
        { completedAt: '2026-12-08T18:00:00.000Z' },
        { completedAt: '2026-12-06T23:30:00.000Z' },
        { completedAt: '2026-12-09T18:00:00.000Z' }
      ]

      expect(workoutsPerBucket(workouts, weeks)).toEqual([{ ...weeks[0], value: 0 }, { ...weeks[1], value: 3 }])
    })

    it('sums weight × reps by the workout completion, a set without weight counts 0', () => {
      const sets = [
        set({ weight: 80, reps: 8, workoutCompletedAt: '2026-12-01T18:00:00.000Z' }),
        set({ weight: 82.5, reps: 6, workoutCompletedAt: '2026-12-01T18:00:00.000Z' }),
        set({ weight: null, reps: 20, workoutCompletedAt: '2026-12-01T18:00:00.000Z' })
      ]

      expect(volumePerBucket(sets, weeks).map(week => week.value)).toEqual([1135, 0])
    })

    it('sums both sides of a unilateral set', () => {
      expect(volumePerBucket([set({ unilateral: true, weight: 16, reps: 8, rightWeight: 14, rightReps: 6 })], weeks)[1].value).toBe(212)
    })

    it('counts a set for every muscle group of its exercise and sets of unknown exercises nowhere', () => {
      const sets = [
        set({ exerciseId: 'bench' }),
        set({ exerciseId: 'bench', workoutCompletedAt: '2026-12-01T18:00:00.000Z' }),
        set({ exerciseId: 'curls' }),
        set({ exerciseId: 'unknown' })
      ]

      expect(setsPerBucketOfMuscleGroup(sets, exercises, 'TRICEPS', weeks).map(week => week.value)).toEqual([1, 1])
      expect(setsPerBucketOfMuscleGroup(sets, exercises, 'BICEPS', weeks).map(week => week.value)).toEqual([0, 1])
      expect(setsPerBucketOfMuscleGroup(sets, exercises, 'LEGS', weeks).map(week => week.value)).toEqual([0, 0])
      expect(setsPerMuscleGroup(sets, exercises)).toEqual({ CHEST: 2, TRICEPS: 2, SHOULDERS: 2, BICEPS: 1 })
    })

    it('has no muscle groups without sets', () => {
      expect(setsPerMuscleGroup([], exercises)).toEqual({})
    })
  })

  describe('Ranked exercises', () => {
    const sets = [
      set({ exerciseId: 'curls', workoutId: 'w1', weight: 10, reps: 10 }),
      set({ exerciseId: 'curls', workoutId: 'w2', weight: 10, reps: 10 }),
      set({ exerciseId: 'bench', workoutId: 'w2', weight: 100, reps: 5 }),
      set({ exerciseId: 'bench', workoutId: 'w2', weight: null, reps: 5 }),
      set({ exerciseId: 'unknown' })
    ]
    const ranked = (own, sort) => rankedExercises(own, exercises, sort).map(({ exercise, ...stats }) => [exercise.id, stats])

    it('counts workouts, sets and volume and leaves unknown exercises out', () => {
      expect(ranked(sets, 'workouts')).toEqual([
        ['curls', { workouts: 2, sets: 2, volume: 200 }],
        ['bench', { workouts: 1, sets: 2, volume: 500 }]
      ])
    })

    it('sorts by volume', () => {
      expect(ranked(sets, 'volume').map(([id]) => id)).toEqual(['bench', 'curls'])
    })

    it('decides a tie by the other number', () => {
      expect(ranked(sets.slice(1), 'workouts').map(([id]) => id)).toEqual(['bench', 'curls'])
      expect(ranked([set({ exerciseId: 'curls', weight: 0 }), set({ weight: 0 }), set({ weight: 0, workoutId: 'w2' })], 'volume').map(([id]) => id)).toEqual(['bench', 'curls'])
    })
  })

  describe('Exercise trend', () => {
    it('computes the e1RM by Epley', () => {
      expect(e1rm(100, 6)).toBe(120)
      expect(e1rm(80, 0)).toBe(80)
    })

    it('takes the top set per workout: highest weight, at the same weight more reps, oldest workout first', () => {
      const sets = [
        set({ workoutId: 'new', workoutCompletedAt: '2026-12-08T18:00:00.000Z', weight: 82.5, reps: 5 }),
        set({ workoutId: 'new', workoutCompletedAt: '2026-12-08T18:00:00.000Z', weight: 82.5, reps: 6 }),
        set({ workoutId: 'new', workoutCompletedAt: '2026-12-08T18:00:00.000Z', weight: 80, reps: 12 }),
        set({ workoutId: 'old', workoutCompletedAt: '2026-12-01T18:00:00.000Z', weight: 77.5, reps: 9 })
      ]

      expect(exerciseTrend(sets, 'bench', false)).toEqual([
        { workoutId: 'old', date: '2026-12-01T18:00:00.000Z', topSetWeight: 77.5, topSetReps: 9, e1rm: 100.8 },
        { workoutId: 'new', date: '2026-12-08T18:00:00.000Z', topSetWeight: 82.5, topSetReps: 6, e1rm: 99 }
      ])
    })

    it('ignores sets without weight, with 0 or without reps and of other exercises', () => {
      const sets = [
        set({ workoutId: 'a', weight: null, reps: 10 }),
        set({ workoutId: 'b', weight: 100, reps: 0 }),
        set({ workoutId: 'c', weight: 100, reps: null }),
        set({ workoutId: 'd', exerciseId: 'curls', weight: 12.5, reps: 10 })
      ]

      expect(exerciseTrend(sets, 'bench', false)).toEqual([])
    })

    describe('of an exercise trained in both modes', () => {
      const sets = [
        set({ workoutId: 'old', workoutCompletedAt: '2026-12-01T18:00:00.000Z' }),
        set({ workoutId: 'new', unilateral: true, weight: 30, reps: 10, rightWeight: 20, rightReps: 10 }),
        // The better left side does not count, the weaker sides are compared
        set({ workoutId: 'new', unilateral: true, weight: 24, reps: 10, rightWeight: 24, rightReps: 5 }),
        set({ workoutId: 'new', unilateral: true, weight: 40, reps: 10, rightWeight: null, rightReps: 10 }),
        set({ workoutId: 'new', exerciseId: 'curls' })
      ]
      const bilateral = [{ workoutId: 'old', date: '2026-12-01T18:00:00.000Z', topSetWeight: 80, topSetReps: 8, e1rm: 101.3 }]
      const unilateral = [{ workoutId: 'new', date: '2026-12-08T18:00:00.000Z', topSetWeight: 24, topSetReps: 5, e1rm: 28 }]

      it('lists the modes, latest trained first', () => {
        expect(trainedModes(sets, 'bench')).toEqual([true, false])
        expect(trainedModes(sets, 'curls')).toEqual([false])
        expect(trainedModes(sets, 'unknown')).toEqual([])
      })

      it('shows the weaker sides of one mode', () => {
        expect(exerciseTrend(sets, 'bench', false)).toEqual(bilateral)
        expect(exerciseTrend(sets, 'bench', true)).toEqual(unilateral)
      })
    })

    it('counts a weight of 0 as a top set', () => {
      expect(exerciseTrend([set({ weight: 0, reps: 10 })], 'bench', false)).toEqual([
        { workoutId: 'w1', date: '2026-12-08T18:00:00.000Z', topSetWeight: 0, topSetReps: 10, e1rm: 0 }
      ])
    })
  })
})
