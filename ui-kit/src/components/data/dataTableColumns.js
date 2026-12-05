// Column shape: { name, label, field?, format?, sortable?, align?, primary?, secondary? }
// field is a row key or a function (row) => value and defaults to name.
// format(value, row) is display only; sorting stays with the caller.
export const defineColumns = columns => columns.map(column => ({
  align: 'left',
  sortable: false,
  primary: false,
  secondary: false,
  ...column,
  field: column.field ?? column.name
}))

const emptyValue = '–'

export const cellValue = (row, column) => {
  const value = typeof column.field === 'function' ? column.field(row) : row[column.field]
  if (value == null) {
    return emptyValue
  }
  return column.format === undefined ? value : column.format(value, row)
}

export const cellSlotName = column => `cell-${column.name}`

export const cellSlotProps = (row, column) => ({ row, column, value: cellValue(row, column) })

// Header click and sort sheet share one rule: same column toggles the direction, a new column starts ascending
export const nextSortBy = (sortBy, name) => ({
  name,
  descending: sortBy?.name === name ? !sortBy.descending : false
})
