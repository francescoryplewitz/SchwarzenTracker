# Instructions for creating CRUD endpoints

## General

- Use a **meaningful path** for every new endpoint. Use **kebab-case** for the path (e.g. `/api/order-items`, `/api/project-settlement`).  
  If you are unsure, suggest a path and ask the user to confirm or adjust it.
- All JSON routes live under the `/api` prefix. Only the OIDC routes `/login`, `/callback` and `/logout` stay at the root.
- Route modules in `srv/routes/` are registered automatically by `srv/routes/index.js`; the full path including `/api` is written in the route file.
- Every non-public route uses `authorize` with role constants, e.g. `authorize([USER_ROLES.USER])` (`srv/constants/user-roles.js`).
- Always create **meaningful integration tests** for every new endpoint.  
  Follow the server test instructions in `AGENTS.md`.
- Use **meaningful logging**. Log what the endpoint is doing and include relevant identifiers (e.g. IDs) so issues can be traced easily.
- Always wrap **database operations that depend on user input** (e.g. query parameters, route parameters) in a `try/catch` block.  
  Request bodies for `POST`, `PATCH`, `PUT` are handled by the input validation middleware.
- Every handler takes `(req, res, next)`; its single `try/catch` ends with `return next(e)`. The final Express handler `handleUnexpectedError` (`srv/server/api-errors.js`) logs the error and answers `500 INTERNAL_ERROR`. Never answer unexpected errors with `400`.
- Always use the **input validation middleware** to validate the request body:  
  `srv/server/input-validation.js`. Validation failures return `422 VALIDATION_FAILED` with `fieldErrors`.
- Use `srv/server/api-errors.js` for all error responses. Never hand-roll `{ error: ... }` or plain-text error bodies.
- Server error messages are English. The client maps error codes to German texts.
- Reusable statuses, option arrays, allowed sort columns and domain codes belong in `srv/constants`.

### Example route

```js
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const { validate } = require('../server/input-validation')

app.post('/api/articles', authorize([USER_ROLES.USER]), validate({
  title: { type: 'STRING', required: true }
}), service.createArticle)
```

### Example validation

```js
validate({
  type: { type: 'STRING', required: true },
  positionSubtypeId: { type: 'STRING' },
  relation: { type: 'STRING', required: true },
  description: { type: 'STRING' },
  status: { type: 'STRING' },
  sum: { type: 'NUMBER' },
  legalEntityId: { type: 'STRING' }
})
```

Optional fields accept `null`. A field that may be omitted but must never be `null` (database column `NOT NULL`) gets `notNull: true`; `null` then fails with `INVALID_TYPE` (`422`) instead of a database error (`500`). For arrays use `Object.assign([elementType], { notNull: true })`.

```js
validate({
  name: { type: 'STRING', notNull: true },
  videoUrl: { type: 'STRING' }
})
```

---

## Query Parameter Validation

- **CRITICAL**: Always validate query parameters using `validateQuery` middleware to prevent server crashes
- Unvalidated query parameters can cause runtime errors when passed to database queries
- Use `srv/server/input-validation.js` for query validation

### Example query validation

```js
const { validate, validateQuery } = require('../server/input-validation')

app.get('/api/items', authorize([USER_ROLES.USER]), validateQuery({
  search: { type: 'STRING' },
  status: { type: 'STRING' },
  skip: { type: 'NUMBER' },
  limit: { type: 'NUMBER' }
}), service.getItems)
```

### Available types for query parameters
- `STRING` - Text values
- `NUMBER` - Numeric values (will be parsed from string)
- `BOOLEAN` - true/false (parsed from string "true"/"false")
- `CLEANSTRING` - Alphanumeric only
- `TIMESTAMP` - ISO date strings

---

## App Domain Convention (from Etappe 3)

Every domain the offline app (`app/`) syncs follows this contract. It overrides the generic rules below where they differ. App side: `.ai/detail-instructions/app-guidance.md`.

- **Create**: the device sends the `id` (UUID v4) in the POST body.
  - New `id` → `201` with the created record.
  - Same `id` again from the same owner and parent → `200` with the stored record, nothing changes (idempotent resend from the outbox).
  - Same `id` with a foreign owner or parent → `409 CONFLICT`.
  - `id` is not a UUID → `422 VALIDATION_FAILED` with `fieldErrors.id`. Validate it with the type `UUID` in `srv/server/input-validation.js` (v4 format, otherwise `INVALID_TYPE`), e.g. `id: { type: 'UUID', required: true }`.
- **Update**: PATCH carries only the changed fields and returns the full record with `200`.
- **Pull**: one snapshot endpoint per domain returns all records of the user, e.g. `GET /api/exercises/snapshot` → `200 [record, ...]`. No pagination, no filters. The app replaces its table with it, except records with open outbox entries.
- Deletes stay hard deletes (`204`); there is no `deletedAt`. A record missing from the snapshot is gone.
- **Idempotent states** (a flag the user toggles, e.g. favorite) use `PUT` with the target state instead of `POST`/`DELETE` pairs, so a resend from the outbox gives the same result: `PUT /api/exercises/:id/favorite { isFavorite }` → `200 { exerciseId, isFavorite }`.
- **Domain refusals** (`409`) carry a domain code from `srv/constants/api-error-codes.js` instead of the generic `CONFLICT`, e.g. `409 EXERCISE_IN_USE` when an exercise used in a plan or in the workout history (plan exercises, workout sets or workout exercises) is deleted. The app stores the code with the failed outbox entry and shows the matching reason.
- **Child records** (records that only exist inside a parent, e.g. plan exercises) live under the parent path and have their own device UUID: `POST /api/plans/:id/exercises { id, ... }`, `PATCH|DELETE /api/plans/:id/exercises/:planExerciseId`. They are addressed by their own id, never by a referenced id (the same exercise may appear several times in one plan). Create: same `id` in the same parent → `200` with the stored record; same `id` in another parent → `409 CONFLICT`. A child that is not in the parent → `404`. The parent record in the snapshot and in every parent answer embeds its children (`exercises`, sorted by `sortOrder`). Optional values of a plan exercise that fall back to another value are stored as `null`: `restSeconds` (the rest of the exercise applies) and `warmupRestSeconds` (0–600, step 15; `null` = the rest between two sets applies). The device resolves the fallback, the server stores what it gets.
- **Create with children**: the parent create may carry its complete children in the body (`POST /api/plans { id, name, exercises: [{ id, ... }] }`), e.g. for a copy made on the device. There is no copy endpoint. Duplicate child ids in the body → `422 fieldErrors.exercises = DUPLICATE_VALUE`; a child id that already exists → `409 CONFLICT`. An idempotent resend (same parent `id`) returns the stored record and ignores the body.
- **Order of children** is an idempotent state of the parent: `PUT /api/plans/:id/exercise-order { ids }` → `200 { planId, ids }` with the stored order. The server sets `sortOrder` from 0 in list order for the ids of the parent, ignores unknown ids and appends the unlisted children in their previous order. The app sends the whole list (`planOrderPatch`), never single `sortOrder` patches.
- **Referenced records** chosen by the user (e.g. `exerciseId` of a plan exercise) must be visible to the user (system or own, `visibleWhere` of the referenced domain), not only exist; otherwise `422` with `INVALID_OPTION` on the field (`exerciseId`, or `exercises` for a create with children).
- **Read-only system records**: a record of another user is not visible (`404`); changing a system record → `403 FORBIDDEN`.
- **State with device timestamps instead of action endpoints** (Etappe 5): a process the device runs offline (e.g. a workout: start, pause, resume, finish, abandon) has no action endpoints (`action: pause`, `/complete`). The device computes status and time fields and PATCHes them as values: `PATCH /api/workouts/:id { status, pausedAt, totalPausedMs, completedAt }`, `PATCH /api/workouts/:id/sets/:setId { weight, reps, completedAt, unilateral, rightWeight, rightReps, leftCompletedAt, rightCompletedAt }`, `PATCH /api/workouts/:id/exercises/:workoutExerciseId { warmupCompletedAt }` (timestamp or `null`). The server checks shape, ranges and ownership only; it neither computes values (durations, prefill, records) nor checks transitions or rules like "one running workout". Timestamps are ISO UTC, validated with the type `TIMESTAMP`; values the server must not compute (e.g. `startedAt`) have no database default.
- **Create with children of a running process**: the workout create carries all its sets and its workout exercises, both required (`POST /api/workouts { id, ..., sets: [{ id, ... }], exercises: [{ id, exerciseId, warmupRestSeconds }] }`), with the rules of "Create with children"; a set or workout exercise id that already exists → `409 CONFLICT`, duplicate set ids → `422 fieldErrors.sets = DUPLICATE_VALUE`, an exercise that is not visible → `422 fieldErrors.sets = INVALID_OPTION` (or `fieldErrors.exercises` when only a workout exercise references it). Later changes go only to the child path of the set; a set that is not in the workout → `404`.
- **Workout exercises** (the warm-up of one exercise of a workout): a workout has one per exercise, so in the create duplicate ids and a repeated `exerciseId` both → `422 fieldErrors.exercises = DUPLICATE_VALUE`. `warmupRestSeconds` (0–600) is a copy from the plan made by the device. The only later change is `PATCH /api/workouts/:id/exercises/:workoutExerciseId { warmupCompletedAt }` → `200` with the workout exercise record (`{ id, workoutId, exerciseId, warmupRestSeconds, warmupCompletedAt, updatedAt }`); not in the workout or a foreign workout → `404`. The workout record embeds them as `exercises`, sorted by `id` (they carry no order of their own; the app matches them to the sets by `exerciseId`).
- **Structure of a running workout** (`srv/services/workout-structure.js`): the device adds and removes sets and exercises and reorders the exercises; every create and the order answer with the whole workout record, there is no status check (the device wins). Order rule, identical on device and server: exercises by the smallest `sortOrder` of their sets, sets of one exercise by `setNumber`. Sets of one exercise may share a `sortOrder` (the device gives an added set the `sortOrder` of the last set of its exercise).
  - `POST /api/workouts/:id/sets { id, exerciseId, setNumber, sortOrder, ... }` → `201` workout record; the exercise has no workout exercise in the workout → `422 fieldErrors.exerciseId = INVALID_OPTION`; same `id` in the workout → `200`, elsewhere → `409 CONFLICT`.
  - `DELETE /api/workouts/:id/sets/:setId` → `204`; the remaining sets of the exercise get `setNumber` 1…n in their order (`setNumber`, then `sortOrder`, then `id`). Last set of its exercise → `409 CONFLICT`.
  - `POST /api/workouts/:id/exercises { id, exerciseId, warmupRestSeconds, sets: [...] }` → `201` workout record. `sets` empty → `422 fieldErrors.sets = REQUIRED`, duplicate set ids → `DUPLICATE_VALUE`, a set of another exercise → `INVALID_OPTION`; exercise not visible → `422 fieldErrors.exerciseId = INVALID_OPTION`, already in the workout → `DUPLICATE_VALUE`; same `id` in the workout → `200`, workout exercise or set id taken elsewhere → `409 CONFLICT`.
  - `DELETE /api/workouts/:id/exercises/:workoutExerciseId` → `204`, deletes the workout exercise and its sets. Last workout exercise → `409 CONFLICT`.
  - `PUT /api/workouts/:id/exercise-order { ids }` → `200` workout record; listed workout exercises first, unknown ids ignored, unlisted ones behind in their order, exercises without a workout exercise (old workouts) last. The server rewrites `sortOrder` of all sets 0…N by (exercise order, `setNumber`).
- **Referenced records that no longer exist** (device wins): a reference that may have been deleted while the device was offline is stored as `null` instead of refusing the create, e.g. `planId` of a deleted plan, or `planExerciseId` that is not in the stored plan. A reference that exists but is not visible stays `422 INVALID_OPTION` (`fieldErrors.planId`). The record keeps a copy of what it needs for display (`planName`).
- **Notes as child records of exercises**: `POST /api/exercises/:id/notes { id, note, createdAt }`, `PATCH|DELETE /api/exercises/:id/notes/:noteId`; the device sends `createdAt` (ISO) and the server stores it. Notes belong to the user, the exercise must be visible (`404` otherwise), a foreign note → `404`. The exercise snapshot embeds the user's `notes` (newest first) and `executionFeedback`; the feedback is an idempotent state `PUT /api/exercises/:id/execution-feedback { feedback }` → `200 { exerciseId, feedback }`.

---

## Create (POST)

- Always use **`POST`** to create new entries.
- On success, return the **created entry** with HTTP **status `201`**.
- Ask the user which fields are **required**.
- Ask the user whether any fields should have **default values**, and what those defaults are.

---

## Read (GET)

- Always use **`GET`** to retrieve entries.
- On success, return the **requested data** with HTTP **status `200`**.

### List vs. single entry

- Often you need:
  - A **list endpoint** (e.g. `GET /api/articles`)
  - A **single-item endpoint** (e.g. `GET /api/articles/:id`)
- If unsure, ask whether the user needs a list, a single GET, or both.

### Single entry GET

- Detail GET routes must contain an **ID parameter** (e.g. `GET /api/articles/:id`).
- If the entry does not exist, return **HTTP `404`** via `sendNotFoundError`.

### List GET

- List endpoints usually require **filters**.  
  If none are provided, ask the user what filters should be available.
- Use **query parameters** for filters.
- Extract logic into helper functions:
  - `buildWhere` → filtering and search
  - `buildQuery` → sorting, pagination, includes, skip/take
- Add **pagination** support for list endpoints (`skip`, `take`, `limit`, `page`).

### Example GET structure

```js
const getArticleSearchQuery = (search) => [
  { title: { contains: search, mode: 'insensitive' } },
  { description: { contains: search, mode: 'insensitive' } }
]

const buildArticleWhere = (req) => {
  const { search } = req.query
  const where = {}
  if (search) buildEntitySearch(search, where, getArticleSearchQuery)
  return where
}

const buildArticleQuery = (req) => {
  const { skip, sortBy, desc } = req.query
  const validSortColumns = ['title', 'kek', 'unit']
  const where = buildArticleWhere(req)

  const orderBy = {}
  if (sortBy && validSortColumns.includes(sortBy)) {
    orderBy[sortBy] = desc === 'true' ? 'desc' : 'asc'
  } else {
    orderBy.title = 'asc'
  }

  return {
    where,
    orderBy,
    take: 30,
    skip: isNaN(parseInt(skip)) ? 0 : parseInt(skip)
  }
}

const getArticles = async (req, res, next) => {
  const { count } = req.query

  try {
    if (count) {
      const where = buildArticleWhere(req)
      const countQuery = await prisma.Article.count({ where })
      return res.status(200).send(`${countQuery}`)
    }

    const query = buildArticleQuery(req)
    const articles = await prisma.Article.findMany(query)

    return res.status(200).send(articles)
  } catch (e) {
    return next(e)
  }
}
```

---

## Update (PATCH)

- Always use **`PATCH`** to update entries.
- On success, return the **updated entry** with HTTP **status `200`**.
- PATCH routes must contain an **ID parameter** (e.g. `PATCH /api/articles/:id`).
- Field autosave sends a PATCH with only the committed field. The endpoint must accept partial payloads.
- Always **check if the entry exists** before updating.  
  If not, return **HTTP `404`** via `sendNotFoundError`.
- When updating **foreign-key fields**, always validate the existence of the referenced entity.  
  Foreign keys may be corrupted → wrap checks in `try/catch`.
- Keep the handler short.  
  Either use a dedicated `buildPayload` helper or rely on the validated `req.body`.
- Domain validation returns `422` via `sendValidationError(res, { fieldName: FIELD_ERROR_CODES.X })`.

---

## Delete (DELETE)

- Always use **`DELETE`** to delete entries.
- On success, return **HTTP `204`** with an empty response body.
- DELETE routes must contain an **ID parameter** (e.g. `DELETE /api/articles/:id`).
- Always check if the entry exists.  
  If not, return **HTTP `404`** via `sendNotFoundError`.
- Always wrap delete operations in a **`try/catch`** block.

---

## Error Contract

Every error body has the shape `{ code, message, fieldErrors? }`. Helpers live in `srv/server/api-errors.js`, codes in `srv/constants/api-error-codes.js` (`API_ERROR_CODES`, `FIELD_ERROR_CODES`).

| Case | Status | Helper | Code |
| --- | --- | --- | --- |
| Invalid request shape | `400` | `sendInvalidRequestError(res, message)` | `INVALID_REQUEST` |
| Not logged in | `401` | `sendAuthenticationRequiredError(res)` | `AUTHENTICATION_REQUIRED` |
| Missing role / not owner | `403` | `sendForbiddenError(res, message)` | `FORBIDDEN` |
| Missing record | `404` | `sendNotFoundError(res, message)` | `NOT_FOUND` |
| Conflict | `409` | `sendConflictError(res, message)` | `CONFLICT` |
| Validation | `422` | `sendValidationError(res, fieldErrors)` | `VALIDATION_FAILED` |
| Unexpected error | `500` | `return next(e)` → `handleUnexpectedError` | `INTERNAL_ERROR` |

- Keep existing status codes; only input validation uses `422`.
- Add a domain-specific code only when the client must handle the same status differently.
- Tests assert status and `code`, never the `message` text.
