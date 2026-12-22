import { describe, expect, it } from 'vitest'
import { i18n } from '../../../src/i18n/index.js'
import {
  groupName, isPrefilled, nextStepText, repsText, stepDots, targetLine, weightText
} from '../../../src/components/workouts/workoutFormat.js'

const { t } = i18n.global
// Number formatting of the kit in German (useUiFormat needs a mounted app)
const format = { formatNumber: value => new Intl.NumberFormat('de-DE').format(value) }
const set = fields => ({ targetMinReps: 6, targetMaxReps: 8, targetWeight: 82.5, weight: 80, reps: 8, exercise: { name: 'Bankdrücken' }, ...fields })

describe('Workout format', () => {
  it('shows the target of a guided step with and without weight', () => {
    expect(targetLine(t, format, set())).toBe('6–8 Wdh. · 82,5 kg')
    expect(targetLine(t, format, set({ targetMinReps: 8, targetWeight: null }))).toBe('8 Wdh.')
  })

  it('shows a value as prefilled until its set is complete or it was entered', () => {
    const entered = new Set(['1-weight'])

    expect(isPrefilled(entered, set({ id: '1', completedAt: null }), 'reps')).toBe(true)
    expect(isPrefilled(entered, set({ id: '1', completedAt: null }), 'weight')).toBe(false)
    expect(isPrefilled(entered, set({ id: '2', completedAt: '2026-12-11T09:00:00.000Z' }), 'reps')).toBe(false)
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
  })
})
