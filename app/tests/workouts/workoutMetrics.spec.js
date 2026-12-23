import { describe, expect, it } from 'vitest'
import { i18n } from '../../src/i18n/index.js'
import {
  buildAddedExercise, buildAddedSet, buildWorkoutExercises, buildWorkoutSets, canAddSet, exerciseGroups, formatDuration, hasSplitDays, isSetStarted, isStepDone, lastSetOfMode,
  leftWeightFields, nextOpenSet, nextOpenStep, openSets, personalRecords, renumberSets, reorderSets, setExerciseName, setProgress, sidesOf, suggestedDayType, topSet,
  weakerSide, workoutDurationMs, workoutSteps, workoutVolume
} from '../../src/workouts/workoutMetrics.js'

const bench = { id: 'bench', laterality: 'BILATERAL', recommendedRestSeconds: 180 }
const curls = { id: 'curls', laterality: 'EITHER', recommendedRestSeconds: null }

const bilateral = { unilateral: false, rightWeight: null, rightReps: null, leftCompletedAt: null, rightCompletedAt: null }

const planExercise = (id, exercise, fields) => ({
  id, exerciseId: exercise.id, exercise, dayType: 'BOTH', sortOrder: 0, sets: 1, minReps: 8, maxReps: 12, targetWeight: 50, restSeconds: null, warmupRestSeconds: null, unilateral: false, ...fields
})

const set = fields => ({ id: 'set', exerciseId: bench.id, planExerciseId: null, setNumber: 1, weight: 50, reps: 10, completedAt: '2026-12-10T10:00:00.000Z', ...bilateral, ...fields })
// Completed unilateral set of the curls: left weight × reps, right weight × reps
const sidedSet = (weight, reps, rightWeight, rightReps, fields) => set({
  exerciseId: curls.id, unilateral: true, weight, reps, rightWeight, rightReps, leftCompletedAt: '2026-12-10T09:59:00.000Z', rightCompletedAt: '2026-12-10T10:00:00.000Z', ...fields
})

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
          completedAt: null,
          ...bilateral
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

  describe('Unilateral sets of a new workout', () => {
    const sides = ({ unilateral, weight, reps, rightWeight, rightReps }) => [unilateral, weight, reps, rightWeight, rightReps]
    const unilateralCurls = planExercise('pe', curls, { sets: 2, unilateral: true })

    it('starts both sides with the targets and without checks', () => {
      const [first] = buildWorkoutSets([unilateralCurls], null, [])

      expect(sides(first)).toEqual([true, 50, 12, 50, 12])
      expect([first.completedAt, first.leftCompletedAt, first.rightCompletedAt]).toEqual([null, null, null])
    })

    it('prefills both sides from the last set of the same mode only', () => {
      const history = [set({ exerciseId: curls.id, planExerciseId: 'pe', weight: 30, reps: 9 }), sidedSet(16, 8, 14, 6)]

      expect(buildWorkoutSets([unilateralCurls], null, history).map(sides)).toEqual([[true, 16, 8, 14, 6], [true, 50, 12, 50, 12]])
      expect(buildWorkoutSets([planExercise('pe', curls)], null, history.toReversed()).map(sides)).toEqual([[false, 30, 9, null, null]])
    })

    it('finds the last set of a mode in the latest workout that has one', () => {
      const history = [
        set({ id: 'newest', workoutId: 'w3', setNumber: 1 }),
        { ...sidedSet(16, 8, 14, 6), id: 'second', workoutId: 'w2', setNumber: 2 },
        { ...sidedSet(18, 8, 16, 6), id: 'first', workoutId: 'w2', setNumber: 1 },
        { ...sidedSet(20, 8, 18, 6), id: 'older', workoutId: 'w1', setNumber: 3 }
      ]

      expect(lastSetOfMode(history, true).id).toBe('second')
      expect(lastSetOfMode(history.slice(1), false)).toBeUndefined()
    })

    it('follows the laterality of the exercise before the plan', () => {
      const onlyUnilateral = { ...curls, laterality: 'UNILATERAL' }

      expect(buildWorkoutSets([planExercise('a', onlyUnilateral), planExercise('b', bench, { unilateral: true })], null, []).map(item => item.unilateral))
        .toEqual([true, false])
      expect(buildAddedExercise(onlyUnilateral, [], 0).sets.map(item => item.unilateral)).toEqual([true, true, true])
      expect(buildAddedExercise(curls, [sidedSet(16, 8, 14, 6)], 0).sets.map(sides)[0]).toEqual([false, null, 12, null, null])
    })
  })

  describe('Sides of a set', () => {
    it('has one side for a bilateral and two for a unilateral set', () => {
      expect(sidesOf(set())).toEqual([{ side: null, weight: 50, reps: 10, completedAt: '2026-12-10T10:00:00.000Z' }])
      expect(sidesOf(sidedSet(16, 8, 14, 6))).toEqual([
        { side: 'left', weight: 16, reps: 8, completedAt: '2026-12-10T09:59:00.000Z' },
        { side: 'right', weight: 14, reps: 6, completedAt: '2026-12-10T10:00:00.000Z' }
      ])
    })

    it.each([
      ['the values of a bilateral set', set(), { weight: 50, reps: 10 }],
      ['the lighter side', sidedSet(16, 6, 14, 12), { weight: 14, reps: 12 }],
      ['the side with fewer reps at the same weight', sidedSet(16, 6, 16, 8), { weight: 16, reps: 6 }],
      ['nothing when a side has no weight', sidedSet(16, 6, null, 8), null],
      ['nothing when a side has no reps', sidedSet(16, 0, 16, 8), null]
    ])('finds as weaker side %s', (label, item, expected) => {
      expect(weakerSide(item)).toEqual(expected)
    })

    it('is started with the first check', () => {
      const open = { completedAt: null, leftCompletedAt: null, rightCompletedAt: null }

      expect(isSetStarted(sidedSet(16, 8, 16, 8, open))).toBe(false)
      expect(isSetStarted(sidedSet(16, 8, 16, 8, { ...open, leftCompletedAt: '2026-12-10T09:59:00.000Z' }))).toBe(true)
      expect(isSetStarted(sidedSet(16, 8, 16, 8, { ...open, rightCompletedAt: '2026-12-10T09:59:00.000Z' }))).toBe(true)
      expect(isSetStarted(set())).toBe(true)
    })

    it('takes the right weight along while the right side is open and had the same weight', () => {
      expect(leftWeightFields(sidedSet(16, 8, 16, 8, { rightCompletedAt: null }), 18)).toEqual({ weight: 18, rightWeight: 18 })
      expect(leftWeightFields(sidedSet(16, 8, 14, 8, { rightCompletedAt: null }), 18)).toEqual({ weight: 18 })
      expect(leftWeightFields(sidedSet(16, 8, 16, 8), 18)).toEqual({ weight: 18 })
      expect(leftWeightFields(set({ weight: null }), 18)).toEqual({ weight: 18 })
    })

    it('sums both sides in the volume, only of completed sets', () => {
      const halfDone = { completedAt: null, rightCompletedAt: null }

      expect(workoutVolume([set(), sidedSet(16, 8, 14, 6), sidedSet(100, 8, 100, 6, halfDone)])).toBe(500 + 128 + 84)
    })

    it('finds the top set by the weaker side in the mode of the first completed set', () => {
      const first = sidedSet(20, 8, 12, 8)
      const best = sidedSet(16, 8, 16, 8)
      const bilateralSet = set({ exerciseId: curls.id, weight: 40 })

      expect(topSet([set({ exerciseId: curls.id, completedAt: null }), first, best, bilateralSet])).toBe(best)
      expect(topSet([bilateralSet, first, best])).toBe(bilateralSet)
      expect(topSet([set({ completedAt: null })])).toBe(undefined)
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

    it('sorts the sets of a group by set number and keeps the exercises in the order of their first set', () => {
      // Set 3 of bench was added after the curls, set 1 and 2 of the curls swapped places in the list
      const sets = [
        set({ id: 'bench-1' }), set({ id: 'curls-2', exerciseId: curls.id, setNumber: 2 }), set({ id: 'curls-1', exerciseId: curls.id }),
        set({ id: 'bench-3', setNumber: 3 }), set({ id: 'bench-2', setNumber: 2 })
      ]

      expect(exerciseGroups(sets).map(group => group.sets.map(item => item.id))).toEqual([['bench-1', 'bench-2', 'bench-3'], ['curls-1', 'curls-2']])
      // The given list keeps its order
      expect(sets.map(item => item.id)).toEqual(['bench-1', 'curls-2', 'curls-1', 'bench-3', 'bench-2'])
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

  describe('Open sets in workout order', () => {
    it('lists a set added to an earlier exercise before the sets of the later exercises', () => {
      const sets = [
        set({ id: 'bench-1' }),
        set({ id: 'curls-1', exerciseId: curls.id, completedAt: null }),
        set({ id: 'bench-2', setNumber: 2, completedAt: null })
      ]

      expect(openSets(sets).map(item => item.id)).toEqual(['bench-2', 'curls-1'])
      expect(nextOpenSet(sets).id).toBe('bench-2')
      expect(exerciseGroups(openSets(sets)).map(group => group.exerciseId)).toEqual([bench.id, curls.id])
    })
  })

  describe('Steps', () => {
    const open = fields => set({ completedAt: null, ...fields })
    const workoutExercise = (exercise, fields) => ({ id: `we-${exercise.id}`, exerciseId: exercise.id, warmupRestSeconds: 60, warmupCompletedAt: null, ...fields })
    const stepsOf = (sets, workoutExercises) => workoutSteps(exerciseGroups(sets, workoutExercises))
    const keys = steps => steps.map(step => step.key)

    it('lists the warm-up and the sets of every exercise in workout order', () => {
      const sets = [open({ id: 'bench-1' }), open({ id: 'bench-2', setNumber: 2 }), open({ id: 'curls-1', exerciseId: curls.id })]
      const groups = exerciseGroups(sets, [workoutExercise(curls), workoutExercise(bench)])

      expect(workoutSteps(groups)).toEqual([
        { key: 'warmup-we-bench', kind: 'warmup', group: groups[0] },
        { key: 'bench-1', kind: 'set', group: groups[0], set: sets[0] },
        { key: 'bench-2', kind: 'set', group: groups[0], set: sets[1] },
        { key: 'warmup-we-curls', kind: 'warmup', group: groups[1] },
        { key: 'curls-1', kind: 'set', group: groups[1], set: sets[2] }
      ])
    })

    it.each([
      ['has no warm-up step without a workout exercise', [open({ id: 'a' })], [], ['a']],
      ['drops a skipped warm-up once a set of the exercise is completed', [set({ id: 'a' }), open({ id: 'b', setNumber: 2 })], [workoutExercise(bench)], ['a', 'b']],
      ['drops a skipped warm-up once one side of a set is done', [open({ id: 'a', unilateral: true, leftCompletedAt: '2026-12-10T10:00:00.000Z' })],
        [workoutExercise(bench)], ['a']],
      ['keeps a done warm-up after completed sets', [set({ id: 'a' })], [workoutExercise(bench, { warmupCompletedAt: '2026-12-10T09:55:00.000Z' })],
        ['warmup-we-bench', 'a']]
    ])('%s', (label, sets, workoutExercises, expected) => {
      expect(keys(stepsOf(sets, workoutExercises))).toEqual(expected)
    })

    it('knows a done warm-up and a done set', () => {
      const steps = stepsOf([set({ id: 'a' }), open({ id: 'b', setNumber: 2 })], [workoutExercise(bench, { warmupCompletedAt: '2026-12-10T09:55:00.000Z' })])

      expect(steps.map(isStepDone)).toEqual([true, true, false])
      expect(isStepDone(stepsOf([open({ id: 'a' })], [workoutExercise(bench)])[0])).toBe(false)
    })

    describe('Next open step', () => {
      const sets = [
        open({ id: 'bench-1' }), set({ id: 'bench-2', setNumber: 2 }), open({ id: 'bench-3', setNumber: 3 }),
        open({ id: 'curls-1', exerciseId: curls.id }), set({ id: 'curls-2', exerciseId: curls.id, setNumber: 2 })
      ]
      // Bench has no warm-up step anymore, the warm-up of the curls is done
      const steps = stepsOf(sets, [workoutExercise(bench), workoutExercise(curls, { warmupCompletedAt: '2026-12-10T09:55:00.000Z' })])

      it.each([
        ['the next open step after a step', 'bench-1', 'bench-3'],
        ['an open step of the next exercise, skipping its done warm-up', 'bench-3', 'curls-1'],
        ['an earlier open step after the last open one', 'curls-1', 'bench-1'],
        ['the first open step after the last step', 'curls-2', 'bench-1'],
        ['the first open step without a known step', null, 'bench-1']
      ])('finds %s', (label, afterKey, expected) => {
        expect(nextOpenStep(steps, afterKey).key).toBe(expected)
      })

      it('finds an open warm-up as next step', () => {
        const withWarmup = stepsOf([set({ id: 'bench-1' }), open({ id: 'curls-1', exerciseId: curls.id })], [workoutExercise(curls)])

        expect(nextOpenStep(withWarmup, 'bench-1').key).toBe('warmup-we-curls')
      })

      it('stays on the step when it is the only open one and finds none when all are done', () => {
        const last = stepsOf([set({ id: 'a' }), open({ id: 'b', setNumber: 2 })], [])

        expect(nextOpenStep(last, 'b').key).toBe('b')
        expect(nextOpenStep(stepsOf([set({ id: 'a' })], []), 'a')).toBe(null)
      })
    })
  })

  describe('Changes of a running workout', () => {
    const storedSet = fields => set({ planExerciseId: 'pe', sortOrder: 0, targetWeight: 80, targetMinReps: 6, targetMaxReps: 8, restSeconds: 150, ...fields })

    it('builds an added set with the next number and the sortOrder, targets and values of the last set of the exercise', () => {
      const [group] = exerciseGroups([storedSet({ id: 'b', setNumber: 2, weight: 82.5, reps: 6, sortOrder: 1 }), storedSet({ id: 'a' })])

      expect(buildAddedSet(group)).toEqual({
        planExerciseId: 'pe',
        exerciseId: bench.id,
        setNumber: 3,
        sortOrder: 1,
        weight: 82.5,
        reps: 6,
        targetWeight: 80,
        targetMinReps: 6,
        targetMaxReps: 8,
        restSeconds: 150,
        completedAt: null,
        ...bilateral
      })
    })

    it('copies the mode and the values of both sides without the checks', () => {
      expect(buildAddedSet({ sets: [sidedSet(16, 8, 14, 6)] })).toMatchObject({
        unilateral: true, weight: 16, reps: 8, rightWeight: 14, rightReps: 6, completedAt: null, leftCompletedAt: null, rightCompletedAt: null
      })
    })

    it('builds an added exercise with three sets of 8–12 reps, the rest of the exercise and the history of the same set number', () => {
      const history = [
        // Sets without plan exercise of another exercise and a set of a plan exercise of this one
        set({ exerciseId: curls.id, setNumber: 1, weight: 10, reps: 15 }),
        set({ planExerciseId: 'pe', setNumber: 1, weight: 77.5, reps: 9 }),
        set({ setNumber: 1, weight: 70, reps: 10 }),
        set({ setNumber: 3, weight: 0, reps: 0 })
      ]
      const expectedSet = fields => ({
        planExerciseId: null, exerciseId: bench.id, targetWeight: null, targetMinReps: 8, targetMaxReps: 12, restSeconds: 180, completedAt: null, ...bilateral, ...fields
      })

      expect(buildAddedExercise(bench, history, 5)).toEqual({
        workoutExercise: { exerciseId: bench.id, warmupRestSeconds: 180 },
        sets: [
          expectedSet({ setNumber: 1, sortOrder: 5, weight: 77.5, reps: 9 }),
          expectedSet({ setNumber: 2, sortOrder: 6, weight: null, reps: 12 }),
          expectedSet({ setNumber: 3, sortOrder: 7, weight: 0, reps: 0 })
        ]
      })
    })

    it('has room for a set up to the highest set number', () => {
      const setsOf = count => Array.from({ length: count }, (_, index) => storedSet({ setNumber: index + 1 }))

      expect(canAddSet({ sets: setsOf(99) })).toBe(true)
      expect(canAddSet({ sets: setsOf(100) })).toBe(false)
    })

    it('rests 90 seconds for an added exercise without a recommended rest', () => {
      const { workoutExercise, sets } = buildAddedExercise(curls, [], 0)

      expect([workoutExercise.warmupRestSeconds, ...sets.map(item => item.restSeconds)]).toEqual([90, 90, 90, 90])
    })

    it('numbers the given sets from 1', () => {
      const sets = [storedSet({ setNumber: 1 }), storedSet({ setNumber: 3 }), storedSet({ setNumber: 4 })]

      renumberSets(sets)

      expect(sets.map(item => item.setNumber)).toEqual([1, 2, 3])
    })

    it('sorts the sets by the order of the workout exercises and the set number and counts sortOrder from 0', () => {
      const benchOne = storedSet({ id: 'bench-1', sortOrder: 0 })
      const curlsOne = storedSet({ id: 'curls-1', exerciseId: curls.id, sortOrder: 1 })
      const legsOne = storedSet({ id: 'legs-1', exerciseId: 'legs', sortOrder: 2 })
      const benchTwo = storedSet({ id: 'bench-2', setNumber: 2, sortOrder: 3 })
      const sets = [benchOne, curlsOne, legsOne, benchTwo]
      const workoutExercises = [{ id: 'we-bench', exerciseId: bench.id }, { id: 'we-curls', exerciseId: curls.id }, { id: 'we-legs', exerciseId: 'legs' }]

      reorderSets(sets, workoutExercises, ['we-legs', 'we-bench', 'we-curls'])

      // The same objects in the same list
      expect(sets).toEqual([legsOne, benchOne, benchTwo, curlsOne])
      expect(sets.map(item => item.sortOrder)).toEqual([0, 1, 2, 3])
      expect(exerciseGroups(sets).map(group => group.exerciseId)).toEqual(['legs', bench.id, curls.id])
    })

    it('sorts the exercises that are not listed behind the listed ones in their order', () => {
      const sets = ['bench', 'curls', 'legs'].map((exerciseId, sortOrder) => storedSet({ id: exerciseId, exerciseId, sortOrder }))
      const workoutExercises = sets.map(item => ({ id: `we-${item.exerciseId}`, exerciseId: item.exerciseId }))

      reorderSets(sets, workoutExercises, ['we-legs'])

      expect(sets.map(item => [item.exerciseId, item.sortOrder])).toEqual([['legs', 0], ['bench', 1], ['curls', 2]])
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

    it('compares the weaker sides and only sets of the same mode', () => {
      const unilateralHistory = [...history, sidedSet(16, 8, 14, 8)]

      expect(personalRecords([sidedSet(20, 8, 14, 9, { id: 's1' })], unilateralHistory)).toEqual([
        { exerciseId: curls.id, setId: 's1', type: 'REPS', weight: 14, reps: 9, delta: 1 }
      ])
      expect(personalRecords([sidedSet(20, 8, 16, 6, { id: 's1' })], unilateralHistory)).toEqual([
        { exerciseId: curls.id, setId: 's1', type: 'WEIGHT', weight: 16, reps: 6, delta: 2 }
      ])
      // The history of the curls is bilateral
      expect(personalRecords([sidedSet(20, 8, 20, 8)], history)).toEqual([])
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
