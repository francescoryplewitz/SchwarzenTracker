import { describe, expect, it } from 'vitest'
import { i18n } from '../../../src/i18n/index.js'
import { planSummary, repsLabel, targetsSummary } from '../../../src/components/plans/planOptions.js'

const t = i18n.global.t
const format = { formatNumber: value => String(value).replace('.', ','), formatDuration: seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` }
const exercise = { name: 'Kniebeugen', muscleGroups: ['QUADS', 'GLUTES'], recommendedRestSeconds: null }
const planExercise = { sets: 5, minReps: 5, maxReps: 5, targetWeight: null, restSeconds: null, exercise }
const plan = { name: 'Beine', exercises: [planExercise] }

describe('planOptions', () => {
  it('shows a fixed number of repetitions without range', () => {
    expect(repsLabel(planExercise)).toBe('5')
    expect(repsLabel({ minReps: 8, maxReps: 12 })).toBe('8–12')
  })

  it('summarizes targets without weight with the default rest', () => {
    expect(targetsSummary(t, format, planExercise)).toBe('5 × 5 · 1:30 Pause')
  })

  it('names an exercise trained one side at a time and leaves out the rest', () => {
    const lunges = { sets: 3, minReps: 8, maxReps: 10, targetWeight: 16, restSeconds: null, unilateral: false, exercise: { ...exercise, laterality: 'UNILATERAL' } }

    expect(targetsSummary(t, format, lunges)).toBe('Einseitig · 3 × 8–10 · 16 kg')
    expect(targetsSummary(t, format, { ...lunges, unilateral: true, exercise: { ...exercise, laterality: 'BILATERAL' } })).toBe('3 × 8–10 · 16 kg · 1:30 Pause')
  })

  it('summarizes a plan with its exercises and sets', () => {
    expect(planSummary(t, plan)).toBe('Eine Übung · 5 Sätze')
  })
})
