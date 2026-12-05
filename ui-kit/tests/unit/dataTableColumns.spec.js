import { describe, expect, it } from 'vitest'
import { cellValue, defineColumns, nextSortBy } from '../../src/components/data/dataTableColumns.js'

describe('defineColumns', () => {
  it('fills defaults and keeps explicit settings', () => {
    const [plan, volume] = defineColumns([
      { name: 'plan', label: 'Plan' },
      { name: 'volume', label: 'Volumen', field: 'totalKg', align: 'right', sortable: true, primary: true }
    ])

    expect(plan).toEqual({ name: 'plan', label: 'Plan', field: 'plan', align: 'left', sortable: false, primary: false, secondary: false })
    expect(volume).toMatchObject({ field: 'totalKg', align: 'right', sortable: true, primary: true, secondary: false })
  })
})

describe('cellValue', () => {
  const row = { plan: 'Push Day A', totalKg: 4200, sets: [1, 2, 3], note: null }

  it('reads the field and formats it with value and row', () => {
    const [volume] = defineColumns([{ name: 'volume', label: 'Volumen', field: 'totalKg', format: (kg, item) => `${kg} kg · ${item.plan}` }])

    expect(cellValue(row, volume)).toBe('4200 kg · Push Day A')
  })

  it('supports a field function', () => {
    const [sets] = defineColumns([{ name: 'sets', label: 'Sätze', field: item => item.sets.length }])

    expect(cellValue(row, sets)).toBe(3)
  })

  it('shows a dash for missing values without calling format', () => {
    const [note, missing] = defineColumns([
      { name: 'note', label: 'Notiz', format: () => 'formatted' },
      { name: 'missing', label: 'Fehlt' }
    ])

    expect(cellValue(row, note)).toBe('–')
    expect(cellValue(row, missing)).toBe('–')
  })
})

describe('nextSortBy', () => {
  it('starts a new column ascending and toggles the active column', () => {
    expect(nextSortBy(null, 'date')).toEqual({ name: 'date', descending: false })
    expect(nextSortBy({ name: 'plan', descending: true }, 'date')).toEqual({ name: 'date', descending: false })
    expect(nextSortBy({ name: 'date', descending: false }, 'date')).toEqual({ name: 'date', descending: true })
    expect(nextSortBy({ name: 'date', descending: true }, 'date')).toEqual({ name: 'date', descending: false })
  })
})
