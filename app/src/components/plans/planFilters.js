// Local search and filters of the plan list: OR within the muscle groups, AND between the filters
import { planMuscleGroups } from './planOptions.js'

export const createFilters = () => ({ muscleGroups: [], onlyFavorites: false, onlyOwn: false, onlySystem: false })

export function resetFilters (filters) {
  filters.muscleGroups.splice(0)
  filters.onlyFavorites = false
  filters.onlyOwn = false
  filters.onlySystem = false
}

const matchesMuscleGroups = (selected, plan) => selected.length === 0 || planMuscleGroups(plan).some(key => selected.includes(key))

export const matchesFilters = (plan, filters, search) =>
  plan.name.toLowerCase().includes(search.trim().toLowerCase()) &&
  matchesMuscleGroups(filters.muscleGroups, plan) &&
  (!filters.onlyFavorites || plan.isFavorite) &&
  (!filters.onlyOwn || !plan.isSystem) &&
  (!filters.onlySystem || plan.isSystem)

const flagChip = (filters, flag, key, label) => (filters[flag]
  ? [{ key, label, remove: () => { filters[flag] = false } }]
  : [])

// One chip per active filter value; remove() takes it out of the filters
export const activeFilterChips = (t, filters) => [
  ...filters.muscleGroups.map(value => ({
    key: `muscleGroups-${value}`,
    label: t(`muscleGroups.${value}`),
    remove: () => filters.muscleGroups.splice(filters.muscleGroups.indexOf(value), 1)
  })),
  ...flagChip(filters, 'onlyFavorites', 'favorites', t('plans.filters.favoritesChip')),
  ...flagChip(filters, 'onlyOwn', 'own', t('plans.filters.ownChip')),
  ...flagChip(filters, 'onlySystem', 'system', t('plans.filters.systemChip'))
]
