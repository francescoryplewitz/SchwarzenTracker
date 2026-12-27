import { describe, expect, it } from 'vitest'
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite'
import { failStatementsStartingWith } from '../mocks/capacitor/sqlite.js'
import { clearAll, openDatabase, queryRows, runStatement, runStatements } from '../../src/offline/database.js'
import { migrations } from '../../src/offline/migrations.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'

const columnsOf = async table => (await queryRows(`PRAGMA table_info(${table})`)).map(column => column.name)

// Opens an own database like the app does after an install (first open) or an update (later open with more migrations)
async function openAtVersion (name, toVersion) {
  const sqlite = new SQLiteConnection(CapacitorSQLite)
  await sqlite.addUpgradeStatement(name, migrations.filter(migration => migration.toVersion <= toVersion))
  const connection = await sqlite.createConnection(name, false, 'no-encryption', toVersion, false)
  await connection.open()
  return connection
}

const insert = (table, record) => [
  `INSERT INTO ${table} (${Object.keys(record).join(', ')}) VALUES (${Object.keys(record).map(() => '?').join(', ')})`, Object.values(record)
]
const planExercise = {
  id: 'pe', planId: 'plan', exerciseId: 'bench', dayType: 'A', sortOrder: 0, sets: 3, minReps: 8, maxReps: 12, targetWeight: 80, restSeconds: 120, notes: null, updatedAt: 'now'
}
const set = {
  id: 'set', workoutId: 'workout', planExerciseId: 'pe', exerciseId: 'bench', setNumber: 1, sortOrder: 0, weight: 80, reps: 8, targetWeight: 80, targetMinReps: 8, targetMaxReps: 12, restSeconds: 120, completedAt: null, updatedAt: 'now'
}

describe('Offline database', () => {
  // Runs first, before any other test of this file opened the connection
  it('opens the still registered connection again after a failed open', async () => {
    failStatementsStartingWith('CREATE TABLE')

    await expect(openDatabase()).rejects.toThrow('disk I/O error')
    failStatementsStartingWith(null)
    expect(await queryRows('SELECT 1 AS one')).toEqual([{ one: 1 }])
  })

  it('reuses one connection', async () => {
    expect(await openDatabase()).toBe(await openDatabase())
  })

  it('applies the migrations up to version 7', async () => {
    const [{ user_version: version }] = await queryRows('PRAGMA user_version')

    expect(version).toBe(7)
    expect(await columnsOf('outbox')).toEqual(['id', 'seq', 'kind', 'entityId', 'payload', 'state', 'errorStatus', 'createdAt', 'errorCode', 'parentId'])
    expect(await columnsOf('kv')).toEqual(['key', 'value', 'updatedAt'])
    expect(await columnsOf('exercises')).toEqual([
      'id', 'name', 'description', 'category', 'equipment', 'videoUrl', 'recommendedRestSeconds',
      'isSystem', 'isFavorite', 'forkedFromId', 'createdById', 'updatedAt', 'executionFeedback', 'laterality',
      'summary', 'searchTerms', 'primaryMuscles', 'secondaryMuscles'
    ])
    expect(await columnsOf('exerciseMuscleGroups')).toEqual(['exerciseId', 'muscleGroup'])
    expect(await columnsOf('plans')).toEqual(['id', 'name', 'description', 'isSystem', 'isFavorite', 'createdById', 'updatedAt'])
    expect(await columnsOf('planExercises')).toEqual([
      'id', 'planId', 'exerciseId', 'dayType', 'sortOrder', 'sets', 'minReps', 'maxReps', 'targetWeight', 'restSeconds', 'notes', 'updatedAt',
      'warmupRestSeconds', 'unilateral'
    ])
    expect(await columnsOf('workouts')).toEqual([
      'id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs', 'updatedAt'
    ])
    expect(await columnsOf('workoutSets')).toEqual([
      'id', 'workoutId', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight', 'targetMinReps',
      'targetMaxReps', 'restSeconds', 'completedAt', 'updatedAt', 'unilateral', 'rightWeight', 'rightReps', 'leftCompletedAt', 'rightCompletedAt'
    ])
    expect(await columnsOf('exerciseNotes')).toEqual(['id', 'exerciseId', 'note', 'createdAt', 'updatedAt'])
    expect(await columnsOf('workoutExercises')).toEqual(['id', 'workoutId', 'exerciseId', 'warmupRestSeconds', 'warmupCompletedAt', 'updatedAt'])
  })

  it('keeps the data of version 4 when it migrates to version 5', async () => {
    const old = await openAtVersion('migrationToVersion5', 4)
    await old.run(...insert('planExercises', planExercise))
    await old.run(...insert('workoutSets', set))

    const migrated = await openAtVersion('migrationToVersion5', 5)

    expect((await migrated.query('PRAGMA user_version')).values).toEqual([{ user_version: 5 }])
    expect((await migrated.query('SELECT * FROM planExercises')).values).toEqual([{ ...planExercise, warmupRestSeconds: null }])
    expect((await migrated.query('SELECT * FROM workoutSets')).values).toEqual([set])
    expect((await migrated.query('SELECT * FROM workoutExercises')).values).toEqual([])
  })

  it('keeps the data of version 5 as bilateral when it migrates to version 6', async () => {
    const exercise = {
      id: 'bench', name: 'Bankdrücken', description: '', category: 'COMPOUND', equipment: 'BARBELL', videoUrl: null, recommendedRestSeconds: 180, isSystem: 0, isFavorite: 1, forkedFromId: null, createdById: 1, updatedAt: 'now', executionFeedback: 'POSITIVE'
    }
    const storedPlanExercise = { ...planExercise, warmupRestSeconds: 60 }
    const completedSet = { ...set, completedAt: '2026-12-10T10:00:00.000Z' }
    const old = await openAtVersion('migrationToVersion6', 5)
    await old.run(...insert('exercises', exercise))
    await old.run(...insert('planExercises', storedPlanExercise))
    await old.run(...insert('workoutSets', completedSet))

    const migrated = await openAtVersion('migrationToVersion6', 6)

    expect((await migrated.query('PRAGMA user_version')).values).toEqual([{ user_version: 6 }])
    expect((await migrated.query('SELECT * FROM exercises')).values).toEqual([{ ...exercise, laterality: 'EITHER' }])
    expect((await migrated.query('SELECT * FROM planExercises')).values).toEqual([{ ...storedPlanExercise, unilateral: 0 }])
    expect((await migrated.query('SELECT * FROM workoutSets')).values).toEqual([
      { ...completedSet, unilateral: 0, rightWeight: null, rightReps: null, leftCompletedAt: null, rightCompletedAt: null }
    ])
  })

  it('keeps the exercises of version 6 without catalog data when it migrates to version 7', async () => {
    const exercise = {
      id: 'bench', name: 'Bankdrücken', description: '', category: 'COMPOUND', equipment: 'BARBELL', videoUrl: null, recommendedRestSeconds: 180, isSystem: 0, isFavorite: 1, forkedFromId: null, createdById: 1, updatedAt: 'now', executionFeedback: null, laterality: 'BILATERAL'
    }
    const old = await openAtVersion('migrationToVersion7', 6)
    await old.run(...insert('exercises', exercise))

    const migrated = await openAtVersion('migrationToVersion7', 7)

    expect((await migrated.query('SELECT * FROM exercises')).values).toEqual([
      { ...exercise, summary: '', searchTerms: '[]', primaryMuscles: '[]', secondaryMuscles: '[]' }
    ])
  })

  it('reads the rows a statement wrote', async () => {
    await runStatement('INSERT INTO kv (key, value, updatedAt) VALUES (?, ?, ?)', ['a', '1', '2026-12-05T10:00:00.000Z'])

    expect(await queryRows('SELECT key, value FROM kv')).toEqual([{ key: 'a', value: '1' }])
  })

  it('runs a statement list as one transaction', async () => {
    const list = [
      { statement: 'INSERT INTO kv (key, value, updatedAt) VALUES (?, ?, ?)', values: ['a', '1', 'now'] },
      { statement: 'INSERT INTO missingTable (key) VALUES (?)', values: ['b'] }
    ]

    await expect(runStatements(list)).rejects.toThrow()
    expect(await queryRows('SELECT * FROM kv')).toEqual([])
  })

  it('empties every table on clearAll', async () => {
    await runStatement('CREATE TABLE IF NOT EXISTS testItems (id TEXT PRIMARY KEY NOT NULL)')
    await runStatement("INSERT INTO testItems (id) VALUES ('a')")
    await setValue('me', { id: 1 })
    await runStatement(`INSERT INTO outbox (id, seq, kind, entityId, payload, state, createdAt)
      VALUES ('e1', 1, 'itemCreate', 'a', '{}', 'pending', 'now')`)

    await clearAll()

    expect(await queryRows('SELECT * FROM testItems')).toEqual([])
    expect(await queryRows('SELECT * FROM kv')).toEqual([])
    expect(await queryRows('SELECT * FROM outbox')).toEqual([])
  })

  it('keeps on clearAll that this device already asked for exact alarms', async () => {
    await setValue('me', { id: 1 })
    await setValue('exactAlarmAsked', true)

    await clearAll()

    expect(await queryRows('SELECT key FROM kv')).toEqual([{ key: 'exactAlarmAsked' }])
  })
})

describe('Key value store', () => {
  it('returns null for a key that was never stored', async () => {
    expect(await getValue('me')).toBe(null)
  })

  it('stores JSON values and overwrites them', async () => {
    await setValue('me', { id: 1, locale: 'de' })
    await setValue('me', { id: 2, locale: 'en' })

    expect(await getValue('me')).toEqual({ id: 2, locale: 'en' })
    expect(await queryRows('SELECT COUNT(*) AS count FROM kv')).toEqual([{ count: 1 }])
  })
})
