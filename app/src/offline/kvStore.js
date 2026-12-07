import { queryRows, runStatement } from './database.js'

// Returns null for a key that was never stored
export async function getValue (key) {
  const [row] = await queryRows('SELECT value FROM kv WHERE key = ?', [key])
  return row == null ? null : JSON.parse(row.value)
}

export async function setValue (key, value) {
  await runStatement('INSERT OR REPLACE INTO kv (key, value, updatedAt) VALUES (?, ?, ?)', [key, JSON.stringify(value), new Date().toISOString()])
}
