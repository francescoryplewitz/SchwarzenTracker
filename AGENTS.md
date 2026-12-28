# Agent instructions

## Scope

- Never leave the project directory. Do not run commands outside this repository; it is never the appropriate approach to solve an issue.
- Exception: full access (read, write, run) to the worktrees in `/Users/rypl/Documents/SchwarzenTracker-worktrees` (see "Worktrees").
- Exception (owner approval 2026-12-05): read-only access to the reference projects
  - VELO: `/Users/rypl/Documents/VELO`
  - Svenja Mobile: `/Users/rypl/Documents/Sanierung-worktrees/mobile_app`
  - Landing page (corporate design source): `/Users/rypl/Documents/landingpage`
- In the reference projects: only read. Never write, never run scripts, never install anything there.
- `docs/migration-roadmap.md` is the shared memory of the migration (stages, decisions, status). Read it before planning work and update status and new decisions at the end of a stage.
- Always implement the smallest viable fix first. Prefer direct changes over new abstractions.

## Database and Prisma

- The schema is managed by `custom-prisma-handler/` on top of `prisma/schema.prisma`. `prisma/migrations` no longer exists; do not recreate it.
- Prisma 7: the CLI reads the database URL from `prisma.config.js` (`DATABASE_URL`, loaded from `.env`), the client connects through `@prisma/adapter-pg` in `srv/data/prisma.js`. Run `npm run db:init` after schema changes; generate is not triggered automatically.
- Schema changes: run `npm run db:plan` and review the plan before `npm run db:apply`.
- `npm run db:reset:test` inside the test scripts (`test:ci`, `test:provider`, `test`) is expected and allowed.
- Agents never run `db:apply` or `db:reset` against development or production, and never run `prisma migrate ...` or `prisma db push`.
- On schema or database issues (drift, failed apply, data problems), stop and ask the owner to resolve them.
- Model new domain fields in the correct domain location. Do not hide them in unrelated JSON blobs.

## Core Rules

- No semicolons.
- No nested try/catch blocks. Use a single try/catch block instead.
- No defensive checks in internal code. Validate at system boundaries only (user input, API requests).
- No cloning objects on the client. Mutate references directly.
- Autosave uses the commit events of the kit inputs and `useFieldPatch`, not debounced `v-model` watching and not a deep watcher:
  - text and number fields commit on blur or Enter
  - toggles, checkboxes and single selects commit immediately
  - multi selects commit when their sheet closes
  - date inputs and the number picker sheet commit on "done"
  - each commit sends a PATCH with only the committed field
  - details: `ui-kit/ai-instructions/saving.md`
- Push/mutate arrays directly after API calls. Never reload the full list.

## Code Style

- Use camelCase for variables and functions.
- Use PascalCase for classes.
- Use kebab-case for file names in `srv/`.
- Use camelCase for file names in `app/`.
- Use single quotes for strings.
- Do not use semicolons unless absolutely necessary.
- Avoid bloated methods. Break complex logic into small, single-purpose helper functions.
- No defensive programming in internal code. Internal functions within the same file or module must not perform null checks, type checks or similar validations. If an internal call passes invalid data, the code may crash; this reveals integration issues immediately.
- Comments in test code must be written in English.
- Messages for users are written in German and use "Du", never the formal "Sie".

## Frontend Rules

- Vue components always have multi-word names (`vue/multi-word-component-names`).
- Never add `// eslint-disable` or `// eslint-disable-next-line`. If ESLint reports an error, fix the code pattern.
- Never show server error messages to the user. Map the error `code` from the API to a fixed German text.
- The frontend is the mobile app in `app/` (Vite, Quasar, Capacitor for iOS and Android).
- New UI is built only from the UI kit `ui-kit/` (`@schwarzentracker/ui-kit`). Entry point: `ui-kit/ai-instructions/index.md`.
- App data is read from the local store and written through the offline outbox, never with direct API calls from pages (`.ai/detail-instructions/app-guidance.md`).
- Kit candidate rule: a missing or recurring UI building block is built in the kit first (component, spec, playground section), then used in the app. No local generic components or CSS.

## Backend Rules

- All routes live under `/api`.
- Every non-public route uses `authorize` with role constants from `srv/constants/user-roles.js`, e.g. `authorize([USER_ROLES.USER])`. Public routes: `/api/health`, `/api/version`, `/api/auth/login/*` and `/api/dev/*` (registered only in development/test).
- Authentication: the app signs in with Apple or Google, `POST /api/auth/login/<provider>` verifies the ID token and returns a session key; every request carries it as `Authorization: Bearer`. The database stores only its hash (`UserSession`); no cookies, no CSRF, no provider tokens. In development and test a request without `Authorization` runs as the mock user `devUserId` (tests pick a user with the header `x-dev-user-id`, read only with `NODE_ENV=test`); an invalid key is always `401`.
- Error responses always have the shape `{ code, message, fieldErrors? }`. Use the helpers in `srv/server/api-errors.js` and the codes in `srv/constants/api-error-codes.js`. Never hand-roll `{ error: ... }` or plain-text error bodies.
- Input validation failures return `422 VALIDATION_FAILED` with `fieldErrors`.
- Server messages and logs are English. The client maps error codes to German texts.
- The server never writes seed data on start, in no environment. `npm run db:seed` is the only way to load the system exercises and plans; it is idempotent and creates the standard user only if the database has no user. Tests load their own data (`test/data-generator.js`, users in `test/users.json`).
- Backend lint gate: `.eslintrc.gate.js` (max-lines, max-lines-per-function, max-depth, max-statements, complexity, no-console, ...). The `max-lines` rule has a temporary exception for `srv/services/workouts.js` and `plans.js` until Etappe 4–5 split them. Do not add new exceptions.
- Place reusable option arrays (e.g. statuses) and codes in `srv/constants`.
- Database model tests follow `.ai/detail-instructions/db-model-guidance.md`.

## Backend Globals

The following globals are available in backend code without imports:

- `Logger` - logging utility. Usage: `const LOG = new Logger('MODULE_NAME')`
- `env` - environment configuration from `.secrets.json`

## Environment Variables

- When adding environment variables, update `docs/ENV.md`.
- Document the variable name, description and whether it is required for development or production.

## Pre-flight Checklist (MANDATORY)

Before writing any code, you MUST read the applicable guidance:

- Always: follow `PROJECT-SPECIFIC.md`.
- Creating a page or component? MUST read `.ai/detail-instructions/vue-guidance.md`.
- Working in the app `app/` (pages, API client, offline core, native projects)? MUST read `.ai/detail-instructions/app-guidance.md`.
- Creating CRUD endpoints? MUST read `.ai/detail-instructions/crud-operations.md`.
- Writing frontend tests? MUST read `.ai/detail-instructions/frontend-tests-guidance.md`.
- Writing backend tests? MUST read `.ai/detail-instructions/srv-tests-guidance.md`.
- Using icons? MUST check `ui-kit/ai-instructions/icons.md`.
- Using colors? MUST check `ui-kit/ai-instructions/design-tokens.md`.

## Script Usage

- Prefer existing `npm run ...` scripts over one-off command chains.
- Never modify or override `PATH` (no inline `PATH=...`, no `export PATH=...`).
- If `npm`, `npx` or `node` are not found, stop and report the environment problem.
- Never call mocha or `start-server-and-test` directly.
- For backend linting use `npm run lint`; do not run targeted `npx standard` or `npx eslint` commands.
- Do not stop the local database container after tests unless the owner asks.

## Test Commands

- Backend unit and integration tests: `npm run test:ci`.
- Provider tests: `npm run test:provider`. Never run provider tests via `npm run test:ci`.
- Frontend tests (app `app/`): `npm run test:frontend`; for a single spec: `npm run test:frontend -- <spec>`. With coverage thresholds (final verification, CI): `npm run test:frontend:coverage`.
- UI kit tests: `npm run test:ui-kit`.
- Lint: `npm run lint` (backend gate, app and ui-kit).
- For focused runs, temporarily mark the relevant test or describe block with `.only`, run the script, then remove all `.only` markers.
- Run an unfocused full suite only when needed for final verification or when the owner asks.

## Worktrees

- Create a worktree with `wt new <name>` (no options), remove it with `wt remove <name>`. It lands in `/Users/rypl/Documents/SchwarzenTracker-worktrees/<name>` with its own ports, schemas `st_<name>_dev` / `st_<name>_test`, copied `node_modules`, local changes and `.secrets-private.json`.
- Agents may read, write and run commands in `/Users/rypl/Documents/SchwarzenTracker-worktrees` like in this repo.
- Inside a worktree (`.wt.env` exists) run everything that needs ports or the database through `wt` instead of `npm run`: `wt test:ci`, `wt test:provider`, `wt start:local`, `wt db:plan`, `wt db:apply`, ... (`wt print` shows ports and schemas). `npm run test:frontend`, `test:ui-kit` and `lint` run directly.
- The `wt db:*` commands only touch the worktree schemas and are allowed. Only `wt db:refresh:template` (shared template `st_template_dev`) needs the owner.
- Commands and port mapping: `wt-cli/worktree-commands.md`.

## PR and Branches

- PR titles are short and describe the change in at most three words.
- Branch names are short and descriptive.

# Final Review & Target State Guidelines

## Final Review (Simplicity Pass)

Apply this strictly after completion:

- Remove all unnecessary checks, clones, abstractions, wrappers and intermediate steps.
- Remove anything that is not strictly required for the described functionality.
- If a solution consists of more code elements than necessary while a simpler alternative exists, simplify.

## Target State

- Minimum code, maximum clarity.
- No unnecessary safety mechanisms.
- Few files, few functions, no complexity without clear benefit.
- Direct mutation paths are standard when they are functionally appropriate and technically stable.

## Lint

- When you are done, run `npm run lint` and fix any linting errors.
