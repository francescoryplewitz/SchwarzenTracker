import { createApp } from 'vue'
import { Dark, Quasar } from 'quasar'
import iconSet from 'quasar/icon-set/mdi-v7'
import '@quasar/extras/mdi-v7/mdi-v7.css'
import 'quasar/dist/quasar.css'
import '@schwarzentracker/ui-kit/style.scss'
import { createUiKit } from '@schwarzentracker/ui-kit'
import AppRoot from './appRoot.vue'
import { router } from './router.js'
import { i18n, kitLocale } from './i18n/index.js'
import { startSession } from './session/currentUser.js'
import { loadSession, session } from './session/session.js'
import { restoreRest } from './workouts/restTimer.js'
import { restoreActivityWorkout } from './workouts/workoutActivity.js'
import { getActiveWorkout } from './workouts/workoutStore.js'
// Domain modules register their outbox senders and pulls before the first sync
import './exercises/exerciseStore.js'
import './plans/planStore.js'
import './workouts/workoutStore.js'
import './session/profilePhoto.js'

function mountApp () {
  createApp(AppRoot)
    .use(Quasar, { plugins: { Dark }, iconSet, config: { dark: true } })
    .use(createUiKit({ locale: kitLocale }))
    .use(i18n)
    .use(router)
    .mount('#app')
  // Shows the stored user, then wires the sync triggers and runs the first sync; without a session nothing syncs
  if (session.value != null) {
    startSession().catch(error => console.error('Session start failed', error))
  }
}

// A rest that ran before the app was closed continues
restoreRest().catch(error => console.error('Rest restore failed', error))
// A workout that ran before the app was closed keeps (or refreshes) its Live Activity; without one a leftover ends
getActiveWorkout().then(restoreActivityWorkout).catch(error => console.error('Activity restore failed', error))
// The router decides with the session which page comes first; an unreadable session means signing in again.
// No top-level await: a lazy plugin chunk that shares code with this entry chunk would wait for it forever
loadSession().catch(error => console.error('Session load failed', error)).then(mountApp)
