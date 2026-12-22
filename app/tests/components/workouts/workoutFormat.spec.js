import { describe, expect, it } from 'vitest'
import { i18n } from '../../../src/i18n/index.js'
import {
  dotsLabel, groupName, isGroupUnilateral, isPrefilled, nextStepText, repsText, setText, sideField, stepDots, switchTarget, targetLine, weightText, withSide
} from '../../../src/components/workouts/workoutFormat.js'

const { t } = i18n.global
// Number formatting of the kit in German (useUiFormat needs a mounted app)
const format = { formatNumber: value => new Intl.NumberFormat('de-DE').format(value), formatDuration: seconds => `${seconds} s` }
const set = fields => ({ targetMinReps: 6, targetMaxReps: 8, targetWeight: 82.5, weight: 80, reps: 8, exercise: { name: 'Bankdrücken' }, ...fields })

describe('Workout format', () => {
  it('shows the target of a guided step with and without weight', () => {
    expect(targetLine(t, format, set())).toBe('6–8 Wdh. · 82,5 kg')
    expect(targetLine(t, format, set({ targetMinReps: 8, targetWeight: null }))).toBe('8 Wdh.')
  })

  it('shows a value as prefilled until its set is complete or it was entered', () => {
    const entered = new Set(['1-weight', '2-rightWeight'])
    const bilateral = completedAt => ({ side: null, completedAt })
    const left = { side: 'left', completedAt: null }
    const right = { side: 'right', completedAt: null }

    expect(isPrefilled(entered, { id: '1' }, bilateral(null), 'reps')).toBe(true)
    expect(isPrefilled(entered, { id: '1' }, bilateral(null), 'weight')).toBe(false)
    expect(isPrefilled(entered, { id: '2' }, bilateral('2026-12-11T09:00:00.000Z'), 'reps')).toBe(false)
    expect(isPrefilled(entered, { id: '2' }, left, 'weight')).toBe(true)
    expect(isPrefilled(entered, { id: '2' }, right, 'weight')).toBe(false)
  })

  it('names what follows a step: the next set, the warm-up, another exercise or the end', () => {
    const group = { exercise: { name: 'Bankdrücken' }, sets: [set({ id: '1', setNumber: 1, completedAt: 'done' }), set({ id: '2', setNumber: 2, completedAt: null })] }
    const other = { exercise: null, sets: [set({ id: '3', setNumber: 1 })] }
    const step = { key: '1', kind: 'set', group, set: group.sets[0] }

    expect(nextStepText(t, format, step, { kind: 'set', group, set: group.sets[1] })).toBe('Satz 2 · 6–8 Wdh. · 82,5 kg')
    expect(nextStepText(t, format, step, { kind: 'warmup', group })).toBe('Aufwärmen')
    expect(nextStepText(t, format, step, { kind: 'warmup', group: other })).toBe('Unbekannte Übung · ein Satz')
    expect(nextStepText(t, format, step, { kind: 'set', group: { ...group }, set: group.sets[1] })).toBe('Bankdrücken · 2 Sätze')
    expect(nextStepText(t, format, step, null)).toBe('Workout beenden')
    expect(groupName(t, group)).toBe('Bankdrücken')
    expect(stepDots({ kind: 'set', group, set: group.sets[1] })).toEqual(['done', 'current'])
    expect(stepDots({ kind: 'warmup', group })).toEqual(['done', 'open'])
  })

  it('shows the values of a set and a dash while one is not set', () => {
    expect([weightText(format, set()), repsText(set())]).toEqual(['80', '8'])
    expect([weightText(format, set({ weight: null })), repsText(set({ reps: null }))]).toEqual(['–', '–'])
    expect(setText(t, format, set())).toBe('80 kg × 8')
    expect(setText(t, format, set({ weight: null, reps: null }))).toBe('– kg × –')
  })

  describe('Unilateral sets', () => {
    const side = fields => set({ unilateral: true, restSeconds: 90, completedAt: null, leftCompletedAt: null, rightCompletedAt: null, ...fields })

    it('names the side in targets, fields and labels', () => {
      expect(targetLine(t, format, side())).toBe('6–8 Wdh. je Seite · 82,5 kg')
      expect(targetLine(t, format, side({ targetWeight: null }))).toBe('6–8 Wdh. je Seite')
      expect([sideField(null, 'weight'), sideField('left', 'reps'), sideField('right', 'weight')]).toEqual(['weight', 'reps', 'rightWeight'])
      expect([withSide(t, 'Gewicht', null), withSide(t, 'Gewicht', 'right')]).toEqual(['Gewicht', 'Gewicht · Rechts'])
    })

    it('shows the values of both sides and breaks a line only between them', () => {
      const text = setText(t, format, side({ weight: 16, reps: 8, rightWeight: 17.5, rightReps: null }))

      expect(text.split(' ')).toEqual(['L\u00a016\u00a0kg\u00a0×\u00a08\u00a0·', 'R\u00a017,5\u00a0kg\u00a0×\u00a0–'])
    })

    it('names the other side after the first one, then the rest and what follows it', () => {
      const sets = [side({ setNumber: 1 }), side({ setNumber: 2, leftCompletedAt: 'done' }), side({ setNumber: 3 })]
      const group = { exercise: { name: 'Curls' }, sets }
      const other = { exercise: { name: 'Bankdrücken' }, sets: [set()] }
      const [open, half] = sets.map(item => ({ kind: 'set', group, set: item }))
      const third = { kind: 'set', group, set: sets[2] }

      expect(nextStepText(t, format, open, third, 'left')).toBe('Rechts, ohne Pause')
      expect(nextStepText(t, format, open, null, 'right')).toBe('Links, ohne Pause')
      expect(nextStepText(t, format, half, third, 'right')).toBe('Pause 90 s, dann Satz 3')
      expect(nextStepText(t, format, half, { kind: 'warmup', group: other }, 'right')).toBe('Pause 90 s, dann Bankdrücken')
      expect(nextStepText(t, format, half, null, 'right')).toBe('Workout beenden')
      sets[1].restSeconds = 0
      expect(nextStepText(t, format, half, third, 'right')).toBe('Satz 3 · 6–8 Wdh. je Seite · 82,5 kg')
    })

    it('shows a half done set as half dot and says so', () => {
      const sets = [side({ completedAt: 'done' }), side({ leftCompletedAt: 'done' }), side()]
      const step = { kind: 'set', group: { sets }, set: sets[1] }

      expect(stepDots(step)).toEqual(['done', 'half', 'open'])
      expect(dotsLabel(t, '1/3 Sätze', sets)).toBe('1/3 Sätze · ein Satz zur Hälfte')
      expect(dotsLabel(t, '1/3 Sätze', [sets[0], sets[2]])).toBe('1/3 Sätze')
    })

    it('offers the other mode only for an exercise with both modes and a set that is not started', () => {
      const exercise = { laterality: 'EITHER' }
      const started = side({ leftCompletedAt: 'done' })

      expect(switchTarget({ exercise, sets: [started, side()] })).toBe(false)
      expect(switchTarget({ exercise, sets: [started, side({ unilateral: false })] })).toBe(true)
      expect(switchTarget({ exercise, sets: [started] })).toBe(null)
      expect(switchTarget({ exercise: { laterality: 'UNILATERAL' }, sets: [side()] })).toBe(null)
      expect(switchTarget({ exercise: null, sets: [side()] })).toBe(null)
      expect(isGroupUnilateral({ sets: [started, side({ unilateral: false })] })).toBe(false)
      expect(isGroupUnilateral({ sets: [started] })).toBe(true)
    })
  })
})
