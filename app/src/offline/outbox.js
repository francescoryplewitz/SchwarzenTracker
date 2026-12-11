// Generic queue of offline writes; every write of the app goes through it, the sync sends it.
//
// enqueue({ kind, entityId, parentId, payload })
//                                          stores a pending entry; parentId (optional) is the parent record of a child write
//                                          (e.g. the plan of a plan exercise). A kind ending in 'Patch' (e.g. 'exercisePatch') is
//                                          merged field by field into the newest pending or failed entry of the entity or of its
//                                          children when that entry has the same kind (last wins); a merged failed entry becomes
//                                          pending again
// registerSender(kind, async entry => {})  entry = { id, seq, kind, entityId, parentId, payload (object), state, errorStatus, errorCode,
//                                          createdAt };
//                                          the sender sends the request and stores the server response itself.
//                                          Resolved → entry deleted; rejected → judged by error.request and error.response?.status
// flushOutbox()                            sends pending entries in seq order (called by the sync only):
//                                          request without response (network, timeout), 401, 426 or 429 → stops and rethrows,
//                                          the entry stays pending;
//                                          5xx or 408 → entry stays pending, later entries of the entity and of its children
//                                          wait for the next sync; a held child holds its parent (and so all its siblings) too;
//                                          other 4xx or an error without request (code, SQLite) → entry failed with errorStatus
//                                          and errorCode (code of the error body; both null without status), later entries
//                                          of the entity and all entries of its children wait; retry and merge reset both
// hasSendableEntries()                     true while a pending entry can be sent, i.e. neither its entity nor its parent has a
//                                          failed entry
// onOutboxChange(listener)                 adds a listener called after enqueue, retryEntries and discardEntries (not awaited);
//                                          the sync sends right away, the failed count follows
import { placeholders, queryRows, runStatement, runStatements } from './database.js'

const senders = new Map()
// Not caused by the entry itself, so it is sent again with the next sync: these stop the run, the others hold the entity
// 429 stops the run: the server limits per client, so every further request of this run would be rejected too
const stopStatuses = [401, 426, 429]
const holdStatuses = [408]
// Newest open entry of the entity or of its children, only when it has the same kind, so a patch never moves before a later
// write of another kind or of a child (e.g. an order before a later create of a plan exercise)
const mergeTarget = "SELECT id FROM outbox WHERE kind = ? AND id = (SELECT id FROM outbox WHERE (entityId = ? OR parentId = ?) AND state IN ('pending', 'failed') ORDER BY seq DESC LIMIT 1)"
const nextSeq = '(SELECT COALESCE(MAX(seq), 0) + 1 FROM outbox)'
const changeListeners = new Set()

const toEntry = row => ({ ...row, payload: JSON.parse(row.payload) })

export function registerSender (kind, sender) {
  senders.set(kind, sender)
}

export function onOutboxChange (listener) {
  changeListeners.add(listener)
}

const notifyChange = () => changeListeners.forEach(listener => listener())

// Merge and insert run in one transaction, so a patch deleted after its sending in between never takes the change with it.
// json_set writes every field as JSON value, null included.
function mergePatchStatements ({ kind, entityId, parentId, payload }) {
  const fields = Object.entries(payload)
  return [
    {
      statement: `UPDATE outbox SET payload = json_set(payload${fields.map(() => ', ?, json(?)').join('')}), state = 'pending', errorStatus = NULL, errorCode = NULL WHERE id IN (${mergeTarget})`,
      values: [...fields.flatMap(([key, value]) => [`$.${key}`, JSON.stringify(value)]), kind, entityId, entityId]
    },
    {
      statement: `INSERT INTO outbox (id, seq, kind, entityId, parentId, payload, state, errorStatus, createdAt)
        SELECT ?, ${nextSeq}, ?, ?, ?, ?, 'pending', NULL, ? WHERE NOT EXISTS (${mergeTarget})`,
      values: [crypto.randomUUID(), kind, entityId, parentId ?? null, JSON.stringify(payload), new Date().toISOString(), kind, entityId, entityId]
    }
  ]
}

function insertEntry ({ kind, entityId, parentId, payload }) {
  return runStatement(`INSERT INTO outbox (id, seq, kind, entityId, parentId, payload, state, errorStatus, createdAt)
    VALUES (?, ${nextSeq}, ?, ?, ?, ?, 'pending', NULL, ?)`,
  [crypto.randomUUID(), kind, entityId, parentId ?? null, JSON.stringify(payload), new Date().toISOString()])
}

export async function enqueue (write) {
  if (write.kind.endsWith('Patch')) {
    await runStatements(mergePatchStatements(write))
  } else {
    await insertEntry(write)
  }
  notifyChange()
}

// Next pending entry whose entity and parent have no failed entry and are not held back in this run, so both block only their
// own entity and its children (a child never goes out before its parent was created). NULL NOT IN (...) is never true, so an
// entry without parent passes by parentId IS NULL
async function nextSendableRow (heldEntityIds) {
  const held = [...heldEntityIds]
  const [row] = await queryRows(`SELECT * FROM outbox WHERE state = 'pending'
    AND entityId NOT IN (SELECT entityId FROM outbox WHERE state = 'failed')
    AND entityId NOT IN (${placeholders(held)})
    AND (parentId IS NULL OR (parentId NOT IN (SELECT entityId FROM outbox WHERE state = 'failed')
      AND parentId NOT IN (${placeholders(held)}))) ORDER BY seq LIMIT 1`, [...held, ...held])
  return row
}

export async function hasSendableEntries () {
  return (await nextSendableRow(new Set())) != null
}

async function handleSendError (error, row, heldEntityIds) {
  const status = error.response?.status
  if ((error.request != null && status == null) || stopStatuses.includes(status)) {
    throw error
  }
  // A held child holds its parent too, so no later write of the parent (e.g. an order) overtakes the child
  if (status >= 500 || holdStatuses.includes(status)) {
    heldEntityIds.add(row.entityId)
    if (row.parentId != null) {
      heldEntityIds.add(row.parentId)
    }
    return
  }
  await runStatement("UPDATE outbox SET state = 'failed', errorStatus = ?, errorCode = ? WHERE id = ?", [status ?? null, error.response?.data?.code ?? null, row.id])
}

async function sendRow (row, heldEntityIds) {
  try {
    await senders.get(row.kind)(toEntry(row))
  } catch (error) {
    await handleSendError(error, row, heldEntityIds)
    return
  }
  // A patch merged while it was sent keeps its entry and goes out again with the merged fields
  await runStatement('DELETE FROM outbox WHERE id = ? AND payload = ?', [row.id, row.payload])
}

export async function flushOutbox () {
  const heldEntityIds = new Set()
  for (let row = await nextSendableRow(heldEntityIds); row != null; row = await nextSendableRow(heldEntityIds)) {
    await sendRow(row, heldEntityIds)
  }
}

// Pulls skip these entities, so the device values win until the entries are sent or discarded
export async function entityIdsWithOutbox (kinds) {
  const rows = await queryRows(`SELECT DISTINCT entityId FROM outbox WHERE kind IN (${placeholders(kinds)})`, kinds)
  return rows.map(row => row.entityId)
}

export async function listEntries () {
  return (await queryRows('SELECT * FROM outbox ORDER BY seq')).map(toEntry)
}

export async function retryEntries (ids) {
  await runStatement(`UPDATE outbox SET state = 'pending', errorStatus = NULL, errorCode = NULL WHERE id IN (${placeholders(ids)})`, ids)
  notifyChange()
}

export async function discardEntries (ids) {
  await runStatement(`DELETE FROM outbox WHERE id IN (${placeholders(ids)})`, ids)
  notifyChange()
}

// True while any entry waits or failed, e.g. before a logout deletes them
export async function hasUnsentEntries () {
  const [row] = await queryRows('SELECT 1 FROM outbox LIMIT 1')
  return row != null
}
