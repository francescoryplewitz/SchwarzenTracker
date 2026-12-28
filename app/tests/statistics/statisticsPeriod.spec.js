import { describe, expect, it } from 'vitest'
import { buckets, dayCount, dayOf, isMonthly, isoWeekNumber, presetPeriod, timeRange } from '../../src/statistics/statisticsPeriod.js'

// Days are local to the device: a zone with a DST change makes the local/UTC difference visible (vitest isolates the file)
process.env.TZ = 'Europe/Berlin'

describe('Statistics period', () => {
  it.each([
    ['month', new Date(2026, 11, 28, 23, 59), '2026-11-29', '2026-12-28'],
    ['quarter', new Date(2026, 11, 28, 0, 0), '2026-09-29', '2026-12-28'],
    ['year', new Date(2026, 11, 28), '2025-12-29', '2026-12-28'],
    ['quarter', new Date(2027, 0, 15), '2026-10-16', '2027-01-15'],
    ['quarter', new Date(2026, 4, 31), '2026-03-01', '2026-05-31'],
    ['year', new Date(2028, 1, 29), '2027-03-01', '2028-02-29'],
    ['all', new Date(2026, 11, 28), '2024-05-01', '2026-12-28']
  ])('ends the preset %s today', (preset, now, from, to) => {
    expect(presetPeriod(preset, now, '2024-05-01')).toEqual({ from, to })
  })

  it.each([
    ['Monday shortly after local midnight, still Sunday in UTC', '2026-12-06T23:30:00.000Z', '2026-12-07'],
    ['Sunday late evening after the DST change', '2026-10-25T22:30:00.000Z', '2026-10-25']
  ])('finds the local day of a timestamp on %s', (_, timestamp, day) => {
    expect(dayOf(timestamp)).toBe(day)
  })

  it('counts the days and reads from local midnight to local midnight across the DST change', () => {
    const period = { from: '2026-10-24', to: '2026-10-25' }

    expect(dayCount(period)).toBe(2)
    expect(timeRange(period)).toEqual({ since: '2026-10-23T22:00:00.000Z', before: '2026-10-25T23:00:00.000Z' })
  })

  it('splits a period into weeks from Monday, cut at its ends', () => {
    expect(buckets({ from: '2026-10-21', to: '2026-11-03' })).toEqual([
      { key: '2026-10-19', from: '2026-10-21', to: '2026-10-25' },
      { key: '2026-10-26', from: '2026-10-26', to: '2026-11-01' },
      { key: '2026-11-02', from: '2026-11-02', to: '2026-11-03' }
    ])
  })

  it('has one week for a single day', () => {
    expect(buckets({ from: '2026-12-13', to: '2026-12-13' })).toEqual([{ key: '2026-12-07', from: '2026-12-13', to: '2026-12-13' }])
  })

  it('splits a period above half a year into months', () => {
    const half = { from: '2026-06-22', to: '2026-12-28' }
    const longer = { from: '2026-06-21', to: '2026-12-28' }

    expect([isMonthly(half), isMonthly(longer)]).toEqual([false, true])
    expect(buckets(longer)).toHaveLength(7)
    expect(buckets(longer)[0]).toEqual({ key: '2026-06-01', from: '2026-06-21', to: '2026-06-30' })
    expect(buckets(longer).at(-1)).toEqual({ key: '2026-12-01', from: '2026-12-01', to: '2026-12-28' })
  })

  it.each([
    ['2026-12-07', 50],
    ['2026-12-13', 50],
    ['2026-12-28', 53],
    ['2027-01-04', 1],
    ['2025-12-29', 1],
    ['2026-10-26', 44]
  ])('numbers the week of %s as ISO week %i', (day, number) => {
    expect(isoWeekNumber(day)).toBe(number)
  })
})
