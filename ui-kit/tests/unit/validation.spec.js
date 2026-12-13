import { describe, expect, it } from 'vitest'
import { rules, validate } from '../../src/validation.js'

describe('validation', () => {
  describe('rules', () => {
    it('required rejects blank values and accepts everything else', () => {
      const rule = rules.required('Pflichtfeld')

      expect([null, undefined, '', '   '].map(rule)).toEqual(['Pflichtfeld', 'Pflichtfeld', 'Pflichtfeld', 'Pflichtfeld'])
      expect([0, 'a', false].map(rule)).toEqual([true, true, true])
    })

    it('minLength and maxLength count characters and skip blank values', () => {
      expect(rules.minLength(3, 'Zu kurz')('ab')).toBe('Zu kurz')
      expect(rules.minLength(3, 'Zu kurz')('abc')).toBe(true)
      expect(rules.minLength(3, 'Zu kurz')('')).toBe(true)
      expect(rules.maxLength(3, 'Zu lang')('abcd')).toBe('Zu lang')
      expect(rules.maxLength(3, 'Zu lang')('abc')).toBe(true)
    })

    it('number accepts numbers and numeric text and rejects NaN', () => {
      const rule = rules.number('Keine Zahl')

      expect([82.5, '82.5', null].map(rule)).toEqual([true, true, true])
      expect([NaN, 'abc'].map(rule)).toEqual(['Keine Zahl', 'Keine Zahl'])
    })

    it('min and max check inclusive limits and skip blank values', () => {
      expect(rules.min(0, 'Zu klein')(-1)).toBe('Zu klein')
      expect(rules.min(0, 'Zu klein')(0)).toBe(true)
      expect(rules.max(500, 'Zu groß')(501)).toBe('Zu groß')
      expect(rules.max(500, 'Zu groß')(500)).toBe(true)
      expect(rules.max(500, 'Zu groß')(null)).toBe(true)
    })

    it('url accepts only http and https addresses and skips blank values', () => {
      const rule = rules.url('Keine Adresse')

      expect(['https://youtube.com/watch?v=x', 'http://example.com', '', null].map(rule)).toEqual([true, true, true, true])
      expect(['youtube.com/watch?v=x', 'javascript:alert(1)', 'ftp://example.com', 'https://'].map(rule))
        .toEqual(['Keine Adresse', 'Keine Adresse', 'Keine Adresse', 'Keine Adresse'])
    })
  })

  describe('validate', () => {
    it('returns the message of the first failing rule', () => {
      const fieldRules = [rules.required('Pflichtfeld'), rules.min(10, 'Zu klein'), rules.max(5, 'Zu groß')]

      expect(validate(null, fieldRules)).toBe('Pflichtfeld')
      expect(validate(7, fieldRules)).toBe('Zu klein')
    })

    it('returns true when all rules pass or none are given', () => {
      expect(validate(7, [rules.min(5, 'Zu klein')])).toBe(true)
      expect(validate('x', [])).toBe(true)
    })
  })
})
