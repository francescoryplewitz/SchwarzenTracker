import { describe, expect, it } from 'vitest'
import { i18n } from '../../../src/i18n/index.js'
import { repsText, setExerciseName, targetText, weightText } from '../../../src/components/workouts/workoutFormat.js'

const { t } = i18n.global
// Number formatting of the kit in German (useUiFormat needs a mounted app)
const format = { formatNumber: value => new Intl.NumberFormat('de-DE').format(value) }
const set = fields => ({ targetMinReps: 6, targetMaxReps: 8, targetWeight: 82.5, weight: 80, reps: 8, exercise: { name: 'Bankdrücken' }, ...fields })

describe('Workout format', () => {
  it('shows the target with range and weight, a fixed number and no weight', () => {
    expect(targetText(t, format, set())).toBe('6–8 × 82,5 kg')
    expect(targetText(t, format, set({ targetMinReps: 8 }))).toBe('8 × 82,5 kg')
    expect(targetText(t, format, set({ targetWeight: null }))).toBe('6–8')
  })

  it('shows the values of a set and a dash while one is not set', () => {
    expect([weightText(format, set()), repsText(set())]).toEqual(['80', '8'])
    expect([weightText(format, set({ weight: null })), repsText(set({ reps: null }))]).toEqual(['–', '–'])
  })

  it('names a set without stored exercise as unknown', () => {
    expect(setExerciseName(t, set())).toBe('Bankdrücken')
    expect(setExerciseName(t, set({ exercise: null }))).toBe('Unbekannte Übung')
  })
})
