import { describe, expect, it } from 'vitest'
import { failStatementsStartingWith } from '../mocks/capacitor/sqlite.js'
import { clearAll, openDatabase, queryRows, runStatement, runStatements } from '../../src/offline/database.js'
import { getValue, setValue } from '../../src/offline/kvStore.js'

const columnsOf = async table => (await queryRows(`PRAGMA table_info(${table})`)).map(column => column.name)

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

  it('applies the migrations up to version 4', async () => {
    const [{ user_version: version }] = await queryRows('PRAGMA user_version')

    expect(version).toBe(4)
    expect(await columnsOf('outbox')).toEqual(['id', 'seq', 'kind', 'entityId', 'payload', 'state', 'errorStatus', 'createdAt', 'errorCode', 'parentId'])
    expect(await columnsOf('kv')).toEqual(['key', 'value', 'updatedAt'])
    expect(await columnsOf('exercises')).toEqual([
      'id', 'name', 'description', 'category', 'equipment', 'videoUrl', 'recommendedRestSeconds',
      'isSystem', 'isFavorite', 'forkedFromId', 'createdById', 'updatedAt', 'executionFeedback'
    ])
    expect(await columnsOf('exerciseMuscleGroups')).toEqual(['exerciseId', 'muscleGroup'])
    expect(await columnsOf('plans')).toEqual(['id', 'name', 'description', 'isSystem', 'isFavorite', 'createdById', 'updatedAt'])
    expect(await columnsOf('planExercises')).toEqual([
      'id', 'planId', 'exerciseId', 'dayType', 'sortOrder', 'sets', 'minReps', 'maxReps', 'targetWeight', 'restSeconds', 'notes', 'updatedAt'
    ])
    expect(await columnsOf('workouts')).toEqual([
      'id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs', 'updatedAt'
    ])
    expect(await columnsOf('workoutSets')).toEqual([
      'id', 'workoutId', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight', 'targetMinReps',
      'targetMaxReps', 'restSeconds', 'completedAt', 'updatedAt'
    ])
    expect(await columnsOf('exerciseNotes')).toEqual(['id', 'exerciseId', 'note', 'createdAt', 'updatedAt'])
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
