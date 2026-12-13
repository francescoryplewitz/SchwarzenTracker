import { afterEach } from 'vitest'
import { createRequire } from 'node:module'

// Vite cannot resolve the prefix-only built-in node:sqlite, so it is loaded through require
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite')

// In-memory stand-in for @capacitor-community/sqlite, backed by the SQLite engine of Node
const databases = new Map()
const upgrades = new Map()

// node:sqlite returns null-prototype rows, the plugin returns plain objects
const toPlainRows = rows => rows.map(row => ({ ...row }))

// Tests let matching statements fail like a full or damaged device storage
let failingStatementPrefix = null

export function failStatementsStartingWith (prefix) {
  failingStatementPrefix = prefix
}

function throwIfFailing (statements) {
  if (failingStatementPrefix != null && statements.some(statement => statement.startsWith(failingStatementPrefix))) {
    throw new Error('disk I/O error')
  }
}

class FakeConnection {
  constructor (name, version) {
    this.name = name
    this.version = version
  }

  async open () {
    if (!databases.has(this.name)) {
      databases.set(this.name, new DatabaseSync(':memory:'))
    }
    this.database = databases.get(this.name)
    const currentVersion = this.database.prepare('PRAGMA user_version').get().user_version
    for (const upgrade of upgrades.get(this.name).filter(upgrade => upgrade.toVersion > currentVersion)) {
      throwIfFailing(upgrade.statements)
      upgrade.statements.forEach(statement => this.database.exec(statement))
    }
    this.database.exec(`PRAGMA user_version = ${this.version}`)
  }

  async query (statement, values = []) {
    return { values: toPlainRows(this.database.prepare(statement).all(...values)) }
  }

  async run (statement, values = []) {
    throwIfFailing([statement])
    const { changes } = this.database.prepare(statement).run(...values)
    return { changes: { changes } }
  }

  async executeSet (set) {
    if (set.length === 0) {
      throw new Error('Must provide a non-empty set of statements')
    }
    throwIfFailing(set.map(({ statement }) => statement))
    this.database.exec('BEGIN')
    try {
      set.forEach(({ statement, values }) => this.database.prepare(statement).run(...values))
      this.database.exec('COMMIT')
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
    return { changes: { changes: set.length } }
  }
}

export const CapacitorSQLite = {}

// Like the plugin, a connection stays registered until it is closed, even when its open failed
export class SQLiteConnection {
  connections = new Map()

  // JS and native registrations are the same map here, so they always match; the plugin would clear its registrations otherwise
  async checkConnectionsConsistency () {
    return { result: true }
  }

  async addUpgradeStatement (name, statements) {
    upgrades.set(name, statements)
  }

  async createConnection (name, encrypted, mode, version) {
    if (this.connections.has(name)) {
      throw new Error(`Connection ${name} already exists`)
    }
    this.connections.set(name, new FakeConnection(name, version))
    return this.connections.get(name)
  }

  async isConnection (name) {
    return { result: this.connections.has(name) }
  }

  async retrieveConnection (name) {
    return this.connections.get(name)
  }
}

// Every test starts with empty tables, the schema stays like on a device that already ran the migrations
afterEach(() => {
  failingStatementPrefix = null
  for (const database of databases.values()) {
    const tables = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
    tables.forEach(({ name }) => database.exec(`DELETE FROM ${name}`))
  }
})
