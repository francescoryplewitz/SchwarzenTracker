// Local search and filters of the exercise list: OR within a group, AND between the groups
export const createFilters = () => ({ muscleGroups: [], equipment: [], categories: [], onlyFavorites: false, onlyOwn: false })

export function resetFilters (filters) {
  filters.muscleGroups.splice(0)
  filters.equipment.splice(0)
  filters.categories.splice(0)
  filters.onlyFavorites = false
  filters.onlyOwn = false
}

const matchesAny = (selected, values) => selected.length === 0 || values.some(value => selected.includes(value))

// Every typed word stands in the name or in a search term ("bankdrücken kurzhantel", "RDL")
export function matchesSearch (exercise, search) {
  const text = [exercise.name, ...exercise.searchTerms].join(' ').toLowerCase()
  return search.trim().toLowerCase().split(/\s+/).every(word => text.includes(word))
}

export const matchesFilters = (exercise, filters, search) =>
  matchesSearch(exercise, search) &&
  matchesAny(filters.muscleGroups, exercise.muscleGroups) &&
  matchesAny(filters.equipment, [exercise.equipment]) &&
  matchesAny(filters.categories, [exercise.category]) &&
  (!filters.onlyFavorites || exercise.isFavorite) &&
  (!filters.onlyOwn || !exercise.isSystem)

// Texts of the active filter values, e.g. for the count and the filter line above the list
export const activeFilterLabels = (t, filters) => [
  ...filters.muscleGroups.map(value => t(`muscleGroups.${value}`)),
  ...filters.equipment.map(value => t(`equipment.${value}`)),
  ...filters.categories.map(value => t(`categories.${value}`)),
  ...(filters.onlyFavorites ? [t('exercises.filters.favoritesChip')] : []),
  ...(filters.onlyOwn ? [t('exercises.filters.ownChip')] : [])
]

export function toggleValue (list, value) {
  if (list.includes(value)) {
    list.splice(list.indexOf(value), 1)
  } else {
    list.push(value)
  }
}
