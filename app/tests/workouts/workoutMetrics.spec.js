import { describe, expect, it } from 'vitest'
import { i18n } from '../../src/i18n/index.js'
import {
  buildWorkoutExercises, buildWorkoutSets, exerciseGroups, formatDuration, hasSplitDays, nextOpenSet, openSets, personalRecords, setExerciseName, setProgress, suggestedDayType, workoutDurationMs, workoutVolume
} from '../../src/workouts/workoutMetrics.js'

const bench = { id: 'bench', recommendedRestSeconds: 180 }
const curls = { id: 'curls', recommendedRestSeconds: null }

const planExercise = (id, exercise, fields) => ({
  id, exerciseId: exercise.id, exercise, dayType: 'BOTH', sortOrder: 0, sets: 1, minReps: 8, maxReps: 12, targetWeight: 50, restSeconds: null, warmupRestSeconds: null, ...fields
})

const set = fields => ({ id: 'set', exerciseId: bench.id, planExerciseId: null, setNumber: 1, weight: 50, reps: 10, completedAt: '2026-12-10T10:00:00.000Z', ...fields })

describe('Workout metrics', () => {
  describe('Days', () => {
    const both = planExercise('both', bench)
    const dayA = planExercise('a', bench, { dayType: 'A' })

    it('detects split days by plan exercises of day A or B', () => {
      expect(hasSplitDays([both])).toBe(false)
      expect(hasSplitDays([both, dayA])).toBe(true)
    })

    it.each([
      ['no day without split days', [both], { dayType: 'A' }, null],
      ['day A without an earlier workout', [both, dayA], null, 'A'],
      ['day B after day A', [both, dayA], { dayType: 'A' }, 'B'],
      ['day A after day B', [both, dayA], { dayType: 'B' }, 'A'],
      ['day A after a workout without day', [both, dayA], { dayType: null }, 'A']
    ])('suggests %s', (label, planExercises, lastWorkout, expected) => {
      expect(suggestedDayType(planExercises, lastWorkout)).toBe(expected)
    })
  })

  describe('Sets of a new workout', () => {
    it('builds the sets of the day in plan order with their targets and numbers them', () => {
      const planExercises = [
        planExercise('b-curls', curls, { dayType: 'B', sortOrder: 2, sets: 1, targetWeight: null }),
        planExercise('a-bench', bench, { dayType: 'A', sortOrder: 1 }),
        planExercise('both-bench', bench, { sortOrder: 0, sets: 2, minReps: 6, maxReps: 8, targetWeight: 80, restSeconds: 150 })
      ]

      expect(buildWorkoutSets(planExercises, 'B', [])).toEqual([
        {
          planExerciseId: 'both-bench',
          exerciseId: bench.id,
          setNumber: 1,
          sortOrder: 0,
          weight: 80,
          reps: 8,
          targetWeight: 80,
          targetMinReps: 6,
          targetMaxReps: 8,
          restSeconds: 150,
          completedAt: null
        },
        expect.objectContaining({ planExerciseId: 'both-bench', setNumber: 2, sortOrder: 1 }),
        expect.objectContaining({ planExerciseId: 'b-curls', setNumber: 1, sortOrder: 2, weight: null, reps: 12, targetWeight: null, restSeconds: 90 })
      ])
    })

    it('takes all plan exercises without a day', () => {
      const planExercises = [planExercise('a', bench, { dayType: 'A' }), planExercise('b', curls, { dayType: 'B', sortOrder: 1 })]

      expect(buildWorkoutSets(planExercises, null, []).map(item => item.planExerciseId)).toEqual(['a', 'b'])
    })

    it('uses the rest of the exercise and limits the rest to 600 seconds', () => {
      const planExercises = [planExercise('a', bench), planExercise('b', bench, { sortOrder: 1, restSeconds: 900 })]

      expect(buildWorkoutSets(planExercises, null, []).map(item => item.restSeconds)).toEqual([180, 600])
    })

    it('prefills the same set of the same plan exercise, else of the same exercise, else the targets', () => {
      const planExercises = [planExercise('pe', bench, { sets: 3, targetWeight: 70, maxReps: 10 })]
      const history = [
        set({ exerciseId: bench.id, setNumber: 1, weight: 60, reps: 9 }),
        set({ planExerciseId: 'pe', setNumber: 1, weight: 65, reps: 8 }),
        set({ planExerciseId: 'other', setNumber: 2, weight: 62.5, reps: 7 })
      ]

      expect(buildWorkoutSets(planExercises, null, history).map(({ weight, reps }) => [weight, reps])).toEqual([[65, 8], [62.5, 7], [70, 10]])
    })

    it('keeps weight 0 and 0 reps of the history and a target weight of 0', () => {
      const planExercises = [planExercise('pe', bench, { sets: 2, targetWeight: 0 })]
      const history = [set({ planExerciseId: 'pe', weight: 0, reps: 0 })]

      expect(buildWorkoutSets(planExercises, null, history).map(({ weight, reps }) => [weight, reps])).toEqual([[0, 0], [0, 12]])
    })
  })

  describe('Exercises of a new workout', () => {
    it('builds one exercise per exercise of the day in plan order with the warm-up rest of its first plan exercise', () => {
      const planExercises = [
        planExercise('b-curls', curls, { dayType: 'B', sortOrder: 3, restSeconds: 60 }),
        planExercise('both-bench-again', bench, { sortOrder: 2, warmupRestSeconds: 30 }),
        planExercise('a-bench', bench, { dayType: 'A', sortOrder: 0, warmupRestSeconds: 45 }),
        planExercise('both-bench', bench, { sortOrder: 1, restSeconds: 150 })
      ]

      expect(buildWorkoutExercises(planExercises, 'A')).toEqual([{ exerciseId: bench.id, warmupRestSeconds: 45 }])
      expect(buildWorkoutExercises(planExercises, 'B')).toEqual([
        { exerciseId: bench.id, warmupRestSeconds: 150 },
        { exerciseId: curls.id, warmupRestSeconds: 60 }
      ])
      expect(buildWorkoutExercises(planExercises, null).map(item => item.exerciseId)).toEqual([bench.id, curls.id])
    })

    it('keeps a warm-up rest of 0 seconds and limits it to 600 seconds', () => {
      const planExercises = [planExercise('a', bench, { warmupRestSeconds: 0 }), planExercise('b', curls, { sortOrder: 1, warmupRestSeconds: 900 })]

      expect(buildWorkoutExercises(planExercises, null).map(item => item.warmupRestSeconds)).toEqual([0, 600])
    })

    it('has no exercises for a day without plan exercises', () => {
      expect(buildWorkoutExercises([], null)).toEqual([])
    })
  })

  describe('Duration', () => {
    const startedAt = '2026-12-10T10:00:00.000Z'
    const now = new Date('2026-12-10T10:30:00.000Z').getTime()

    it('counts a running workout until now without the pauses', () => {
      expect(workoutDurationMs({ startedAt, completedAt: null, pausedAt: null, totalPausedMs: 60000 }, now)).toBe(29 * 60000)
    })

    it('stops at a running pause', () => {
      expect(workoutDurationMs({ startedAt, completedAt: null, pausedAt: '2026-12-10T10:20:00.000Z', totalPausedMs: 60000 }, now)).toBe(19 * 60000)
    })

    it('ends at completedAt', () => {
      expect(workoutDurationMs({ startedAt, completedAt: '2026-12-10T11:04:00.000Z', pausedAt: null, totalPausedMs: 120000 }, now)).toBe(62 * 60000)
    })

    it('counts until the current time by default', () => {
      expect(workoutDurationMs({ startedAt: new Date().toISOString(), completedAt: null, pausedAt: null, totalPausedMs: 0 })).toBeLessThan(1000)
    })

    it('formats below an hour as m:ss and from an hour as h:mm:ss, cutting off started seconds', () => {
      expect(formatDuration(65999)).toBe('1:05')
      expect(formatDuration(3600000 + 4 * 60000 + 7000)).toBe('1:04:07')
    })
  })

  describe('Exercise groups', () => {
    it('groups the sets by exercise in workout order', () => {
      const first = set({ id: 'a' })
      const other = set({ id: 'b', exerciseId: curls.id, exercise: curls })
      const second = set({ id: 'c', setNumber: 2 })

      expect(exerciseGroups([first, other, second])).toEqual([
        { exerciseId: bench.id, exercise: undefined, sets: [first, second], workoutExercise: null },
        { exerciseId: curls.id, exercise: curls, sets: [other], workoutExercise: null }
      ])
    })

    it('names the exercise of a set and a set without stored exercise as unknown', () => {
      expect(setExerciseName(i18n.global.t, set({ exercise: { name: 'Bankdrücken' } }))).toBe('Bankdrücken')
      expect(setExerciseName(i18n.global.t, set({ exercise: null }))).toBe('Unbekannte Übung')
    })

    it('attaches the workout exercise of each group and null for an exercise without one', () => {
      const workoutExercise = { id: 'we', exerciseId: curls.id, warmupRestSeconds: 60, warmupCompletedAt: null }
      const groups = exerciseGroups([set({ id: 'a' }), set({ id: 'b', exerciseId: curls.id })], [workoutExercise])

      expect(groups[0].workoutExercise).toBe(null)
      // The stored record itself, so a write on it shows in the group
      expect(groups[1].workoutExercise).toBe(workoutExercise)
    })
  })

  describe('Progress and volume', () => {
    const sets = [
      set({ id: 'done', weight: 80, reps: 8 }),
      set({ id: 'bodyweight', weight: null, reps: 12 }),
      set({ id: 'open', weight: 100, reps: 10, completedAt: null }),
      set({ id: 'later', completedAt: null })
    ]

    it('sums weight × reps of the completed sets only', () => {
      expect(workoutVolume(sets)).toBe(640)
    })

    it('lists the open sets and the next one', () => {
      expect(openSets(sets).map(item => item.id)).toEqual(['open', 'later'])
      expect(nextOpenSet(sets).id).toBe('open')
      expect(nextOpenSet(sets.slice(0, 2))).toBe(null)
    })

    it('counts done and total sets', () => {
      expect(setProgress(sets)).toEqual({ done: 2, total: 4 })
    })
  })

  describe('Personal records', () => {
    const history = [
      set({ id: 'h1', weight: 80, reps: 8 }),
      set({ id: 'h2', weight: 82.5, reps: 5 }),
      set({ id: 'h3', exerciseId: curls.id, weight: 12.5, reps: 10 }),
      set({ id: 'h4', exerciseId: curls.id, weight: 15, reps: 12, completedAt: null })
    ]

    it('finds a heavier best set as weight record', () => {
      const sets = [set({ id: 's1', weight: 82.5, reps: 8 }), set({ id: 's2', weight: 85, reps: 4 }), set({ id: 's3', weight: 90, reps: 3, completedAt: null })]

      expect(personalRecords(sets, history)).toEqual([{ exerciseId: bench.id, setId: 's2', type: 'WEIGHT', weight: 85, reps: 4, delta: 2.5 }])
    })

    it('finds more reps at the same best weight as reps record', () => {
      const sets = [set({ id: 's1', exerciseId: curls.id, weight: 12.5, reps: 12 }), set({ id: 's2', exerciseId: curls.id, weight: 10, reps: 15 })]

      expect(personalRecords(sets, history)).toEqual([{ exerciseId: curls.id, setId: 's1', type: 'REPS', weight: 12.5, reps: 12, delta: 2 }])
    })

    it('finds no record for a worse or equal set, an exercise without history and sets without weight or reps', () => {
      const sets = [
        set({ id: 'equal', weight: 82.5, reps: 5 }),
        set({ id: 'fewer', exerciseId: curls.id, weight: 12.5, reps: 9 }),
        set({ id: 'new', exerciseId: 'new', weight: 20, reps: 10 })
      ]
      const withoutValues = [set({ weight: null, reps: 20 }), set({ weight: 200, reps: 0 })]

      expect(personalRecords(sets, history)).toEqual([])
      expect(personalRecords(withoutValues, history)).toEqual([])
    })
  })
})
