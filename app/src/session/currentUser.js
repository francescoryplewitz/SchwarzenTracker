// The current user: "me" from the kv store and the profile language.
// The sync loads me through the loader below and stores it in kv 'me'; this module only reads it.
import { ref, watch } from 'vue'
import { api } from '../api/client.js'
import { i18n, setLocale } from '../i18n/index.js'
import { getValue, setValue } from '../offline/kvStore.js'
import { lastSyncedAt, registerMeLoader, startSync } from '../offline/sync.js'

export const currentUser = ref(null)

registerMeLoader(async () => (await api.get('/user/current')).data)

function applyLocale (locale) {
  if (locale !== i18n.global.locale.value) {
    setLocale(locale)
  }
}

export async function refreshCurrentUser () {
  currentUser.value = await getValue('me')
  if (currentUser.value != null) {
    applyLocale(currentUser.value.locale)
  }
}

watch(lastSyncedAt, refreshCurrentUser)

// App start with a session and after every sign-in: show the stored user at once (offline too), then sync
export async function startSession () {
  await refreshCurrentUser()
  await startSync()
}

// First and last name are optional in the user data
export const fullName = user => [user.firstName, user.lastName].filter(Boolean).join(' ')

// Every change of the user answers with the user; stored at once, so an offline start shows it
export async function storeCurrentUser (user) {
  await setValue('me', user)
  currentUser.value = user
}

export async function changeLocale (locale) {
  await storeCurrentUser((await api.patch('/user/locale', { locale })).data)
  setLocale(currentUser.value.locale)
}
