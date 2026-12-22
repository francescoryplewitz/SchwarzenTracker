import { describe, expect, it } from 'vitest'
import {
  e1rm, exerciseTrend, isoWeekNumber, setsPerMuscleGroup, setsPerWeekOfMuscleGroup, trainedModes, volumePerWeek, weekOf, weekStarts, workoutsPerWeek
} from '../../src/statistics/statisticsMetrics.js'

// Weeks are local to the device: a zone with a DST change makes the local/UTC difference visible (vitest isolates the file)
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
  describe('Weeks', () => {
    it('lists the local Mondays oldest first across a year change, the last one is the current week', () => {
      expect(weekStarts(3, new Date(2027, 0, 6, 12))).toEqual(['2026-12-21', '2026-12-28', '2027-01-04'])
    })

    it('starts the week on Monday at local midnight', () => {
      expect(weekStarts(1, new Date(2026, 11, 13, 23, 59))).toEqual(['2026-12-07'])
      expect(weekStarts(1, new Date(2026, 11, 14, 0, 0))).toEqual(['2026-12-14'])
    })

    it('keeps whole weeks across the DST change', () => {
      expect(weekStarts(3, new Date(2026, 9, 26, 0, 30))).toEqual(['2026-10-12', '2026-10-19', '2026-10-26'])
      expect(weekStarts(2, new Date(2026, 2, 30, 0, 30))).toEqual(['2026-03-23', '2026-03-30'])
    })

    it.each([
      ['Sunday late evening after the DST change', '2026-10-25T22:30:00.000Z', '2026-10-19'],
      ['Monday shortly after midnight after the DST change', '2026-10-25T23:30:00.000Z', '2026-10-26'],
      ['Monday shortly after local midnight, still Sunday in UTC', '2026-12-06T23:30:00.000Z', '2026-12-07'],
      ['Wednesday', '2026-12-09T12:00:00.000Z', '2026-12-07']
    ])('finds the local Monday of a timestamp on %s', (_, timestamp, monday) => {
      expect(weekOf(timestamp)).toBe(monday)
    })

    it.each([
      ['2026-12-07', 50],
      ['2026-12-28', 53],
      ['2027-01-04', 1],
      ['2025-12-29', 1],
      ['2026-10-26', 44]
    ])('numbers the week of %s as ISO week %i', (weekStart, number) => {
      expect(isoWeekNumber(weekStart)).toBe(number)
    })
  })

  describe('Per week', () => {
    const weeks = ['2026-11-30', '2026-12-07']

    it('counts the workouts by their completion in local time and fills empty weeks with 0', () => {
      const workouts = [
        { completedAt: '2026-12-08T18:00:00.000Z' },
        { completedAt: '2026-12-06T23:30:00.000Z' },
        { completedAt: '2026-12-09T18:00:00.000Z' }
      ]

      expect(workoutsPerWeek(workouts, weeks)).toEqual([{ weekStart: '2026-11-30', value: 0 }, { weekStart: '2026-12-07', value: 3 }])
    })

    it('ignores items outside the weeks', () => {
      expect(workoutsPerWeek([{ completedAt: '2026-11-20T10:00:00.000Z' }], weeks).map(week => week.value)).toEqual([0, 0])
    })

    it('sums weight × reps by the workout completion, a set without weight counts 0', () => {
      const sets = [
        set({ weight: 80, reps: 8, workoutCompletedAt: '2026-12-01T18:00:00.000Z' }),
        set({ weight: 82.5, reps: 6, workoutCompletedAt: '2026-12-01T18:00:00.000Z' }),
        set({ weight: null, reps: 20, workoutCompletedAt: '2026-12-01T18:00:00.000Z' })
      ]

      expect(volumePerWeek(sets, weeks)).toEqual([{ weekStart: '2026-11-30', value: 1135 }, { weekStart: '2026-12-07', value: 0 }])
    })

    it('sums both sides of a unilateral set', () => {
      expect(volumePerWeek([set({ unilateral: true, weight: 16, reps: 8, rightWeight: 14, rightReps: 6 })], weeks)[1].value).toBe(212)
    })

    it('counts a set for every muscle group of its exercise and sets of unknown exercises nowhere', () => {
      const sets = [
        set({ exerciseId: 'bench' }),
        set({ exerciseId: 'bench', workoutCompletedAt: '2026-12-01T18:00:00.000Z' }),
        set({ exerciseId: 'curls' }),
        set({ exerciseId: 'unknown' })
      ]

      expect(setsPerWeekOfMuscleGroup(sets, exercises, 'TRICEPS', weeks).map(week => week.value)).toEqual([1, 1])
      expect(setsPerWeekOfMuscleGroup(sets, exercises, 'BICEPS', weeks).map(week => week.value)).toEqual([0, 1])
      expect(setsPerWeekOfMuscleGroup(sets, exercises, 'LEGS', weeks).map(week => week.value)).toEqual([0, 0])
      expect(setsPerMuscleGroup(sets, exercises)).toEqual({ CHEST: 2, TRICEPS: 2, SHOULDERS: 2, BICEPS: 1 })
    })

    it('has no muscle groups without sets', () => {
      expect(setsPerMuscleGroup([], exercises)).toEqual({})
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
