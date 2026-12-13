// Failed outbox entries ("Nicht übertragen") for the UI.
//
// failedCount              ref with the number of failed entries; refreshed at start, after every sync run and after every
//                          outbox change (enqueue merging into a failed entry, retryEntries, discardEntries of offline/outbox.js)
// loadFailedEntries()      failed entries in send order with their label: { id, kind, entityId, payload, errorStatus, errorCode,
//                          domain, title, action, icon }
// failureTextKey(entry)    i18n key of the reason: unsent.reasons.<CODE | status | unknown | generic>
// Retry and discard: retryEntries(ids) / discardEntries(ids) of offline/outbox.js, the count follows through onOutboxChange
import { ref, watch } from 'vue'
import { listEntries, onOutboxChange } from '../offline/outbox.js'
import { isSyncing } from '../offline/sync.js'
import { labelEntry } from './entryLabels.js'

export const failedCount = ref(0)

// Codes and statuses with their own reason text; any other status gets the generic one
const reasonCodes = ['EXERCISE_IN_USE']
const reasonStatuses = [403, 404, 422]

const failedEntries = async () => (await listEntries()).filter(entry => entry.state === 'failed')

export async function refreshFailedCount () {
  failedCount.value = (await failedEntries()).length
}

const refreshInBackground = () => {
  refreshFailedCount().catch(error => console.error('Failed count refresh failed', error))
}

// A run marks entries failed, so the count follows its end; immediate covers an offline start
watch(isSyncing, (syncing) => {
  if (!syncing) {
    refreshInBackground()
  }
}, { immediate: true })

// Retry, discard and a patch merged into a failed entry change the count without a run, e.g. offline
onOutboxChange(refreshInBackground)

export async function loadFailedEntries () {
  const entries = await failedEntries()
  return Promise.all(entries.map(async entry => ({ ...entry, ...(await labelEntry(entry)) })))
}

export function failureTextKey ({ errorStatus, errorCode }) {
  if (reasonCodes.includes(errorCode)) {
    return `unsent.reasons.${errorCode}`
  }
  if (reasonStatuses.includes(errorStatus)) {
    return `unsent.reasons.${errorStatus}`
  }
  return errorStatus == null ? 'unsent.reasons.unknown' : 'unsent.reasons.generic'
}
