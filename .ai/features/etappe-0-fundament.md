# Etappe 0 – Fundament

Quelle: `docs/migration-roadmap.md`, Abschnitt „0 Fundament“.

## Scope

Status: fixiert (Phase 3, 2026-12-05)

**Ziel:** Das Backend und die Repo-Infrastruktur auf VELO-Stand bringen, damit alle folgenden Etappen auf einem sauberen, getesteten Fundament mit CI aufsetzen.

**Ergebnis für den Owner:** Schlankes Backend ohne Template-Reste, Schema-Verwaltung über `custom-prisma-handler` statt `prisma/migrations`, einheitlicher Fehlervertrag und API-Präfix, GitHub-Actions-Pipeline auf jedem PR.

**In Scope**
- Toten Code entfernen: `srv/modules/`, `srv/jobs/`, `srv/common/helper.js`, `srv/common/axios.js`, `mockserver/`, `idp/`, `IDP.md`, `input-validation-v2.js`, tote Skripte, wdio-Reste, `prisma/backup-migrations/`, `scripts/deploy-db.sh`, `scripts/migrate-exercise-note-history.js`, `scripts/backfill-*.js`
- Ungenutzte Abhängigkeiten entfernen, Test-Abhängigkeiten nach `devDependencies`
- `custom-prisma-handler/` und `scripts/set-schema.js` aus VELO, `db:*`-Skripte, `prisma/migrations` entfernen, Prisma-Versionen angleichen
- Session-Secret aus der Konfiguration lesen
- Fehlervertrag mit Fehlercodes, ein API-Präfix, `authorize` auf allen Routen, Seed nicht bei jedem Start
- Node 22, Backend-Lint-Regeln aus VELO
- GitHub-Actions-PR-Pipeline: Backend-Tests, Provider-Tests, Frontend-Tests, Lint, Audit, Lizenzprüfung
- Agenten-Doku auf VELO-Stand, Widerspruch Debounce vs. Commit-Events in `CLAUDE.md` auflösen

**Out of Scope**
- Secrets aus dem Git oder Docker-Image nehmen (Owner-Entscheidung 2026-12-05: „lass die einfach wo sie sind“)
- Eingriffe in die Produktiv-Datenbank
- Änderungen am alten `frontend/` (inkl. dessen `package.json`); es darf durch Präfix und Fehlervertrag brechen (Owner: „kannst du kaputt machen“)
- UI Kit, Capacitor, Offline (Etappen 1–2)
- Änderungen in VELO (nur lesen)

**Constraints**
- VELO darf nur gelesen werden (Owner-Freigabe 2026-12-05)
- Freigabe für `prisma/migrations` gilt nur für das Entfernen von Ordner und Skripten
- Keine Abwärtskompatibilität nötig

**Erwartete UI-Auswirkung:** keine neue UI. Altes Frontend darf durch Präfix und Fehlervertrag brechen.

## Codebase Grounding

**Toter Code**
- `srv/modules/file-handler/*` nur über `global.FileHandler` (`srv/server.js:3`), nie genutzt. `srv/modules/documents/helper.js` unreferenziert.
- `srv/jobs/jobs.js` (`srv/server.js:27`), liest nicht existierende Ordner; einziger Nutzer von `toad-scheduler`.
- `srv/common/helper.js`, `srv/common/axios.js` unreferenziert.
- `mockserver/` nur in `c8.exclude` / `standard.ignore`. `idp/` enthält nur `.env`, `.env.example`, `.gitignore`.
- `srv/server/input-validation-v2.js` re-exportiert `input-validation`, genutzt nur in `srv/routes/users.js:1`.
- wdio: 4 `@wdio/*`-devDeps, Skripte `test:local`, `start:ui-tests`, keine Konfig.
- Unreferenzierte Skripte: `scripts/backfill-plan-sets.js`, `scripts/backfill-progress-sets.js`. Stale `c8.exclude`-Pfade.

**Abhängigkeiten (root)**
- Ungenutzt: archiver, aws-sdk, canvas, sharp, morgan, pdf-vue3, querystring, debug, toad-scheduler (nach Job-Entfernung).
- Test-Libs in `dependencies`: c8, chai ^5, chai-http ^5, chai-subset (doppelt mit anderen Majors in devDeps), luxon (nur `test/setup.js`), axios (nur `test/server.js` nach Entfernen von `common/axios.js`).
- `body-parser` direkt required, aber nicht deklariert.
- Prisma: installiert 6.7.0, Skripte pinnen `npx prisma@6.19.2`.
- Frontend: pdf-vue3, vue-loading-overlay ungenutzt; `@vitejs/plugin-vue` nicht deklariert.

**Prisma**
- `prisma/schema.prisma`, `prisma/migrations/` (4 + lock), `prisma/backup-migrations/` (18).
- `prisma migrate` in `db:migrate`, `db:reset`, `db:deploy`, `test`, `test:provider`, `test:ci`, `test:local`, `scripts/deploy-db.sh`.
- Seed läuft bei jedem Start (`srv/server.js` → `dg.init()` → `upsertData`, `seedExercises`, `seedPlans`). Das ist heute der einzige Weg, wie System-Übungen und -Pläne in die Produktion kommen.

**Backend**
- Präfixe gemischt: `/api/exercises|plans|workouts|stats`, aber `/user/locale`, `/user/current`, `/health`, `/dev/*`, `/csrf-token`, `/login`, `/callback`, `/logout`, `/device`, `/version`, `/`.
- VELO hat kein Präfix; Routen hängen an der Wurzel.
- Ohne `authorize`: `GET /api/exercises(/:id)`, `GET /api/plans(/:id)`, `/dev/*`, `/user/current`, `/health`, `/device`, `/version`. `authorize` antwortet `403 'UNAUTHORIZED'` als Text.
- Fehler: keine zentrale Struktur, ~49 deutsche Strings in `srv/services/*` und `srv/server/csrf.js`, sonst leere Bodies oder `{ error }`.
- Session-Secret hart codiert (`'somesecretforlocal'`), CSRF-Secret Fallback `'csrf-secret-for-local-dev'`.

**Tests**: mocha/chai, `test/unit`, `test/integration`, `test/provider` gegen laufenden Server (Port 5010), DB über `.local-development/compose.yml`. Frontend: vitest 4 + msw in `frontend/tests`.

**Lint**: Backend nur `standard`, kein ESLint-Gate. Frontend `frontend/eslint.config.js`.

**Docker**: `node:20-bookworm-slim`, Build-Libs für canvas/sharp, kopiert `.secrets.json` und `schwarzentracker.env` (bleibt laut Owner).

**Agenten-Doku**: `AGENTS.md` und `CLAUDE.md` identische Kopien. Debounce-Regel in beiden sowie `.ai/detail-instructions/vue-guidance.md:366,374`. `ENV.md` liegt unter `docs/ENV.md`.

**VELO-Vorlagen**
- `custom-prisma-handler/db-schema.js` (diff/plan/apply/check/reset über `prisma migrate diff` + `prisma db execute`, Ziele aus `.secrets.json[target].db`), `scripts/set-schema.js`, `db:*`-Skripte.
- Fehlervertrag `srv/server/api-errors.js` + `srv/constants/api-error-codes.js`: `{ code, message, fieldErrors? }`, Codes in UPPER_SNAKE, Meldungen englisch.
- Session-Secret `env.sessionSecret` aus `.secrets.json`. Seed nur in development/test.
- `.eslintrc.gate.js` (max-lines 500, max-lines-per-function 120, max-depth 3, max-statements 35, complexity 15, no-console usw.), `lint:backend = standard --fix && eslint srv --config .eslintrc.gate.js`.
- `.github/workflows/pull-request-qa.yaml`: Jobs backend-tests, provider-tests, frontend-tests, lint, npm-audit, license-check; Node 22; DB über `docker compose` aus npm-Skripten; Helfer `scripts/ci/write-test-summary.js`, `test-report-utils.js`.
- Agenten-Doku: `AGENTS.md` als Hauptdatei; Commit-Events über `business-ui/ai-instructions/saving.md`.

## UI Design & Mockups

Mockup-Wahl: declined (Owner 2026-12-05). N/A – Etappe 0 ändert keine Oberfläche.

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Lösung / Annahme |
|---|---|---|---|---|---|
| 1 | Quellen | Darf VELO gelesen werden? | blocking | answered | Ja, nur lesen |
| 2 | Secrets | Secrets aus Git nehmen / Historie bereinigen? | blocking | answered | Nein, bleiben wo sie sind |
| 3 | CI | Plattform und Umfang | blocking | answered | GitHub Actions inkl. Frontend-Tests-Job |
| 4 | Kompatibilität | Darf altes `frontend/` brechen? | blocking | answered | Ja |
| 5 | Migrationen | Umfang der Freigabe | blocking | answered | Nur Ordner und Skripte entfernen, DB-Probleme an Owner |
| 6 | API-Vertrag | Ein Präfix: alles unter `/api` oder wie VELO ohne Präfix? | blocking | answered | Alle JSON-Routen unter `/api`, `/login`, `/callback`, `/logout` bleiben an der Wurzel |
| 7 | Daten | Wie kommen System-Übungen/-Pläne in Produktion, wenn der Seed nicht mehr beim Start läuft? | blocking | answered | Start-Seed nur in development/test, Produktion manuell über idempotentes `npm run db:seed` |
| 8 | Migrationen | Auch `prisma/backup-migrations/`, `scripts/deploy-db.sh`, `scripts/migrate-exercise-note-history.js`, `scripts/backfill-*.js` entfernen? | blocking | answered | Alles entfernen |
| 9 | Toter Code | `idp/` enthält eine lokale, nicht versionierte `.env`. Löschen? `IDP.md` behalten? | blocking | answered | `idp/` und `IDP.md` löschen, es kommt ein anderer IDP |
| 10 | Agenten-Doku | Leserecht für VELO und Svenja in `AGENTS.md` dauerhaft festhalten? | blocking | answered | Ja, nur lesen, nur diese beiden Pfade |
| 11 | UI | Mockup erstellen? | non-blocking | answered | Kein Mockup |
| 12 | Prisma | Version | non-blocking | assumed | Überholt durch ND1: `prisma` und `@prisma/client` 7.10.1, Skripte nutzen lokale Installation |
| 13 | Secrets | Session- und CSRF-Secret | non-blocking | assumed | `sessionSecret` und `csrfSecret` je Umgebung in `.secrets.json`, Produktion über `.secrets-private.json`; harte Fallbacks entfallen |
| 14 | Berechtigung | Welche Routen bleiben ohne `authorize`? | non-blocking | assumed | Öffentlich bleiben nur `/health`, `/version`, `/device`, `/csrf-token`, OIDC-Routen und `/dev/*` (nur in development/test registriert) |
| 15 | Fehlervertrag | Form | non-blocking | assumed | VELO-Vertrag `{ code, message, fieldErrors? }`, englische Meldungen; auch `authorize` und CSRF liefern ihn |
| 16 | Lint | Bestehender Code verletzt evtl. das Gate | non-blocking | assumed | Verstöße in `srv/` werden behoben; ist der Umbau größer als erwartet, kommt der Punkt auf „Needs Decision“ |
| 17 | CI | Altes Frontend in Lint/Test-Jobs, Audit-Funde | non-blocking | assumed | Frontend-Jobs laufen vorerst gegen `frontend/`; Audit-Funde werden per Update ohne Major-Sprung behoben, sonst „Needs Decision“ |
| 18 | Agenten-Doku | Debounce-Regel | non-blocking | assumed | `AGENTS.md` wird Hauptdatei, `CLAUDE.md` verweist darauf; Debounce-Regel wird durch Commit-Events ersetzt, Details folgen mit dem UI Kit in Etappe 1 |
| 19 | Datenbanken | Umstellung bestehender DBs | non-blocking | assumed | Ich wende den Handler nur auf das Test-Schema an. Entwicklungs- und Produktiv-DB stellst Du selbst um (enthalten noch `_prisma_migrations`) |
| 21 | Fehlervertrag | Fachliche Spezialcodes | non-blocking | assumed | Generische Codes; eigener Code nur, wenn derselbe Status im Client unterschiedlich behandelt werden muss |
| 22 | Lint | Gate `max-lines: 500` trifft `workouts.js` (1017), `plans.js` (668), `exercises.js` (568) | blocking | answered | Befristete Ausnahme nur für `max-lines` in genau diesen drei Dateien (Override in `.eslintrc.gate.js`), wird in Etappe 3/4/5 entfernt; alle anderen Gate-Regeln gelten |
| 23 | Seed | `db:seed` legt auch die Dev-Nutzer aus `structuredata/user.json` (Standard, Admin) in Produktion an | non-blocking | assumed | Dev-Nutzer nur in development/test; `db:seed` legt nur System-Übungen und -Pläne an (Fix-Phase) |
| 20 | Deployment | Docker- und Release-Skripte | non-blocking | assumed | Bleiben, nur Node 22 und ohne canvas/sharp-Build-Libs; `ecr:login` bleibt bis zur Deployment-Entscheidung |

## Technical Plan

**Freigabe:** Owner 2026-12-05. Branch `etappe-0`.

**Sizing:** Complex – mehrere Schichten (Server, Tests, Tooling, CI, Doku), geänderter API-Vertrag, Paketstruktur. Vorgehen nach `multi-agent-usage`.

### Contract

**Routen** (alle JSON-Routen unter `/api`)
| Neu | Alt |
|---|---|
| `/api/exercises…`, `/api/plans…`, `/api/workouts…`, `/api/stats…` | unverändert |
| `PATCH /api/user/locale`, `GET /api/user/current` | `/user/locale`, `/user/current` |
| `GET /api/health`, `GET /api/version`, `GET /api/device`, `GET /api/csrf-token` | ohne Präfix |
| `/api/dev/*` (nur development/test) | `/dev/*` |
| `/login`, `/callback`, `/logout` | bleiben an der Wurzel |
| `GET /shutdown` (nur test) | bleibt |
| `GET /` (leere 200) | entfällt; Produktion liefert die SPA über `production.js` |

**Öffentlich (ohne Login/`authorize`):** `/api/health`, `/api/version`, `/api/device`, `/api/csrf-token`, `/login`, `/callback`, `/logout`, `/api/dev/*` (nur in development/test registriert). Alle anderen Routen: `authorize([USER_ROLES.USER])` bzw. bestehende Rollen; Rollen als Konstanten.

**Fehlervertrag:** Body immer `{ code, message, fieldErrors? }`, `message` englisch.
- Helfer `srv/server/api-errors.js`: `sendApiError(res, status, code, message, details)`, `sendValidationError(res, fieldErrors)` → 422 `VALIDATION_FAILED`, `sendInvalidRequestError(res, message)` → 400 `INVALID_REQUEST`, `sendAuthenticationRequiredError(res)` → 401 `AUTHENTICATION_REQUIRED`, `sendForbiddenError(res, message)` → 403 `FORBIDDEN`, `sendNotFoundError(res, message)` → 404 `NOT_FOUND`, `sendConflictError(res, message)` → 409 `CONFLICT`.
- Codes `srv/constants/api-error-codes.js`: `API_ERROR_CODES` (AUTHENTICATION_REQUIRED, FORBIDDEN, NOT_FOUND, INVALID_REQUEST, VALIDATION_FAILED, CONFLICT, CSRF_TOKEN_INVALID, RATE_LIMITED, INTERNAL_ERROR), `FIELD_ERROR_CODES` (REQUIRED, INVALID_TYPE, TOO_LONG, TOO_SHORT, OUT_OF_RANGE, INVALID_OPTION, DUPLICATE_VALUE).
- `authorize` → 403 `FORBIDDEN`, fehlender Login → 401 `AUTHENTICATION_REQUIRED`, CSRF → 403 `CSRF_TOKEN_INVALID`, Rate-Limit → 429 `RATE_LIMITED`, unerwartete Fehler → 500 `INTERNAL_ERROR`.
- Bestehende Statuscodes bleiben, nur Eingabevalidierung wechselt auf 422. Fachliche Spezialcodes nur, wenn derselbe Status im Client unterschiedlich behandelt werden muss (siehe #21).

**Konfiguration:** `.secrets.json` bekommt je Umgebung `sessionSecret` und `csrfSecret`; Produktion überschreibt über `.secrets-private.json` (`SESSIONSECRET`, `CSRFSECRET` in `set-private-secrets.js`), dokumentiert in `docs/ENV.md`.

**Seed:** `dg.init()` (Dev-Nutzer, System-Übungen, -Pläne) nur bei `NODE_ENV` development/test. `npm run db:seed` führt nur `seedExercises`, `seedPlans` idempotent aus (#23).

**Skripte (root `package.json`)**
- `db:init`, `db:diff`, `db:plan`, `db:apply`, `db:apply:test`, `db:reset`, `db:reset:test`, `db:check`, `db:view`, `db:start-local`, `db:stop`, `db:seed`, `set:schema` wie VELO.
- `test`, `test:provider`, `test:ci`, `test:ci:github`, `test:provider:github`, `test:frontend`, `test:frontend:github` mit `db:reset:test` statt `migrate`.
- `lint` = `lint:backend` (`standard --fix` + ESLint-Gate) + `lint:frontend`; `audit` = `npm audit --omit=dev`; `license:check` wie VELO.

### Arbeitspakete

| Paket | Agent | Modus | Startbedingung |
|---|---|---|---|
| WP1 Aufräumen & Tooling | Agent A | sequenziell | Freigabe |
| WP2 Server-Kern & Test-Infrastruktur | Agent B | sequenziell | WP1 fertig |
| WP3 Übungen | Agent C | parallel | WP2 fertig |
| WP4 Pläne | Agent D | parallel | WP2 fertig |
| WP5 Workouts & Statistiken | Agent E | parallel | WP2 fertig |
| WP6 CI-Pipeline | Agent F | parallel | WP1 fertig |
| WP7 Agenten-Doku | Agent G | parallel | WP1 fertig |
| WP8 Prisma 7 (Scope-Erweiterung ND1) | Agent H | sequenziell | WP2 fertig |

**WP8 Prisma 7 (Agent H)** – `prisma`/`@prisma/client` 7.10.1, `@prisma/adapter-pg` + `pg`, `prisma.config.js` (URL aus `DATABASE_URL`), Generator `prisma-client-js` (CommonJS), `binaryTargets` und Datasource-`url` entfernt, `srv/data/prisma.js` mit `PrismaPg`, `custom-prisma-handler` auf neue CLI-Flags (`--from-config-datasource`, `--to-schema`, `db execute` über `DATABASE_URL`). Override `effect` ^3.22.6, weil `@prisma/config@7.10.1` die anfällige 3.20.0 fest pinnt und `npm audit --omit=dev` sie über den optionalen Peer `prisma` mitzählt (R-7). Abnahme: Audit 0, Tests grün.

Testläufe teilen sich Port 5010 und die Test-DB: WP3–5 laufen parallel ohne Testlauf, danach führt ein Integrations-Agent `test:ci`/`test:provider` aus und passt Domänentests an.

**WP1 Aufräumen & Tooling (Agent A)**
- Löschen: `srv/modules/`, `srv/jobs/`, `srv/common/helper.js`, `srv/common/axios.js`, `srv/server/input-validation-v2.js` (Import in `srv/routes/users.js` umstellen), `mockserver/`, `idp/`, `IDP.md`, `prisma/migrations/`, `prisma/backup-migrations/`, `scripts/deploy-db.sh`, `scripts/migrate-exercise-note-history.js`, `scripts/backfill-*.js`, wdio-Skripte. In `srv/server.js` nur die Zeilen für `FileHandler` und `jobs` entfernen.
- `custom-prisma-handler/` aus VELO kopieren, `scripts/set-schema.js` angleichen, `.eslintrc.gate.js` aus VELO.
- Root-`package.json`: Abhängigkeiten bereinigen (archiver, aws-sdk, canvas, sharp, morgan, pdf-vue3, querystring, debug, toad-scheduler raus; c8, chai, chai-http, chai-subset, luxon, axios nach devDependencies, Majors vereinheitlichen; `body-parser` deklarieren; `prisma` und `@prisma/client` 6.19.2; `license-checker` dazu), alle Skripte aus dem Contract, `c8.exclude` und `standard.ignore` bereinigen, `engines.node` `>=22`.
- `Dockerfile`: `node:22-bookworm-slim`, Build-Libs für canvas/sharp raus. `.local-development/compose.yml` bleibt.
- Write-Scope: genannte Dateien, `package.json`, `package-lock.json`, `Dockerfile`, `.eslintrc.gate.js`, `custom-prisma-handler/`, `scripts/`.
- Detail Instructions: `AGENTS.md`, `PROJECT-SPECIFIC.md`.
- Abnahme: `npm install` läuft, `npm run db:reset:test` läuft, Server startet.

**WP2 Server-Kern & Test-Infrastruktur (Agent B)**
- Neu: `srv/server/api-errors.js`, `srv/constants/api-error-codes.js`, `srv/constants/user-roles.js`.
- Anpassen: `srv/server.js` (Präfix, Inline-Routen nach `srv/routes/` verschieben, Seed nur dev/test), `srv/routes/users.js`, `health.js`, `dev.js` (Präfix, `authorize`), `srv/services/users.js`, `dev.js`, `srv/server/authentication/*` (Session-Secret, öffentliche Pfade, `authorize`-Fehler), `csrf.js`, `rate-limit.js`, `input-validation.js` (422 + `fieldErrors`), `srv/data/data-generator.js`, `scripts/seed-database.js`, `scripts/set-private-secrets.js`, `.secrets.json` (nur `sessionSecret`/`csrfSecret`), `docs/ENV.md`.
- Tests: `test/server.js`, `test/setup.js`, `test/integration/health.js`, `user-locale.js`, `dev-auth.js`, `test/unit/input-validation.js`, neue Tests für Fehlervertrag, öffentliche Routen und 401/403.
- Gate-Verstöße in diesen Dateien beheben.
- Detail Instructions: `AGENTS.md`, `PROJECT-SPECIFIC.md`, `.ai/detail-instructions/crud-operations.md`, `.ai/detail-instructions/srv-tests-guidance.md`.
- Verboten: `srv/services/exercises|plans|workouts|stats.js` und deren Routen/Tests.
- Abnahme: eigene Tests grün, Helfer-Signaturen wie im Contract.

**WP3 Übungen (Agent C)** – `srv/services/exercises.js`, `srv/routes/exercises.js`, `test/unit/exercises.js`, `test/integration/exercises.js`, `test/provider/exercises.js` + `matchers/`. Fehler auf Contract umstellen, `authorize` auf GET-Routen, Tests auf Codes statt Texte, Gate-Verstöße beheben. Detail Instructions wie WP2. Abnahme: Übungs-Tests grün.

**WP4 Pläne (Agent D)** – `srv/services/plans.js`, `srv/routes/plans.js`, `test/unit/plans.js`, `test/integration/plans.js`. Inhalt wie WP3.

**WP5 Workouts & Statistiken (Agent E)** – `srv/services/workouts.js`, `stats.js`, `srv/routes/workouts.js`, `stats.js`, `test/integration/workouts.js`. Inhalt wie WP3. Statistik-Tests bleiben Etappe 6.

**WP6 CI-Pipeline (Agent F)** – `.github/workflows/pull-request-qa.yaml` nach VELO (Jobs backend-tests, provider-tests, frontend-tests, lint, npm-audit, license-check; Node 22; DB über `docker compose`), `scripts/ci/write-test-summary.js`, `test-report-utils.js`. Frontend-Jobs vorerst gegen `frontend/`. Audit-Funde per Update ohne Major-Sprung beheben (nur `package.json`/Lockfile nach Absprache mit WP1-Ergebnis), sonst „Needs Decision“. Abnahme: Workflow läuft auf dem PR.

**WP7 Agenten-Doku (Agent G)** – `AGENTS.md` als Hauptdatei auf VELO-Struktur (Script Usage, Test Commands, `db:*`, Präfix, Fehlervertrag, Leserecht VELO und Svenja nur lesend, Commit-Events statt Debounce mit Verweis auf Etappe 1), `CLAUDE.md` verweist nur auf `AGENTS.md`, `.ai/detail-instructions/vue-guidance.md` (Debounce-Stellen), `.ai/detail-instructions/srv-tests-guidance.md` und `crud-operations.md` (Fehlervertrag, Präfix), Verweis auf `docs/ENV.md` korrigieren.

### Verifikation und Review (Pflichtschritte)
1. **Verification Agent:** `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:frontend`, `npm run audit`, `npm run license:check`; `rg` nach `prisma migrate`, `/user/`, deutschen Fehlertexten in `srv/`.
2. **Review Agent:** Abgleich mit Contract und Scope.
3. **PR Review Agent:** `pr-review`-Skill, Findings in Abschnitt „Findings“ dieser Datei.
4. **Findings Validation Agent:** frischer Kontext, `valid` / `rejected` / `needs regrouping`.
5. **Issue Fix Planning + Fix Agents:** nur für validierte Findings, disjunkte Write-Scopes.
6. **Final Verification Agent:** Befehle aus Schritt 1 erneut.
7. Roadmap aktualisieren (Status Etappe 0, Entscheidungen: API-Präfix, Seed, IDP wird ersetzt), PR öffnen, CI auf dem PR prüfen.

## Definition of Done

- In-Scope → Pakete: toter Code, Abhängigkeiten, Handler, Node 22 → WP1; Session-Secret, Präfix, `authorize`, Seed, Fehlervertrag Kern → WP2; Fehlervertrag Fachlogik → WP3–5; Pipeline → WP6; Agenten-Doku → WP7; Backend-Gate → WP1 (Konfig) + WP2–5 (Verstöße).
- Kein `prisma migrate` mehr in Skripten; Backend-Tests laufen grün über `db:reset:test`.
- Keine deutschen Fehlertexte in `srv/`; alle Fehlerantworten im Contract-Format.
- Jede Route außer den öffentlichen hat `authorize`.
- Tests: Backend-Integration (Fehlervertrag, 401/403, Präfix, Seed nur dev/test) und Provider grün; Frontend-Tests laufen in der Pipeline.
- `npm run lint`, `audit`, `license:check` grün; Workflow läuft auf dem PR.
- Unverändert: Fachverhalten der Endpunkte (außer Fehlerformat und Präfix), Datenmodell, altes `frontend/`, Secrets-Ablage.
- Annahmen #12–#21 dem Owner vor Freigabe gezeigt.
- Ausnahme (R-6): „Seed nur dev/test“ wird nicht automatisch getestet (bräuchte einen zweiten Server im Produktionsmodus); die Bedingung ist eine Zeile in `srv/server.js`.

## Findings

**PR Review** (pr-review-Skill, Snapshot: Working Tree `etappe-0` vs. HEAD, 2026-12-05)

| ID | Krit. | Datei | Beschreibung | Empfehlung | Validierung |
|---|---|---|---|---|---|
| P-1 | medium | `srv/server/api-errors.js:32`, Services | Ungültige Enum-Werte in Query/Body und fehlende `description` führen seit `next(e)` zu 500 statt 400/422 | Enum-Prüfung an der Grenze → 422 `INVALID_OPTION`, `description` Pflicht oder Default, Tests | valid → PKG-A |
| P-2 | medium | `.secrets.json:24-25`, `scripts/set-private-secrets.js` | Produktions-Secrets fallen still auf bekannten Platzhalter zurück | Fail-fast beim Start in Produktion | valid → PKG-C |
| P-3 | medium | `custom-prisma-handler/db-schema.js` `runReset` | `db:reset` mischt `.secrets-private.json` ein und droppt ohne Rückfrage – kann Produktiv-DB treffen | Private Secrets bei reset nicht mischen bzw. nur lokale Hosts, `--force` | valid → PKG-C (Handler). Gleiches Mischen in `enviroment.js` bleibt laut Owner 2026-12-05 |
| P-4 | medium | `srv/services/workouts.js`, `test/integration/workouts.js` | Split-Day-Anlage, start-options und Progress-Sync nach complete ungetestet | Gezielte Integrationstests | valid (enger) → PKG-F |
| P-5 | low | `srv/data/seed/*.js`, `scripts/seed-database.js` | Seed-Fehler werden verschluckt, `db:seed` endet mit 0 | Seed-Funktionen werfen lassen | valid → PKG-D |
| P-6 | low | `package.json` `lint:backend`, Workflow | CI-Lint nutzt `standard --fix` und scheitert nie an fixbaren Verstößen | Nicht-fixende Variante in CI | valid → PKG-C |
| P-7 | low | `srv/server/api-errors.js:32-37` | Body-Parser-Clientfehler (413/415) werden 500 | `err.expose && err.status < 500` als Clientfehler | valid → PKG-B |
| P-8 | low | `srv/services/plans.js:518` | Reorder ignoriert fremde/unbekannte IDs still, kein Test | Count prüfen, 404/422, Test | valid, Etappe 4 |
| P-9 | low | `srv/services/dev.js`, `dev-auth.js`; Access-Helper | Doppelter Default-Dev-User; zwei Helper-Stile | `DEFAULT_DEV_USER` teilen; Stil in Etappe 3–5 vereinheitlichen | valid → PKG-E (Helper-Stil Etappe 3–5) |

## Needs Decision

| # | Blockiert | Warum | Geparkt | Optionen |
|---|---|---|---|---|
| ND1 | `npm run audit` grün | 4 high via `prisma@6.19.2` → `@prisma/config` (deepmerge-ts 7, effect 3.18); `npm audit fix` ohne Major behebt sie nicht | Audit-Job rot | **Entschieden 2026-12-05: Prisma 7** (Scope-Erweiterung, Paket WP8) |
| ND2 | Frontend-Tests-Job grün | Altes `frontend/` hat 2 fehlschlagende Tests + 5 unbehandelte Network-Errors; `frontend/` darf nicht verändert werden | Frontend-Job rot | **Entschieden 2026-12-05: nicht blockierend** (`continue-on-error` bis Etappe 2) |

**Plan-Review** (Snapshot wie oben)

| ID | Krit. | Datei | Beschreibung | Empfehlung | Validierung |
|---|---|---|---|---|---|
| R-1 | medium | `set-private-secrets.js`, `.secrets.json` | = P-2 | Fail-fast | Duplikat P-2 |
| R-2 | low-med | `srv/data/seed/*` | = P-5 | Seed werfen lassen | Duplikat P-5 |
| R-3 | low-med | `docs/migration-roadmap.md` | Roadmap widerspricht Owner-Entscheidung zu Secrets, Status fehlt | Roadmap aktualisieren | valid → PKG-G |
| R-4 | low | dieses Dokument #12, WP8 | Register für Prisma 7 veraltet, WP8 ohne Beschreibung | nachtragen | valid → PKG-G |
| R-5 | low | `srv/static/*` | Unreferenzierte Template-Reste | löschen | valid → PKG-E |
| R-6 | low | `test/integration/api-contract.js` | Kein Test für Seed nur dev/test | Test oder DoD-Ausnahme | Lücke akzeptiert (DoD-Ausnahme) |
| R-7 | low | `package.json` overrides | `effect`-Override evtl. unnötig (devOptional) | prüfen, entfernen oder begründen | rejected, Override nötig |
| R-8 | low | `package.json` c8/standard | Veraltete Einträge (`oauth.js`, `Logger.js`, `syncOrchestrator`) | bereinigen | valid → PKG-C |
| R-9 | low | `oidc.js`, Routen | Nur-Admin-Nutzer bekommen 403 auf Lese-Routen | prüfen, ob Admins immer `user` tragen | Owner 2026-12-05: so lassen, Login wird in Etappe 2 neu gebaut |
| R-10 | low | `plans.js:377` | Unbekannte `exerciseId` jetzt 422 statt 400 | akzeptieren | rejected (akzeptiert) |
| R-11 | low | `lint:backend` | = P-6 | `lint:check` in CI | Duplikat P-6 |
| R-12 | low | `AGENTS.md`, `PROJECT-SPECIFIC.md`, `srv-tests-guidance.md`, `start:local` | Doku-Widersprüche, `start:local` ohne generate | angleichen | teilweise: `start:local` → PKG-C, Rest Etappe 1 |
| R-13 | info | CI/Prisma | Kette stimmig; keine `.dockerignore` (vorbestehend) | – | – |

## Hinweise für spätere Etappen

- Etappe 4: `updatePlanExercise` löscht bei PATCH ohne `sets` alle geplanten Sätze (`buildPlanSetsData(undefined)` nach `deleteMany`).
- Etappe 4: `test/unit/plans.js` testet eine kopierte `calculatePlanDuration`, nicht die echte Funktion.
- WP4 hat in `reorderExercises` eine fehlende Eigentümer-Einschränkung behoben (fremde Plan-Übungen waren umsortierbar).
- Etappe 4: `reorderExercises` ignoriert unbekannte/fremde IDs still und validiert `order` nicht – Elementschema + Count-Prüfung (P-8).
- Etappe 1: `PROJECT-SPECIFIC.md` verweist für neue Seiten auf das alte `start-welcome.vue` (R-12).
- Etappe 5/6: `workouts.js` und `stats.js` haben eigene Listen für Tagestypen und Muskelgruppen, auf `srv/constants/exercise-options.js` umstellen.
- Etappe 3: Detailseite zeigt „Variante hinzufügen“ auch bei System-Übungen, das Backend lehnt mit 403 ab.

## Offene Punkte für die Fix-Phase

- F-A: Unerwartete Fehler uneinheitlich: WP3 (Übungen) sendet im catch 400 `INVALID_REQUEST`, WP4 (Pläne) ruft `next(e)` → 500 `INTERNAL_ERROR`. Einheitlich `next(e)`.
- F-B: In `srv/services/exercises.js` (`buildExerciseWhere`, `getExercise`) überflüssige Login-Prüfungen seit `authorize` auf GET.
- F-C: `db:seed` legt Dev-Nutzer nur in development/test an (#23).
- F-D: Lizenzprüfung `elkjs` (EPL-2.0) – **Owner 2026-12-05: EPL-2.0 generell erlaubt**, umgesetzt in `license:check`.
