const plans = ['Push Day A', 'Pull Day A', 'Beine', 'Ganzkörper', 'Oberkörper B']
const statuses = ['finished', 'finished', 'finished', 'aborted', 'running']

export const statusTones = {
  finished: { label: 'Fertig', tone: 'positive' },
  aborted: { label: 'Abgebrochen', tone: 'negative' },
  running: { label: 'Läuft', tone: 'info' }
}

// Deterministic sample history: one workout every second day, going back from 1 Dec 2026
export const workoutPage = (offset, count) => Array.from({ length: count }, (item, index) => {
  const number = offset + index
  return {
    id: number + 1,
    date: new Date(Date.UTC(2026, 11, 1 - number * 2)).toISOString().slice(0, 10),
    plan: plans[number % plans.length],
    duration: 2400 + ((number * 397) % 2400),
    volume: number % 7 === 6 ? null : 4200 + ((number * 1291) % 6000),
    status: statuses[number % statuses.length]
  }
})

export const sortRows = (rows, sortBy) => {
  const direction = sortBy.descending ? -1 : 1
  rows.sort((first, second) => {
    const a = first[sortBy.name] ?? -Infinity
    const b = second[sortBy.name] ?? -Infinity
    return (a > b ? 1 : a < b ? -1 : 0) * direction
  })
}
