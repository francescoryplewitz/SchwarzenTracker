import { describe, expect, it } from 'vitest'
import { padDuration, ringCircumference, ringDashOffset } from '../../../src/components/tracker/ringMath.js'

describe('ringMath', () => {
  it('computes the ring dash offset', () => {
    expect(ringDashOffset(10, 10, 1)).toBe(0)
    expect(ringDashOffset(0, 10, 1)).toBeCloseTo(2 * Math.PI, 10)
    expect(ringCircumference(1)).toBeCloseTo(2 * Math.PI, 10)
  })

  it('keeps the ring full when more time remains than the total', () => {
    expect(ringDashOffset(15, 10, 1)).toBe(0)
  })

  it('pads durations to mm:ss', () => {
    expect(padDuration('1:24')).toBe('01:24')
    expect(padDuration('12:00')).toBe('12:00')
  })
})
