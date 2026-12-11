import { describe, expect, it } from 'vitest'
import { i18n } from '../../../src/i18n/index.js'
import { activeFilterChips, createFilters, matchesFilters, resetFilters } from '../../../src/components/plans/planFilters.js'

const t = i18n.global.t
const exerciseOf = muscleGroups => ({ exercise: { muscleGroups } })
const legs = { name: 'Beine', isSystem: false, isFavorite: false, exercises: [exerciseOf(['QUADS', 'GLUTES'])] }
const push = { name: 'Push', isSystem: true, isFavorite: true, exercises: [exerciseOf(['CHEST'])] }

const visible = (filters, search = '') => [legs, push].filter(plan => matchesFilters(plan, filters, search)).map(plan => plan.name)

describe('planFilters', () => {
  it('matches a trimmed part of the name regardless of case', () => {
    expect(visible(createFilters(), ' BEI ')).toEqual(['Beine'])
    expect(visible(createFilters(), 'rücken')).toEqual([])
  })

  it('matches any of the selected muscle groups', () => {
    expect(visible({ ...createFilters(), muscleGroups: ['GLUTES', 'CHEST'] })).toEqual(['Beine', 'Push'])
    expect(visible({ ...createFilters(), muscleGroups: ['CHEST'] })).toEqual(['Push'])
  })

  it('combines the filters with AND', () => {
    expect(visible({ ...createFilters(), onlyFavorites: true })).toEqual(['Push'])
    expect(visible({ ...createFilters(), onlyOwn: true })).toEqual(['Beine'])
    expect(visible({ ...createFilters(), onlySystem: true })).toEqual(['Push'])
    expect(visible({ ...createFilters(), muscleGroups: ['QUADS'], onlyFavorites: true })).toEqual([])
  })

  it('offers one chip per active filter that removes it', () => {
    const filters = { muscleGroups: ['GLUTES', 'CHEST'], onlyFavorites: true, onlyOwn: true, onlySystem: false }

    const chips = activeFilterChips(t, filters)
    expect(chips.map(chip => chip.label)).toEqual(['Gesäß', 'Brust', 'Favoriten', 'Eigene'])
    chips[0].remove()
    chips[2].remove()
    chips[3].remove()

    expect(filters).toEqual({ ...createFilters(), muscleGroups: ['CHEST'] })
    expect(activeFilterChips(t, { ...createFilters(), onlySystem: true }).map(chip => chip.key)).toEqual(['system'])
  })

  it('resets all filters in place', () => {
    const filters = { muscleGroups: ['BACK'], onlyFavorites: true, onlyOwn: false, onlySystem: true }
    const muscleGroups = filters.muscleGroups

    resetFilters(filters)

    expect(filters).toEqual(createFilters())
    expect(filters.muscleGroups).toBe(muscleGroups)
  })
})
