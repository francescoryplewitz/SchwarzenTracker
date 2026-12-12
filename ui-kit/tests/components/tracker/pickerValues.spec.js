import { describe, expect, it } from 'vitest'
import { formatFraction, fractionValues, integerValues, isValidStep, parseDuration, snapValue, splitValue, stepDigits, stepValues } from '../../../src/components/tracker/pickerValues.js'

describe('pickerValues', () => {
  it('accepts steps of 1 or more and fractions that divide 1', () => {
    expect([1, 2.5, 0.5, 0.25, 0.2, 0.1, 0.125].every(isValidStep)).toBe(true)
    expect([0.3, 0.4, 0.75].some(isValidStep)).toBe(false)
  })

  it('counts the decimal places of the step', () => {
    expect([1, 2.5, 0.25, 0.125].map(stepDigits)).toEqual([0, 1, 2, 3])
  })

  it('snaps to multiples of the step within min and max', () => {
    const range = { min: 0, max: 300, step: 0.25 }

    expect(snapValue(82.4, range)).toBe(82.5)
    expect(snapValue(82.1, range)).toBe(82)
    expect(snapValue(301, range)).toBe(300)
    expect(snapValue(-2, range)).toBe(0)
    expect(snapValue(0.3, { min: 0.1, max: 0.95, step: 0.1 })).toBe(0.3)
    expect(snapValue(5, { min: 1, max: 9, step: 2.5 })).toBe(5)
    expect(snapValue(9.9, { min: 1, max: 9, step: 2.5 })).toBe(7.5)
  })

  it('lists the multiples of the step for one wheel', () => {
    expect(stepValues({ min: 0, max: 4, step: 1 })).toEqual([0, 1, 2, 3, 4])
    expect(stepValues({ min: 1, max: 9, step: 2.5 })).toEqual([2.5, 5, 7.5])
    expect(stepValues({ min: 0, max: 0.3, step: 0.1 })).toEqual([0, 0.1, 0.2, 0.3])
  })

  it('lists integers and fractions for the dual wheel', () => {
    expect(integerValues({ min: 0.5, max: 3.75 })).toEqual([0, 1, 2, 3])
    expect(fractionValues(0.25)).toEqual([0, 0.25, 0.5, 0.75])
    expect(fractionValues(0.5)).toEqual([0, 0.5])
  })

  it('splits a value into integer and fraction', () => {
    expect(splitValue(82.75, 0.25)).toEqual({ integer: 82, fraction: 0.75 })
    expect(splitValue(0.3, 0.1)).toEqual({ integer: 0, fraction: 0.3 })
  })

  it('formats fractions with the digits of the step', () => {
    expect(formatFraction(0, 0.25)).toBe('00')
    expect(formatFraction(0.25, 0.25)).toBe('25')
    expect(formatFraction(0.5, 0.5)).toBe('5')
  })
  it('parses m:ss into seconds and gives NaN for other text', () => {
    expect(['1:30', '0:45', '2: 05', '3:'].map(parseDuration)).toEqual([90, 45, 125, 180])
    expect(parseDuration('a:10')).toBeNaN()
  })
})
