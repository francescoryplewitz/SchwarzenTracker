// Each domain registers how the "Nicht übertragen" list shows its outbox entries.
//
// registerEntryLabel(kind, async entry => ({ domain, title, action, icon }))
//                       domain = domain of the record (e.g. 'exercises'), title = name of the record,
//                       action = i18n key of the write (e.g. 'unsent.actions.exerciseDelete'), translated by the UI,
//                       icon = kit icon of the write (from icons of the UI kit)
// labelEntry(entry)     resolves to the label of the entry
const labelers = new Map()

export function registerEntryLabel (kind, labeler) {
  labelers.set(kind, labeler)
}

export async function labelEntry (entry) {
  return labelers.get(entry.kind)(entry)
}
