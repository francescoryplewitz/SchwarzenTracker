import { describe, expect, it } from 'vitest'
import { labelIndexes, linePath, nearestIndex, niceTicks, plotLeft, scaleLinear, yOf } from '../../../src/components/display/chartMath.js'

describe('chartMath', () => {
  it.each([
    [72.5, 108, [70, 80, 90, 100, 110]],
    [0, 1, [0, 0.25, 0.5, 0.75, 1]],
    [0.1, 0.3, [0.1, 0.15, 0.2, 0.25, 0.3]],
    [80, 80, [80, 100]],
    [0, 0, [0, 0.25]]
  ])('builds nice ticks for %s..%s', (min, max, ticks) => {
    expect(niceTicks(min, max)).toEqual(ticks)
  })

  it.each([
    [0, [0, 1]],
    [3, [0, 1, 2, 3]],
    [9, [0, 5, 10]],
    [24350, [0, 10000, 20000, 30000]]
  ])('builds whole ticks for counts up to %s', (max, ticks) => {
    expect(niceTicks(0, max, { integer: true })).toEqual(ticks)
  })

  it('scales a value linearly between domain and range', () => {
    expect(scaleLinear(90, [70, 110], [176, 36])).toBe(106)
    expect(yOf(5, [0, 5, 10])).toBe(91)
  })

  it('makes room for the longest tick text', () => {
    expect(plotLeft(['0', '10.000'])).toBe(58)
  })

  it('joins points to an svg path', () => {
    expect(linePath([{ x: 0, y: 10 }, { x: 5.5, y: 0.1 + 0.2 }])).toBe('M0,10 L5.5,0.3')
  })

  it('thins the labels from the last point and keeps the neighbours of the selected one free', () => {
    const every20 = Array.from({ length: 13 }, (_, index) => 30 + 20 * index)

    expect(labelIndexes([40, 110, 180], 1)).toEqual([0, 1, 2])
    expect(labelIndexes(every20, 12)).toEqual([0, 4, 8, 12])
    expect(labelIndexes(every20, 5)).toEqual([0, 5, 12])
    expect(labelIndexes([170], 0)).toEqual([0])
  })

  it('finds the nearest point', () => {
    expect(nearestIndex([10, 20, 30], -5)).toBe(0)
    expect(nearestIndex([10, 20, 30], 24)).toBe(1)
    expect(nearestIndex([10, 20, 30], 99)).toBe(2)
  })
})
