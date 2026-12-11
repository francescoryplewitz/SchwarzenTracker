import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failStatementsStartingWith } from '../mocks/capacitor/sqlite.js'
import { queryRows } from '../../src/offline/database.js'
import { setValue } from '../../src/offline/kvStore.js'
import {
  discardEntries,
  enqueue,
  entityIdsWithOutbox,
  flushOutbox,
  hasSendableEntries,
  hasUnsentEntries,
  listEntries,
  onOutboxChange,
  registerSender,
  retryEntries
} from '../../src/offline/outbox.js'

// Axios-style errors: a response with a status, or a request without response for a network failure
function httpError (status, code) {
  const error = new Error(`Request failed with status ${status}`)
  error.response = { status, data: code == null ? '' : { code, message: 'Rejected' } }
  return error
}
function networkError () {
  const error = new Error('Network Error')
  error.request = {}
  return error
}

let sent = []
// Status per "kind entityId" that the test server answers with; everything else succeeds
let statuses = {}
// Error code of the answer body per "kind entityId"
let codes = {}
let afterSend = () => {}

async function testSender (entry) {
  const label = `${entry.kind} ${entry.entityId}`
  sent.push({ label, payload: entry.payload })
  const status = statuses[label]
  if (status === 'network') {
    throw networkError()
  }
  if (status != null) {
    throw httpError(status, codes[label])
  }
  await afterSend(entry)
}

['itemCreate', 'itemPatch', 'itemDelete', 'partCreate'].forEach(kind => registerSender(kind, testSender))

const sentLabels = () => sent.map(request => request.label)
const storedEntries = () => queryRows('SELECT kind, entityId, payload, state, errorStatus, errorCode FROM outbox ORDER BY seq')

beforeEach(() => {
  sent = []
  statuses = {}
  codes = {}
  afterSend = () => {}
})

describe('Offline outbox', () => {
  describe('Enqueue', () => {
    it('stores pending entries with increasing seq', async () => {
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: { name: 'Bankdrücken' } })
      await enqueue({ kind: 'itemDelete', entityId: 'b', payload: {} })

      const entries = await listEntries()
      expect(entries.map(({ seq, kind, entityId, payload, state, errorStatus }) => ({ seq, kind, entityId, payload, state, errorStatus }))).toEqual([
        { seq: 1, kind: 'itemCreate', entityId: 'a', payload: { name: 'Bankdrücken' }, state: 'pending', errorStatus: null },
        { seq: 2, kind: 'itemDelete', entityId: 'b', payload: {}, state: 'pending', errorStatus: null }
      ])
      expect(entries[0].id).toMatch(/^[0-9a-f-]{36}$/)
      expect(entries[0].createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    })

    it('merges patches of the same entity field by field, last value wins', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'Kniebeuge', note: 'alt' } })
      await enqueue({ kind: 'itemPatch', entityId: 'b', payload: { name: 'Rudern' } })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { note: null, sets: 3 } })

      expect((await listEntries()).map(({ entityId, payload }) => ({ entityId, payload }))).toEqual([
        { entityId: 'a', payload: { name: 'Kniebeuge', note: null, sets: 3 } },
        { entityId: 'b', payload: { name: 'Rudern' } }
      ])
    })

    it('does not merge a patch across a later write of another kind', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await enqueue({ kind: 'itemDelete', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'B' } })

      expect((await listEntries()).map(({ kind, payload }) => ({ kind, payload }))).toEqual([
        { kind: 'itemPatch', payload: { name: 'A' } },
        { kind: 'itemDelete', payload: {} },
        { kind: 'itemPatch', payload: { name: 'B' } }
      ])
    })

    it('stores the parent of a child entry and null without one', async () => {
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'partCreate', entityId: 'p', parentId: 'a', payload: {} })

      expect((await listEntries()).map(({ entityId, parentId }) => ({ entityId, parentId }))).toEqual([
        { entityId: 'a', parentId: null },
        { entityId: 'p', parentId: 'a' }
      ])
    })

    it('does not merge a patch across a later entry of a child', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { order: [1] } })
      await enqueue({ kind: 'partCreate', entityId: 'p', parentId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { order: [2] } })

      expect((await listEntries()).map(({ kind, payload }) => ({ kind, payload }))).toEqual([
        { kind: 'itemPatch', payload: { order: [1] } },
        { kind: 'partCreate', payload: {} },
        { kind: 'itemPatch', payload: { order: [2] } }
      ])
    })

    it('does not merge entries of other kinds', async () => {
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: { name: 'A' } })
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: { name: 'B' } })

      expect(await listEntries()).toHaveLength(2)
    })

    it('turns a failed patch back into pending when a new patch is merged', async () => {
      statuses = { 'itemPatch a': 422 }
      codes = { 'itemPatch a': 'VALIDATION_FAILED' }
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await flushOutbox()

      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'B' } })

      expect(await storedEntries()).toEqual([
        { kind: 'itemPatch', entityId: 'a', payload: '{"name":"B"}', state: 'pending', errorStatus: null, errorCode: null }
      ])
    })

    it('notifies the change listener after every write', async () => {
      const listener = vi.fn()
      onOutboxChange(listener)

      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })

      expect(listener).toHaveBeenCalledTimes(2)
    })
  })

  describe('Flush', () => {
    it('sends the entries in write order and removes them', async () => {
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: { name: 'A' } })
      await enqueue({ kind: 'itemDelete', entityId: 'b', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A2' } })

      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a', 'itemDelete b', 'itemPatch a'])
      expect(sent[0].payload).toEqual({ name: 'A' })
      expect(await hasUnsentEntries()).toBe(false)
    })

    it.each([
      ['no response', 'network'],
      ['401', 401],
      ['426', 426],
      ['429', 429]
    ])('stops on %s and keeps the entries pending', async (label, status) => {
      statuses = { 'itemCreate a': status }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemCreate', entityId: 'b', payload: {} })

      await expect(flushOutbox()).rejects.toThrow()

      expect(sentLabels()).toEqual(['itemCreate a'])
      expect((await storedEntries()).map(entry => entry.state)).toEqual(['pending', 'pending'])
    })

    it.each([503, 408])('holds back an entity after %s for this run and goes on with others', async (status) => {
      statuses = { 'itemCreate a': status }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await enqueue({ kind: 'itemCreate', entityId: 'b', payload: {} })

      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a', 'itemCreate b'])
      expect((await storedEntries()).map(({ kind, state }) => `${kind} ${state}`)).toEqual(['itemCreate pending', 'itemPatch pending'])

      statuses = {}
      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a', 'itemCreate b', 'itemCreate a', 'itemPatch a'])
      expect(await hasUnsentEntries()).toBe(false)
    })

    it('holds back the children of an entity after 503 for this run and sends them with the next one', async () => {
      statuses = { 'itemCreate a': 503 }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'partCreate', entityId: 'p', parentId: 'a', payload: {} })
      await enqueue({ kind: 'partCreate', entityId: 'q', parentId: 'b', payload: {} })

      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a', 'partCreate q'])

      statuses = {}
      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a', 'partCreate q', 'itemCreate a', 'partCreate p'])
    })

    it('holds back the parent and its other children after 503 of a child for this run', async () => {
      statuses = { 'partCreate p': 503 }
      await enqueue({ kind: 'partCreate', entityId: 'p', parentId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { order: ['p'] } })
      await enqueue({ kind: 'partCreate', entityId: 'q', parentId: 'a', payload: {} })
      await enqueue({ kind: 'itemCreate', entityId: 'b', payload: {} })

      await flushOutbox()

      expect(sentLabels()).toEqual(['partCreate p', 'itemCreate b'])

      statuses = {}
      await flushOutbox()

      expect(sentLabels()).toEqual(['partCreate p', 'itemCreate b', 'partCreate p', 'itemPatch a', 'partCreate q'])
    })

    it('lets the children of an entity with a failed entry wait until it is retried', async () => {
      statuses = { 'itemCreate a': 422 }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'partCreate', entityId: 'p', parentId: 'a', payload: {} })

      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a'])
      expect(await hasSendableEntries()).toBe(false)

      statuses = {}
      await retryEntries([(await listEntries())[0].id])
      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a', 'itemCreate a', 'partCreate p'])
      expect(await hasUnsentEntries()).toBe(false)
    })

    it('marks a rejected entry as failed with status and code and lets later entries of the entity wait', async () => {
      statuses = { 'itemCreate a': 409 }
      codes = { 'itemCreate a': 'EXERCISE_IN_USE' }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await enqueue({ kind: 'itemCreate', entityId: 'b', payload: {} })

      await flushOutbox()
      await flushOutbox()

      expect(sentLabels()).toEqual(['itemCreate a', 'itemCreate b'])
      expect((await storedEntries()).map(({ kind, state, errorStatus, errorCode }) => ({ kind, state, errorStatus, errorCode }))).toEqual([
        { kind: 'itemCreate', state: 'failed', errorStatus: 409, errorCode: 'EXERCISE_IN_USE' },
        { kind: 'itemPatch', state: 'pending', errorStatus: null, errorCode: null }
      ])
    })

    it('stores no error code when the answer has no error body', async () => {
      statuses = { 'itemCreate a': 400 }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })

      await flushOutbox()

      expect(await storedEntries()).toEqual([
        { kind: 'itemCreate', entityId: 'a', payload: '{}', state: 'failed', errorStatus: 400, errorCode: null }
      ])
    })

    it.each([
      ['a code error', () => { throw new TypeError('sender is broken') }],
      ['a storage error after sending', () => setValue('lastResponse', {})]
    ])('marks the entry failed without status on %s', async (label, storeResponse) => {
      failStatementsStartingWith('INSERT OR REPLACE INTO kv')
      afterSend = storeResponse
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })

      await flushOutbox()

      expect(await storedEntries()).toEqual([
        { kind: 'itemCreate', entityId: 'a', payload: '{}', state: 'failed', errorStatus: null, errorCode: null }
      ])
    })

    it('keeps a patch that was merged while it was sent and sends the merged fields next', async () => {
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      afterSend = async () => {
        afterSend = () => {}
        await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { sets: 4 } })
      }

      await flushOutbox()

      expect(sent.map(request => request.payload)).toEqual([{ name: 'A' }, { name: 'A', sets: 4 }])
      expect(await hasUnsentEntries()).toBe(false)
    })
  })

  describe('Failed entries', () => {
    async function failEntryOfA () {
      statuses = { 'itemCreate a': 422 }
      codes = { 'itemCreate a': 'VALIDATION_FAILED' }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemCreate', entityId: 'b', payload: {} })
      await flushOutbox()
      statuses = {}
      sent = []
      return (await listEntries())[0]
    }

    it('sends a retried entry with the next flush and notifies the change listener', async () => {
      const failed = await failEntryOfA()
      const listener = vi.fn()
      onOutboxChange(listener)

      await retryEntries([failed.id])
      expect(await storedEntries()).toEqual([
        { kind: 'itemCreate', entityId: 'a', payload: '{}', state: 'pending', errorStatus: null, errorCode: null }
      ])
      await flushOutbox()

      expect(listener).toHaveBeenCalledOnce()
      expect(sentLabels()).toEqual(['itemCreate a'])
      expect(await hasUnsentEntries()).toBe(false)
    })

    it('removes discarded entries and notifies the change listener', async () => {
      const failed = await failEntryOfA()
      const listener = vi.fn()
      onOutboxChange(listener)

      await discardEntries([failed.id])

      expect(listener).toHaveBeenCalledOnce()
      expect(await hasUnsentEntries()).toBe(false)
    })
  })

  describe('Queries', () => {
    it('lists the entities with entries of the given kinds', async () => {
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await enqueue({ kind: 'itemPatch', entityId: 'b', payload: { name: 'B' } })
      await enqueue({ kind: 'itemDelete', entityId: 'c', payload: {} })

      expect((await entityIdsWithOutbox(['itemCreate', 'itemPatch'])).sort()).toEqual(['a', 'b'])
      expect(await entityIdsWithOutbox(['otherPatch'])).toEqual([])
    })

    it('reports sendable entries only for entities without a failed entry', async () => {
      statuses = { 'itemCreate a': 422 }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await enqueue({ kind: 'itemPatch', entityId: 'a', payload: { name: 'A' } })
      await flushOutbox()

      expect(await hasSendableEntries()).toBe(false)

      await enqueue({ kind: 'itemCreate', entityId: 'b', payload: {} })
      expect(await hasSendableEntries()).toBe(true)
    })

    it('reports unsent entries while any entry waits or failed', async () => {
      expect(await hasUnsentEntries()).toBe(false)

      statuses = { 'itemCreate a': 400 }
      await enqueue({ kind: 'itemCreate', entityId: 'a', payload: {} })
      await flushOutbox()

      expect(await hasUnsentEntries()).toBe(true)
    })
  })
})
