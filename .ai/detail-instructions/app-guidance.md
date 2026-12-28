# App Guidance (iOS, Android, Web for development)

Scope: the mobile app in `app/` – one Vue/Quasar code base in a Capacitor web view for iOS and Android. The web build exists only for development, tests and CI; it has no real SQLite.

Read together with `vue-guidance.md`, `frontend-tests-guidance.md`, `crud-operations.md` (domain convention) and the kit entry point `ui-kit/ai-instructions/index.md`.

The interfaces of the API client, the session and the offline core below are defined in the Contract of `.ai/features/etappe-2-app-geruest.md`. Keep the names identical to the plan.

## 1. Structure

```
app/
├── index.html            # viewport-fit=cover for the safe areas
├── vite.config.js        # __APP_API_URL__ (APP_API_URL), __APP_VERSION__, dev server port 10000
├── vitest.config.js      # Capacitor plugin fakes as aliases, coverage thresholds 80 % (src/offline/** 90 %)
├── capacitor.config.js   # com.schwarzentracker.app, webDir dist, server.url only with CAP_SERVER_URL
├── ios/  android/        # native projects, checked in (iOS with SPM)
├── src/
│   ├── main.js           # boot
│   ├── appRoot.vue       # app frame
│   ├── router.js         # hash router
│   ├── api/              # client.js, errorText.js
│   ├── assets/           # start image and provider logos; sources of image and app icon in app/design/start
│   ├── session/          # session.js (section 5), providerLogin.js, providerIds.js, currentUser.js
│   ├── offline/          # database, migrations, kvStore, outbox, sync, connectivity
│   ├── outbox/           # entryLabels, unsentEntries (UI side of failed entries)
│   ├── exercises/        # exerciseStore.js (domain module with child records: notes; feedback state, section 6)
│   ├── plans/            # planStore.js (domain module with child records), planMetrics.js (duration, sets per muscle group)
│   ├── workouts/         # workoutStore.js (domain module with child records: sets, workout exercises), workoutMetrics.js (device logic),
│   │                     # workoutOptions.js (limits, statuses), restTimer.js (rest timer, section 9),
│   │                     # workoutActivity.js (iOS Live Activity, section 9)
│   ├── statistics/       # statisticsPeriod.js, statisticsMetrics.js (device logic of the statistics page, no own table)
│   ├── components/       # app components per domain (components/exercises/ with the shared exercisePickerSheet.vue, components/plans/,
│   │                     # components/workouts/ with the running workout: workoutActive.vue, its two views and workoutStructure.js, section 6;
│   │                     # components/statistics/), unsentNotice.vue
│   ├── i18n/             # de.js, en.js, index.js, domain split files (workoutDe.js, statisticsDe.js, sessionDe.js and their En files, section 7)
│   └── pages/
└── tests/                # specs, setup, mocks/capacitor, fixtures
```

- The app has no path aliases; import with relative paths.
- The kit is linked as `@schwarzentracker/ui-kit` (`file:../ui-kit`); `vue`, `quasar` and `vue-router` are deduped in the Vite config.
- Configuration and dev variables: `docs/ENV.md`.

## 2. Boot

`src/main.js` follows `ui-kit/ai-instructions/init.md`: Quasar with `Dark` (dark by default) and the `mdi-v7` icon set, Quasar CSS before the kit styles, `createUiKit({ locale: kitLocale })`, i18n, router. There are no boot files. Modules that register outbox senders and pulls are imported from `main.js`, never only from a lazily loaded page: the first sync runs before any page opens. The import order is the pull order (exercises, plans, workouts): a referencing domain is pulled after the referenced one. `main.js` also calls `restoreRest()` and `getActiveWorkout().then(restoreActivityWorkout)` (section 9), so a running rest continues after an app restart and the Live Activity of a running workout is refreshed (or a leftover one ended). It mounts the app only after `loadSession()` (section 5), because the router guard needs the session, and calls `startSession()` only with one.

## 3. Frame

- `appRoot.vue` owns the frame with `UiAppFrame`: connectivity and sync state (`UiStatusBadge` "Offline" / "Wird aktualisiert …") in the `status` slot, `UiNavPill` (Workouts, Pläne, Übungen, Statistik) in the `bottom` slot, `components/session/accountMenu.vue` in the `menu` slot (`v-model:menu-open`), opened by the edge swipe on main pages; there is no menu button. The account menu replaces a profile page: picture, name, workout counts, language, sign-out and account deletion; further entries go into `menuItems`. The Android back gesture closes the open menu through a router guard and the `backButton` event.
- The frame is always rendered (it owns the top and bottom safe areas). Before the first navigation the `start`, `center` and `bottom` slots stay empty: no menu, no status, no pill.
- Every page is wrapped in `UiAppPage` (`title` required, optional `subtitle`, `start` slot for the back button on sub pages, `actions` slot). Title, `actions` and (on pages without a bottom bar) `start` share one title row; with the nav pill or a `UiActionBar`, `start` sits at its left end. The edge swipe presses `start`, so every back button belongs in `start`; an empty `start` blocks the swipe. Badges of the page (e.g. day and status of the running workout) go into the `badges` slot under the title, elements floating above the bottom edge (e.g. the timer bar of the running workout, `UiTimerBar` inside `workoutTimerBar.vue`) into the `floating` slot. Pages never build their own header or fixed bottom elements and never set safe-area padding themselves.
- Detail pages (plan, exercise, running and finished workout) never show the main navigation (Owner 2026-12-22): their route sets `meta: { hideNav: true }`, `appRoot.vue` then hides the nav pill, and the page puts its own `UiActionBar` into the `floating` slot. The bar holds the back button (from `start`), the main action of the page in the default slot and adding in the `action` slot, e.g. back, "Workout starten" and plus on the plan page; a page without actions uses `<ui-action-bar />` with back only. The running workout has its own bar (`workoutTimerBar.vue`). Pages that need the full height (e.g. the unsent entries page) set `hideNav` too.
- Toasts: `appRoot.vue` places one `UiToast` in the default slot of `UiAppFrame`; pages and components call `useUiToast().show({ message, actionLabel, onAction, ... })` (e.g. "Rückgängig" after reordering the exercises of a plan) and never render their own toast.
- Fixed elements outside the frame respect `env(safe-area-inset-*)`.
- Exception: `startPage.vue` fills the screen behind the frame without `UiAppPage` and handles its own safe areas.
- Missing building blocks go into the kit first (kit candidate rule in `AGENTS.md`).

## 4. API client

- `src/api/client.js` is the only HTTP access: axios with the base URL `__APP_API_URL__` and the header `X-App-Contract` with the contract version on every request. `session.js` adds the session key as `Authorization: Bearer`. Header name and version exist once here and once in `srv/constants/app-contract.js`.
- Only the offline core (senders, pulls, `syncNow`) and the session use the client. Pages and components never call it for domain data.
- Status handling:
  - `401` → the session has expired: the key is removed and the start page opens with a notice; the stored data stays (section 5).
  - `426 APP_CONTRACT_UNSUPPORTED` → update notice "Bitte aktualisiere die App"; the sync stops with `syncBlocked = 'update'`.
- Error texts: `errorText(error)` in `src/api/errorText.js` maps the error `code` to `errors.<CODE>` in `src/i18n`. Never show the server `message`.

## 5. Session

- The app is usable only with an account (Owner 2026-12-23). `src/session/session.js` is the only place that decides whether someone is signed in; the router guard sends everyone else to `/start`. The session `{ provider, key }` lives in the Keychain / Keystore (`@aparajita/capacitor-secure-storage`), never in SQLite, and is loaded before the first page.
- `src/session/providerLogin.js` runs the native sign-in. Apple gets the SHA-256 of a random nonce, the backend the nonce itself. Cancelling the system dialog is not an error.
- Another user signs in on the device: the stored data is deleted before the new key is stored; unsent entries only after a confirmation. An expired session keeps the data, so the same user continues where they were.
- A stored key without a stored user belongs to an earlier installation (iOS keeps the Keychain) and is removed at app start.
- Profile picture (`src/session/profilePhoto.js`): the device crops and shrinks the chosen image to a 512px JPEG and sends it with `PUT /api/user/photo`; only online, without outbox. The picture is stored under the `kv` key `'profilePhoto'`. `photoUpdatedAt` of me tells the pull whether to load it again.
- `clearAll()` keeps only the `kv` keys that belong to the device (`deviceKeys` in `database.js`).
- Sign-out and account deletion stop the sync, end the rest and the Live Activity, clear the database and remove the key. Sign-out also works offline; deleting the account needs a connection. The backend answers 403 when the account has an Apple login; the app then asks for a new Apple sign-in, and the backend revokes the access with it. That sign-in may be at most 5 minutes old. When the answer to the deletion is lost, the app says that it is not confirmed; a `401` after it does not count as an expired session. The mock user cannot be deleted.
- Specs that open a page of the app import `tests/setup/signedIn.js`; without a session the router shows only the start page.
- Dev builds show "Als Testnutzer starten" on the start page: a session without key, so the development backend uses its mock user (`devUserId`). The production bundle does not contain it.
- `GET /api/user/current` is "me". `src/session/currentUser.js` registers it with `registerMeLoader(fn)`; the loader only returns me, the sync stores it under the `kv` key `'me'` (`getValue`/`setValue` in `src/offline/kvStore.js`). The session reads me from there and sets the locale. Before the first sync there is no me: pages work from the local store, the profile shows name and e-mail once me is stored. `appRoot.vue` shows the update notice for `syncBlocked === 'update'`.

## 6. Offline core

The whole app works offline. The device holds a full copy of the user's data per domain.

### Reads

- All reads come from SQLite (`queryRows(sql, params)` in `src/offline/database.js`). Pages load from the local store on mount, never with a GET request, and show the stored state offline.
- Each domain registers one pull with `registerPull(domain, fn)`. The pull calls the domain's snapshot endpoint (`GET /api/<domain>/snapshot`, `crud-operations.md`) and replaces the domain table, except rows with open outbox entries (the domain queries the `outbox` table for its kinds, e.g. `heldExerciseIds()`).

### Writes

- Writes have exactly one path: change the local row (and the referenced view object) first, then `enqueue({ kind, entityId, parentId, payload })` in `src/offline/outbox.js`. `parentId` is set only for writes of child records (the parent record, e.g. the plan of a plan exercise) and stored as `outbox.parentId` (`null` otherwise). Never send a write request from a page or component.
- Creates use a device-generated UUID v4 (`crypto.randomUUID()`) as `id`; a resent create is idempotent on the server.
- Kinds ending in `Patch` (e.g. `exercisePatch`) are merged field by field (`json_set`) into the newest pending or failed entry of the `entityId` or of its children (`entityId = ? OR parentId = ?`), but only when that entry has the same `kind`; otherwise a new entry is added, so a patch never moves before a later write of another kind or of a child (e.g. an order patch before a later child create). Other kinds are never merged.
- Each `kind` has one sender: `registerSender(kind, fn)`. The sender sends the request and applies the server response to the local row.
- `useFieldPatch` gets a `patch` that writes locally and enqueues; it never calls the API.
- Local multi-row changes run in one transaction with `runStatements(list)`. Build `IN (...)` lists with `placeholders(list)` from `src/offline/database.js`.

### Flush rules (`flushOutbox()`)

- Entries are sent in `seq` order, except entries that wait for their entity or parent (below); a waiting entry is overtaken by later entries of other entities.
- Request without response (network failure, timeout: axios error with `request` and no `response`), `401`, `426`, `429` → stop the whole flush; the entry stays `pending`. `429` stops because the server limits per client, so every further request of the run would be rejected as well.
- `5xx`, `408` → hold back this entity and the entries whose `parentId` is this entity for the current run; a held child entry also holds back its parent (and with it all other children of the parent), so no later parent write (e.g. an order patch) overtakes the child; other entities are still sent.
- Other `4xx` → mark the entry `failed` ("Nicht übertragen") with `errorStatus` and `errorCode` (`code` of the error body) with the actions "Erneut senden" (`retryEntries(ids)`, which notifies the sync) and "Verwerfen" (`discardEntries(ids)`).
- Any error without a request (code error, SQLite error of the sender while storing the response) → mark the entry `failed` with `errorStatus` and `errorCode` `null`.
- A `failed` entry holds back the later entries of its entity and all entries whose `parentId` is its entity until it is retried or discarded. `enqueue`, `retryEntries` and `discardEntries` notify the sync. In SQL the parent check is `parentId IS NULL OR parentId NOT IN (...)`, because `NULL NOT IN (...)` is never true.
- Success → delete the entry only if its payload did not change while it was sent.
- `listEntries()` feeds the UI (failed list).

### Conflicts: the device wins

- Outbox entries overwrite the server.
- A pull never overwrites rows with open outbox entries.

### Sync (`src/offline/sync.js`)

- `syncNow()`: load me (when a different user was stored `clearAll()`), flush the outbox, run the registered pulls, set `lastSyncedAt`. State refs: `isSyncing`, `lastSyncedAt`, `syncBlocked` (`'update' | null`).
- `startSync()` is called at app start with a session and after every sign-in: it allows runs and syncs. The first call starts connectivity and wires the triggers (`onOutboxChange` for writes).
- `onOutboxChange(listener)` holds several listeners (called after `enqueue`, `retryEntries` and `discardEntries`, not awaited): the sync sends, `unsentEntries.js` refreshes `failedCount`.
- `await stopSync()`: no new run starts (triggers, retry, queued following run), the retry timer is cleared, and it resolves after the running run ended (its error is ignored). The next `syncNow()` or `startSync()` allows runs again. Sign-out and account deletion call it before `clearAll()`.
- Triggers: app start, reconnect (`onReconnect`), resume (`onResume`), after every `enqueue` when `isOnline`. A run retries once after 30 seconds while online and not blocked when it failed for another reason than `401`/`426`, or when it leaves sendable entries (`hasSendableEntries()`: pending entries whose entity and parent have no `failed` entry). Entries waiting behind a `failed` entry never cause a retry.
- Connectivity (`src/offline/connectivity.js`): `isOnline`, `onReconnect(fn)`, `onResume(fn)` over `@capacitor/network` and `@capacitor/app`.

### Database and migrations

- `openDatabase()`, `queryRows`, `runStatement(sql, params)`, `runStatements(list)`, `clearAll()` in `src/offline/database.js`.
- Migrations in `src/offline/migrations.js` are an append-only list `{ toVersion, statements }`. Never edit or reorder a released migration; add a new version. v1 creates `outbox` and `kv`; v2 creates `exercises` and `exerciseMuscleGroups` and adds `outbox.errorCode`; v3 creates `plans` and `planExercises` and adds `outbox.parentId`; v4 creates `workouts`, `workoutSets` and `exerciseNotes` and adds `exercises.executionFeedback`; v5 creates `workoutExercises` and adds `planExercises.warmupRestSeconds`; v6 adds `exercises.laterality`, `planExercises.unilateral` and the side fields of `workoutSets`; v7 adds the catalog fields of `exercises`.
- Domain tables arrive with their domain stage (Etappe 3 onwards); model fields as columns, not as JSON blobs. Lists of a record get their own table (e.g. `exerciseMuscleGroups`).

### Domain module

One module per domain owns its tables, writes, senders, pull and entry labels. Reference: `src/exercises/exerciseStore.js`.

- Reads: `listExercises()`, `getExercise(id)` (null when not stored), `failedExerciseIds()` (entities with a `failed` entry, for the list badge). Pages filter, search and sort the loaded list; sorting uses `Intl.Collator` of the app language.
- Writes: change the local rows (one `runStatements` transaction), mutate the record the page holds, then `enqueue`. Creates generate the UUID and send the full body; patches send only the committed fields; the delete payload carries only what the label needs (`{ name }`, the row is gone).
- Kinds: `<domain>Create`, `<domain>Patch`, `<domain>Delete`, and `<domain><X>Patch` for a separate state with its own endpoint (e.g. `exerciseFavoritePatch` → `PUT /favorite`). The `Patch` suffix makes repeated writes merge.
- Senders: one per kind. Create, patch and the state patch (e.g. favorite) store the server record in the row only while the sent entry, with unchanged payload, is the only outbox entry of the entity; a later write (or one merged during the send) keeps its device values until it is sent itself. A row deleted on the device meanwhile stays deleted. The delete sender treats `404` as done (the record is gone, e.g. the answer of an earlier send was lost).
- Pull: load the snapshot, the ids with open outbox entries of all kinds of the domain (`SELECT DISTINCT entityId FROM outbox WHERE kind IN (...)`), then in one transaction delete all rows except those ids and insert the snapshot records except those ids (device wins, a locally deleted record is not inserted again).
- Labels: `registerEntryLabel(kind, async entry => ({ domain, title, action, icon }))` in `src/outbox/entryLabels.js` for every kind; `title` is the record name (from the row, after a delete from the newest outbox entry of the entity that carries the name), `action` an i18n key (`unsent.actions.<kind>`), `icon` the kit icon of the write. The generic page knows no domain kinds.
- Import the module from `main.js` (section 2).

### Domains with child records

A domain whose records own child records with their own id and endpoints (plan → plan exercises) treats the parent as the unit of sync. Reference: `src/plans/planStore.js`.

- Kinds: the parent kinds have the parent as entity (`planCreate`, `planPatch`, `planDelete`, `planFavoritePatch`, `planOrderPatch`); the child kinds have the child as entity and the parent as `parentId` (`planExerciseCreate`, `planExercisePatch`, `planExerciseDelete`). The sender takes `entry.parentId` for the path (`/plans/:planId/exercises/...`) and sends the payload as body.
- Flush: a child entry waits while its parent is held in the run or has a `failed` entry (e.g. the parent create got `5xx` or `4xx`), so it never reaches the server before its parent exists. A held child (`5xx`, `408`) holds its parent for the rest of the run, so a later parent write (order, patch) never goes out before the child create. A parent patch is never merged across a later child entry (merge rule above).
- Held parent (pull): a parent is held while it or one of its children has an open outbox entry (pending or failed). The pull keeps the parent row and all its local child rows unchanged and skips the snapshot data of that parent; all other parents and their children are replaced in one transaction.
- Senders store a server answer (parent record, child record, favorite, order) only while the sent entry, with unchanged payload, is the only open entry of the whole parent (its own entries and those of all its children). The entity-only rule of the domain module is not enough here: a pending child write would otherwise be overwritten by an earlier parent answer.
- Deleting the parent on the device deletes its child rows and drops the open entries of its children (`parentId`) in the same transaction (the server deletes the children with the parent), then enqueues the parent delete.
- The order of the children is its own state of the parent: `<domain>OrderPatch` (`planOrderPatch { ids }`, entity = parent, last state wins by the `Patch` merge) → `PUT /api/<domain>/:id/<child>-order`. Locally `sortOrder` follows the list position from 0, like the server stores it. Undo sends the previous order as a new order patch.
- `failed<Domain>Ids()` marks the parent when it or one of its children has a failed entry.
- Children with a local reference to another domain (plan exercise → exercise) attach the local record of that domain when reading (`exercise`). The pull of the referencing domain runs after the pull of the referenced one (module import order) and removes, in its transaction, local children whose referenced record is not stored (e.g. its create was discarded) together with their outbox entries.
- Known limit: a child does not wait for the create of the referenced record of another domain (`planExerciseCreate` does not wait for `exerciseCreate` of the same exercise). When that create is held or failed, the child create may fail (`4xx`); "Erneut senden" sends it again once the referenced record exists.

### Exercises: notes and feedback

Since Etappe 5 exercises are a domain with child records as well (`src/exercises/exerciseStore.js`).

- Notes are child records of the exercise (table `exerciseNotes`, embedded as `notes` in the snapshot, newest first): `exerciseNoteCreate`, `exerciseNotePatch`, `exerciseNoteDelete` with the note as entity and the exercise as `parentId` → `/api/exercises/:id/notes[/:noteId]`. `addExerciseNote` sets `createdAt` on the device (ISO), so "vor 3 Tagen" reads the same offline and online.
- Execution feedback is a state of the exercise per user (`exercises.executionFeedback`, `'POSITIVE' | 'NEGATIVE' | null`): `setExecutionFeedback` → `exerciseFeedbackPatch { feedback }` → `PUT /api/exercises/:id/execution-feedback`.
- System exercises come from the exercise catalog (`srv/data/exercise-catalog/README.md`) and carry `summary`, `searchTerms`, `primaryMuscles` and `secondaryMuscles` (read-only, the lists are JSON columns); own exercises and copies have them empty. Figure, filters and statistics use `muscleGroups`. Search exercises with `matchesSearch` (`exerciseFilters.js`), never with the name alone.
- Held exercise, sender and delete rules follow "Domains with child records": an exercise is held while it or one of its notes has an open entry; `deleteExercise` deletes its notes and drops their open entries.

### Workouts

`src/workouts/workoutStore.js` is a domain with child records (workout → sets and workout exercises, tables `workouts`, `workoutSets`, `workoutExercises`). The device runs the whole workout; the server only stores the values it gets.

- Device logic lives as pure functions in `src/workouts/workoutMetrics.js`: sets of a new workout from the plan day with prefill from the history (`buildWorkoutSets`: same set of the same plan exercise in the last completed workout, else of the same exercise, else the targets; 0 is a value), the workout exercises of the day (`buildWorkoutExercises`: one per exercise with the warm-up rest of its first plan exercise), day suggestion A/B (`suggestedDayType`), duration without pauses (`workoutDurationMs`, `formatDuration`), volume, open sets, next set, progress and personal records per exercise against all earlier completed workouts (`personalRecords`). Pages never compute these themselves.
- Timestamps come from the device clock as ISO UTC: `startWorkout` sets `startedAt`, `pauseWorkout` sets `pausedAt`, `resumeWorkout` adds the pause to `totalPausedMs`, `finishWorkout(workout, 'COMPLETED' | 'ABANDONED')` sets `completedAt` and counts a running pause. Status and time fields go out as values in `workoutPatch`; there are no action requests.
- Kinds: `workoutCreate` (full body with all sets and workout exercises), `workoutPatch`, `workoutDelete` with the workout as entity; `workoutSetPatch` (`weight`, `reps`, `completedAt` and the side fields below) with the set as entity and `workoutExercisePatch` (`warmupCompletedAt`) with the workout exercise as entity, both with the workout as `parentId`. A held workout (open entry of the workout or one of its sets or workout exercises) keeps its rows in the pull.
- Workout exercises (`workout.exercises`, `{ id, workoutId, exerciseId, warmupRestSeconds, warmupCompletedAt, updatedAt }`) hold the warm-up of one exercise of the workout: `startWorkout` creates one per exercise with `warmupRestSeconds` as a copy from the plan (`warmupRestSecondsOf` in `planMetrics.js`: own `warmupRestSeconds` of the plan exercise, else its rest between two sets), `patchWorkoutExercise(workoutExercise, { warmupCompletedAt })` stores the check of the warm-up row. `getWorkout` returns them in no particular order; `exerciseGroups(sets, workoutExercises)` attaches each to its group as `workoutExercise`. Workouts started before migration v5 have none (`workoutExercise` is `null`, no warm-up row).
- The warm-up shows while no set of the exercise is started (`isSetStarted`) or the warm-up is done: as a step of the guided view and as `workoutWarmupRow.vue` above set 1 in the overview. It does not count into the progress, summary or statistics.
- Unilateral sets: one set stays one row and counts as one set. `unilateral` is true, `weight`/`reps` are the left side, `rightWeight`/`rightReps` the right one, `leftCompletedAt`/`rightCompletedAt` the checks per side; `completedAt` is set with the second side. A bilateral set has null in the four side fields. A set with one side done is not completed, but started.
  - Whether an exercise is trained unilaterally is decided only by `isUnilateral(planExercise)` (`planMetrics.js`): `laterality` `UNILATERAL`/`BILATERAL` wins, `EITHER` uses `planExercise.unilateral`.
  - Read sides through `sidesOf(set)`. Volume adds both sides; top set, records and trend use `weakerSide(set)`. Prefill, records and trend compare only sets of the same mode.
  - Write through `toggleSetSide(set, side)`, `leftWeightFields(set, weight)` (the right weight follows the left one while it is open and equal) and `setExerciseUnilateral(group, unilateral)`, which changes only sets that are not started.
  - The rest starts after the second side; the first side ends a running rest.
- Sets reference the exercise domain (`exerciseId`) and attach the local `exercise` when reading (`null` when it is not stored). Unlike plan exercises, the pull keeps such sets: they are history, the pages show "Unbekannte Übung".
- History reads: `listWorkouts()` (with `setsDone`, `setsTotal`), `getActiveWorkout()`, `lastCompletedWorkoutOfPlan(planId)`, `completedSetsOfExercises(exerciseIds, before)` (input for prefill and records; only completed sets of `COMPLETED` workouts count), `workoutIdsUsingExercise(exerciseId)` (local delete lock of exercises together with `planIdsUsingExercise`).

#### Running workout: two views and its structure

The plan is only the basis of a workout: while it runs, sets and exercises are added and removed and the exercises reordered. Nothing is written back to the plan, and there is no schema change: the order lives in `WorkoutSet.sortOrder`.

- Views (`components/workouts/`): `workoutActive.vue` owns state and actions of both views; `workoutPage.vue` keeps the view in the route. The guided view is the default (`workoutGuided.vue` with `workoutStep.vue`: one step at a time flat on the page, no card; a step is the warm-up of an exercise or one set; the exercise is the head with a compact `muscleMap.vue` that opens the details; weight and reps are large `UiValueButton plain` without a frame; the timer bar (`workoutTimerBar.vue`, slots `start`/`action` of `UiTimerBar`) is one bar in three groups: "back" of the page, the timer and one round action; with `guided` the action is the main action of `currentStep` of `workoutActive.vue` (the page reads it through the template ref `active` and calls `checkStep`), with `addable` in the overview it is "Übung hinzufügen"; there are no step buttons, quiet arrows beside the step title hint at the gesture: swiping left or right changes the step via `useSwipe` of the kit; below "Danach" the latest note of the exercise, three lines at most, a tap opens `exerciseNotesSheet.vue`; day and status badges show only in the overview). The views are switched by the list `UiIconButton` in the title row of `workoutPage.vue` (`workout-view`, tinted while the overview shows; it calls `setView` of `workoutActive.vue`), there is no tab pill, `?view=overview` shows the overview (`workoutOverview.vue` with `workoutOverviewSets.vue`: a `UiSortableList cards` with one card per exercise: number or check, `muscleMap.vue` `mini`, name, one `UiStepDots` dot per set, the rest and the symbol of `exercise.executionFeedback` (the last feedback given, there is no history; the guided step shows it as a line in its head); one card expanded, only it has the menu (`UiActionMenu variant="plain"`); inside the target once above the sets while they share it, set rows with `UiValueButton plain`, footer as `UiActionButton plain`; a card swiped to the left removes its exercise (`removable`), below the list "Workout abbrechen" as negative button, "Übung hinzufügen" is the action of the timer bar in the overview; the timer bar also holds "back" of the page, the running workout has no back button in its title row). Exercise details open in `workoutExerciseSheet.vue`. Exercises are picked with the shared `components/exercises/exercisePickerSheet.vue` (also used by the plan detail page; `excludedIds` hides the exercises that are in the workout).
- Structure actions live in `workoutStructure.js` (`useWorkoutStructure`): add and remove sets, add and remove exercises, reorder, "Später machen", with confirm question before something checked is removed and toasts with "Rückgängig". A removal hides the open toast first, so no undo acts on a structure that changed.
- Metric functions (`workoutMetrics.js`): `workoutSteps(groups)`, `isStepDone(step)`, `nextOpenStep(steps, afterKey)` (steps of the guided view), `canAddSet(group)`, `buildAddedSet(group)`, `buildAddedExercise(exercise, history, sortOrder)` (3 sets of 8–12 reps, prefilled from the history), `renumberSets(sets)`, `reorderSets(sets, workoutExercises, ids)`.
- Store functions (`workoutStore.js`), all on the loaded record (`workout.sets` and `workout.exercises` are mutated, groups and steps follow as computeds): `addWorkoutSet(workout, group)`, `removeWorkoutSet(workout, set)`, `addWorkoutExercise(workout, exercise)`, `removeWorkoutExercise(workout, workoutExercise)`, `reorderWorkoutExercises(workout, ids)`.
- Kinds of the structure:

  | Kind | Entity | `parentId` | Request |
  | --- | --- | --- | --- |
  | `workoutSetCreate` | set | workout | `POST /workouts/:id/sets` |
  | `workoutSetDelete` | set | workout | `DELETE /workouts/:id/sets/:setId` |
  | `workoutExerciseCreate` (with its `sets`) | workout exercise | workout | `POST /workouts/:id/exercises` |
  | `workoutExerciseDelete` | workout exercise | workout | `DELETE /workouts/:id/exercises/:workoutExerciseId` |
  | `workoutOrderPatch { ids }` (ids of the workout exercises) | workout | – | `PUT /workouts/:id/exercise-order` |

  The creates and the order answer the whole workout record; it is stored under the same rule as every answer of the workout (only while the sent entry is its only open one).
- Order: exercises are ordered by the smallest `sortOrder` of their sets, the sets of one exercise by `setNumber` (`exerciseGroups`; `getWorkout` reads `ORDER BY sortOrder, setNumber, id`). An added set takes the `sortOrder` of the last set of its exercise, so sets of one exercise may share a `sortOrder` and the exercise keeps its place when its earlier sets are removed. An added exercise continues behind the highest `sortOrder` of the workout. A reorder rewrites `sortOrder` of all sets 0…N by (exercise order, `setNumber`), on the device (`reorderSets`) and on the server by the same rule; a workout exercise that is not listed follows the listed ones.
- Numbers: removing a set numbers the other sets of its exercise 1…n on the device; the server does the same when it gets the delete. When the create of the removed set was never sent (it is dropped), the server never numbers around it: `removeWorkoutSet` then lowers `setNumber` in the pending `workoutSetCreate` payloads of the sets of the exercise that were added after it (later `seq`), in the same transaction. Sets inside a pending `workoutExerciseCreate` need nothing: that create goes out with all its sets and the delete follows it.
- Removals drop the open entries of what they remove in the same transaction (a set: its entries; a workout exercise: its entries and those of its sets), then enqueue the delete; the delete payload carries what the label needs (`{ name, setNumber }`, `{ name }`). The delete senders treat `404` as done (the create was dropped, or the answer of an earlier send was lost).
- The callers keep one set per exercise and one exercise per workout (the server answers `409` otherwise) and offer "Satz hinzufügen" only up to `WORKOUT_SET_LIMITS.setNumber.max` sets (`workoutOptions.js`).
- Old workouts are not editable: a running workout without workout exercises (started before migration v5) offers no structure action at all (`editable` of `useWorkoutStructure`: no add or remove of sets and exercises, no "Später machen"; a drop of the sortable list is ignored). Checks, weight and reps work as before.

### Statistics

Statistics are computed on the device from the local history; there is no server endpoint and no own table.

- Reads in `workoutStore.js`: `completedSetsBetween(since, before)` (with `workoutCompletedAt`), `completedWorkoutsBetween(since, before)`, `completedWorkoutTimes()`, `trainedExerciseIds()` (search, exercise detail page). Only completed sets of `COMPLETED` workouts count.
- Period as pure functions in `src/statistics/statisticsPeriod.js`: `{ from, to }` as local days `YYYY-MM-DD`, both included. Presets roll up to today (`presetPeriod`), `timeRange` gives the ISO bounds of the reads, `buckets` splits a period into weeks from Monday, above half a year into calendar months, cut at the ends of the period.
- Metrics as pure functions in `src/statistics/statisticsMetrics.js`: workouts, volume and sets of a muscle group per bucket, sets per muscle group (a set counts for every muscle group of its exercise), exercises ranked by workouts or volume (`rankedExercises`), top set and e1RM per workout (`exerciseTrend`, top set by `isBetter` of `workoutMetrics.js`).
- `/statistics` (`statisticsPage.vue`) loads on mount, on period change and after every sync and passes the rows to `components/statistics/`. The period menu sits in the title row, a free period comes from `UiDateRangeSheet`. The choices on the page are not stored. `?exercise=<id>` opens the trend of that exercise ("Fortschritt" on the exercise detail page), with the whole history when it was not trained in the last three months. The search (title row, only in the exercises tab, `exercisePickerSheet.vue`) offers every exercise ever trained and switches to the whole history the same way. The row below the trend opens the exercise detail page; before that the page writes exercise, order and period into its query, so back returns to the same view.
- Charts (`components/display/`): `barChart.vue` and `lineChart.vue` draw their marks into `chartFrame.vue`, which owns y axis, x labels, the values of the selected point above the chart and the selection: touch or drag sideways jumps to the nearest point, vertical moves scroll the page (`touch-action: pan-y`). Geometry in `chartMath.js`.

### Unsent entries ("Nicht übertragen")

- `src/outbox/unsentEntries.js`: `failedCount` (ref, refreshed at start, after every sync run and after every outbox change, e.g. a patch merged into a failed entry offline), `loadFailedEntries()` (failed entries with their label), `failureTextKey(entry)` → `unsent.reasons.<CODE | status | unknown | generic>`. Domain codes with their own reason (e.g. `EXERCISE_IN_USE`) are listed there; add new ones together with the i18n text.
- Page `/unsent` (`unsentEntriesPage.vue`, without the nav pill): entries grouped by domain with the label icon, per entry "Erneut senden" / "Verwerfen", plus "Alle erneut senden". The page calls `retryEntries(ids)` / `discardEntries(ids)` of `src/offline/outbox.js` directly; there are no wrappers. Discarding restores the server state with the next pull.
- The frame shows `failedCount` as a side menu item. Domain list pages place `unsentNotice.vue` (no props) at the top and mark affected records with a "Nicht übertragen" badge.

## 7. i18n

- `vue-i18n` with `de` and `en` in `src/i18n/`; German is the fallback. Start language is the device language, then the user profile (`PATCH /api/user/locale`).
- `setLocale(locale)` switches the app and the kit locale together.
- Every user text lives in both files. German uses "Du", never "Sie".
- When `de.js`/`en.js` would exceed 500 lines, a domain moves its sections into split files `<domain>De.js` / `<domain>En.js` (e.g. `workoutDe.js` with `workout` and `notes`), which `de.js`/`en.js` import and spread into their export (`...workoutTexts`). Keys stay the same; both languages split the same sections.
- Error codes map to `errors.<CODE>` (section 4).

## 8. Tests

- Vitest with jsdom, specs in `app/tests/`, run `npm run test:frontend` (single spec: `npm run test:frontend -- <spec>`); with coverage thresholds `npm run test:frontend:coverage`. Details: `frontend-tests-guidance.md`.
- Capacitor plugins are faked in `app/tests/mocks/capacitor/`: SQLite over `node:sqlite` (Node 22), Network (online/offline), App (resume), LocalNotifications (permission, exact alarm setting, scheduled notifications), Haptics, the sign-in of Apple and Google (`answerAppleSignIn`, `cancelAppleSignIn`, `cancelGoogleSignIn`), SecureStorage (`failSecureStorage`), and `@capacitor/core` (`Capacitor.getPlatform()`, iOS unless a test calls `setPlatform`; `registerPlugin` hands out the fake of the app's own plugin `WorkoutActivity`, whose calls a test reads with `activityCalls()`). Never mock the offline core; seed and inspect it through its functions.
- HTTP is mocked with MSW: handlers in `app/tests/setup/handlers/*.js`, answers from `app/tests/fixtures`. Unhandled requests fail.
- Fixtures come from the local server; each mocked endpoint has a provider test with a matcher in `test/provider/matchers` (`npm run test:provider`).

## 9. Native development

- Backend first: `npm run start:local`.
- `npm run start:mobile` only serves the Vite live-reload dev server (port 10000, API `http://localhost:5001`) that the simulator or emulator loads. A plain browser cannot run the app: there is no web SQLite, so the sync fails there.
- Simulator/emulator with live reload: `npm run mobile:ios` / `npm run mobile:android` (`scripts/run-mobile.js`: dev server, one build, `CAP_SERVER_URL`, `npx cap run <platform>`; Android additionally `adb reverse` for the dev server and backend ports). Extra arguments go to `cap run`, e.g. `npm run mobile:ios -- --target <id>`.
- Real device: `npm run mobile:ios:device` (`scripts/build-ios-device.js`) builds the bundle against the tunnel URL `domain` of `.secrets-private.json`, runs `npx cap sync ios` and `npx cap open ios`; Run in Xcode (`docs/ENV.md`, Native development).
- Production bundle: `APP_API_URL=https://… npm run build:mobile`.
- After adding, removing or updating a Capacitor plugin run `npx cap sync` in `app/` and commit the changes in `app/ios` and `app/android` together with `package.json` and `package-lock.json`. After pulling such a change run `npm ci` in `app/`.
- Rest timer (`src/workouts/restTimer.js`): one rest at a time, after a set (`kind: 'set'`) or after the warm-up of an exercise (`kind: 'warmup'`); a new rest replaces the running one. It is stored under the `kv` key `'restTimer'`, so it survives an app restart; `restoreRest()` at boot continues it. State (`restState`): `{ workoutId, kind, setId, workoutExerciseId, next, startedAt, endsAt, totalSeconds, pausedRemaining, notification }`.
  - `setId` is set for a set rest, `workoutExerciseId` for a warm-up rest (the other is `null`). `next` is `{ setId, setNumber, exerciseName }` of the set the rest leads to; the timer bar and the Live Activity show number and name, `setId` identifies the set (two exercises may have the same name).
  - `startedAt` and `endsAt` are ISO timestamps with `endsAt − startedAt = totalSeconds` (the Live Activity draws its progress from them); both are `null` while the rest is paused, then `pausedRemaining` holds the seconds left. `notification` is `{ title, body }` of the notification at the end.
  - Functions: `startRest({ workoutId, kind, setId, workoutExerciseId, next, seconds, title, body })` (a rest of 0 s does not start), `adjustRest(±15)` (reaching 0 s left ends the rest like `clearRest`), `retargetRest({ next, body })` (the rest leads to another set: stores `next` and the notification body and reschedules the notification of a running rest), `pauseRest`/`resumeRest`, `skipRest` (= `clearRest`).
  - Who starts and ends it (`workoutActive.vue`, `workoutPage.vue`): a checked set starts the set rest with its `restSeconds`, except after the last open set of the workout, which ends a rest that still runs. A checked warm-up starts the warm-up rest with `warmupRestSeconds` of the workout exercise; unchecking it ends that rest. A started rest expands the bar only in the overview, in the guided view it stays collapsed so the panel does not cover the step. Nothing starts while the workout is paused. `clearRest()` runs when the workout is paused and when it is finished or abandoned.
  - A set rest leads to the next open set behind its set in workout order. Structure changes keep it right (`workoutStructure.js`, `followRest` in `workoutActive.vue`): removing the set or exercise the rest belongs to or leads to ends it (a removed set also when the rest leads to a later set of that exercise, whose number changes); after a reorder or "Später machen" (and their undo) a running set rest is retargeted with `retargetRest` to the set that is next under the new order. The Live Activity follows through `restState`.
  - Display: `workoutTimerBar.vue` (in the `floating` slot of `workoutPage.vue`) wraps `UiTimerBar`, owns the 1 s ticker of the workout duration, shows the rest of `restState` while it belongs to the workout and calls the rest functions itself; pause and resume of the workout stay with the page (`toggle`).
- Native plugins of the rest timer:
  - `@capacitor/local-notifications`: the first rest asks for the permission; denied → no notification, only vibration and the in-app timer. The notification is scheduled for the end of the rest with `foreground: true` and `sound: 'default'`, so it also shows and sounds while the app is open (owner decision 2026-12-18). It is rescheduled or cancelled on every change (±, pause, resume, skip, `clearRest`). A rest that runs out by itself does not cancel it: the notification is due at that moment.
  - Android exact alarm (supersedes ND-1 of 2026-12-12): the plugin schedules exact by default and opens the system screen "Alarms & reminders" on every schedule while the app is not allowed to. So only the first schedule goes out with the default and asks once (`kv` flag `'exactAlarmAsked'`); later ones set `isExactNotification` from `checkExactNotificationSetting()`: exact while granted, else inexact (may arrive late in Doze). Other platforms get no option.
  - `@capacitor/haptics`: vibrates when the rest ends while the app is open; a rest that ended long ago (app in the background or closed) ends without vibration.
- Live Activity (iOS only: Dynamic Island and lock screen), bridge `src/workouts/workoutActivity.js`:
  - `setActivityWorkout(workout | null)`: `workoutPage.vue` hands over the reactive record of a running or paused workout. A module watcher builds the payload from that workout and `restState` and compares it as text: `WorkoutActivity.show(payload)` goes out when the payload changed (workout paused or resumed, set checked, rest started, adjusted, paused, resumed or ended), `WorkoutActivity.end()` when the workout is `null` or no longer running or paused (finished, abandoned). The payload holds no remaining time, so nothing is sent per tick; the activity keeps following the workout after the page is left. Nothing is sent before the first hand-over.
  - `restoreActivityWorkout(workout | null)` at boot (`main.js`, with `getActiveWorkout()`): sets the stored running workout unless a page already handed over its own record; without a running workout an activity left by an earlier app run ends.
  - On other platforms nothing is sent (`Capacitor.getPlatform() !== 'ios'`). A rejected call (Live Activities switched off) is ignored.
  - Payload of `show`: `startedAt` (ISO start of the workout moved by its pauses, `null` while paused), `pausedSeconds` (elapsed seconds of a paused workout, else `null`), `setsDone`, `setsTotal`, `setsText`, `title`, `elapsedTitle`, `nextTitle`, `nextText`, `rest` (`null` or `{ label, doneLabel, doneNextTitle, startsAt, endsAt, pausedSeconds }`; `startsAt`/`endsAt` are `null` while the rest is paused). All texts come from the app (`workoutActivity.*` in `src/i18n`). Dates are `toISOString()` values, always with milliseconds; the native side parses exactly that format.
  - Native side in `app/ios/App`: plugin `App/WorkoutActivityPlugin.swift` (`jsName` `WorkoutActivity`, methods `show` and `end`; updates the running activity or requests a new one, `staleDate` = end of the rest), content state `App/WorkoutActivityAttributes.swift` (member of the app target and the widget target) and the widget extension target `WorkoutActivityWidget` (`WorkoutActivityLiveActivity.swift`, bundle id `com.schwarzentracker.app.WorkoutActivityWidget`). The plugin is local code, not an npm package: `App/MainViewController.swift` registers it in `capacitorDidLoad()`, and `SceneDelegate.swift` creates `MainViewController` as root view controller. `Info.plist` sets `NSSupportsLiveActivities`; the deployment target of app and widget is iOS 16.2.
  - A new payload field goes into `workoutActivity.js`, `WorkoutActivityPlugin.swift` and `WorkoutActivityAttributes.swift` together.
- CI builds only the web bundle (`mobile-web-build`). The native iOS and Android projects are built locally (`npm run mobile:ios`, `npm run mobile:android`), not in CI.
