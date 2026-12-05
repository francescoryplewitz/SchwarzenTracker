import { describe, expect, it } from 'vitest'
import {
  labelStep,
  linePath,
  niceTicks,
  padDuration,
  ringDashOffset,
  scaleLinear,
  tooltipAnchor
} from '../../../src/components/tracker/chartMath.js'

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

  it('scales a value linearly between domain and range', () => {
    expect(scaleLinear(90, [70, 110], [176, 36])).toBe(106)
  })

  it('joins points to an svg path', () => {
    expect(linePath([{ x: 0, y: 10 }, { x: 5.5, y: 0.1 + 0.2 }])).toBe('M0,10 L5.5,0.3')
  })

  it('limits the number of x labels', () => {
    expect(labelStep(6)).toBe(1)
    expect(labelStep(10)).toBe(2)
    expect(labelStep(13)).toBe(3)
  })

  it('computes the ring dash offset', () => {
    expect(ringDashOffset(10, 10, 1)).toBe(0)
    expect(ringDashOffset(0, 10, 1)).toBeCloseTo(2 * Math.PI, 10)
  })

  it('keeps the ring full when more time remains than the total', () => {
    expect(ringDashOffset(15, 10, 1)).toBe(0)
  })

  it('pads durations to mm:ss', () => {
    expect(padDuration('1:24')).toBe('01:24')
    expect(padDuration('12:00')).toBe('12:00')
  })

  it.each([
    [0.1, 'start'],
    [0.5, 'center'],
    [0.9, 'end']
  ])('anchors a tooltip at ratio %s to %s', (ratio, anchor) => {
    expect(tooltipAnchor(ratio)).toBe(anchor)
  })
})
