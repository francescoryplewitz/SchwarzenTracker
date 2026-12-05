import { describe, expect, it } from 'vitest'
import { icons } from '../../src/constants/icons.js'

describe('icons', () => {
  it('maps every key to an mdi-v7 class name', () => {
    const names = Object.values(icons).flatMap(group => Object.values(group))
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) {
      expect(name).toMatch(/^mdi-[a-z0-9-]+$/)
    }
  })
})
