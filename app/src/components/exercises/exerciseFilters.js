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

export const matchesFilters = (exercise, filters, search) =>
  exercise.name.toLowerCase().includes(search.trim().toLowerCase()) &&
  matchesAny(filters.muscleGroups, exercise.muscleGroups) &&
  matchesAny(filters.equipment, [exercise.equipment]) &&
  matchesAny(filters.categories, [exercise.category]) &&
  (!filters.onlyFavorites || exercise.isFavorite) &&
  (!filters.onlyOwn || !exercise.isSystem)

// One chip per active filter value; remove() takes it out of the filters
export function activeFilterChips (t, filters) {
  const valueChips = (list, section) => list.map(value => ({
    key: `${section}-${value}`,
    label: t(`${section}.${value}`),
    remove: () => list.splice(list.indexOf(value), 1)
  }))
  return [
    ...valueChips(filters.muscleGroups, 'muscleGroups'),
    ...valueChips(filters.equipment, 'equipment'),
    ...valueChips(filters.categories, 'categories'),
    ...(filters.onlyFavorites ? [{ key: 'favorites', label: t('exercises.filters.favoritesChip'), remove: () => { filters.onlyFavorites = false } }] : []),
    ...(filters.onlyOwn ? [{ key: 'own', label: t('exercises.filters.ownChip'), remove: () => { filters.onlyOwn = false } }] : [])
  ]
}

export function toggleValue (list, value) {
  if (list.includes(value)) {
    list.splice(list.indexOf(value), 1)
  } else {
    list.push(value)
  }
}
