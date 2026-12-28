import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite'
import { migrations } from './migrations.js'

const databaseName = 'schwarzentracker'
const sqlite = new SQLiteConnection(CapacitorSQLite)
let database = null

async function connect () {
  // After a WebView reload the native side may still hold the old connection
  await sqlite.checkConnectionsConsistency()
  await sqlite.addUpgradeStatement(databaseName, migrations)
  // A failed open leaves its connection registered, a new createConnection would be rejected
  const { result: registered } = await sqlite.isConnection(databaseName, false)
  const connection = registered
    ? await sqlite.retrieveConnection(databaseName, false)
    : await sqlite.createConnection(databaseName, false, 'no-encryption', migrations.at(-1).toVersion, false)
  await connection.open()
  return connection
}

// A failed open is not kept, so the next access tries again
export function openDatabase () {
  database ??= connect().catch((error) => {
    database = null
    throw error
  })
  return database
}

// '?, ?, ?' for the values of an IN list
export const placeholders = list => list.map(() => '?').join(', ')

export async function queryRows (statement, values = []) {
  const { values: rows } = await (await openDatabase()).query(statement, values)
  return rows
}

export async function runStatement (statement, values = []) {
  await (await openDatabase()).run(statement, values)
}

// list = [{ statement, values }], all run in one transaction
export async function runStatements (list) {
  await (await openDatabase()).executeSet(list)
}

// kv keys that belong to the device and not to the user: Android opens the system screen for exact alarms only once
const deviceKeys = ['exactAlarmAsked']

// Every stored data of the user, unsent writes included; covers the tables of later migrations too
export async function clearAll () {
  const tables = await queryRows("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
  await runStatements(tables.map(({ name }) => name === 'kv'
    ? { statement: `DELETE FROM kv WHERE key NOT IN (${placeholders(deviceKeys)})`, values: deviceKeys }
    : { statement: `DELETE FROM ${name}`, values: [] }))
}
