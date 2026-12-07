# Etappe 2 – App-Gerüst und Offline-Kern

Status: Umgesetzt, reviewt und verifiziert (2026-12-05).
Branch: `etappe-0` (alle Etappen in einem PR)

## Scope

### Feature Goal

Eine lauffähige Capacitor-App (iOS, Android, Web zum Entwickeln) als Grundlage für alle Domänen-Etappen: App-Rahmen aus dem UI Kit, API-Client, Login über die bestehende Dev-Auth und ein Offline-Kern, auf dem ab Etappe 3 jede Domäne aufsetzt.

### User Outcome

- Die App startet auf Simulator, Emulator und Gerät (der Browser dient nur dem Vite-Dev-Server und Build, ohne SQLite läuft die App dort nicht), der Nutzer meldet sich über die Dev-Auth an und sieht die leere App-Hülle mit unterer Glas-Pille.
- Die App zeigt an, ob sie online ist, und funktioniert ohne Netz weiter.
- Für Entwickler: ein Offline-Kern (SQLite, Migrationen, Sync, Outbox), den Etappe 3 für Übungen nur noch befüllt.

### In Scope (vorläufig)

- Neues App-Projekt nach Svenja-Aufbau: reines Vite, Quasar als Plugin, Capacitor mit iOS- und Android-Projekt
- Einbindung von `@schwarzentracker/ui-kit` (Plugin, Styles, Icons)
- Frame mit Safe-Areas, untere Glas-Pille mit den Hauptbereichen (Platzhalterseiten), Seiten-Wrapper
- Router mit Platzhalterseiten für Training, Pläne, Historie, Statistik, Profil
- API-Client: Basis-URL je Umgebung, Vertrags-Header, zentrale Fehler- und 401-Behandlung, Fehlercode → deutscher/englischer Text
- Login über die bestehende Dev-Auth (Auswahl eines Dev-Nutzers), Abmelden
- Offline-Kern: SQLite mit Migrationen, Outbox, Sync-Ablauf (Pull/Push), Verbindungsstatus, Konfliktregel „Gerät gewinnt“
- Backend-Anpassungen, soweit der Offline-Kern sie generisch braucht (z. B. Vertrags-Header-Prüfung, CORS/Session für die App)
- i18n Deutsch und Englisch
- Tests (Vitest, MSW) und CI-Jobs für Web- und Native-Build, Frontend-Job blockierend

### Out of Scope (vorläufig)

- Fachliche Domänen (Übungen ab Etappe 3 usw.); der Offline-Kern wird ohne Domänen-Tabellen gebaut oder nur mit einer Test-Tabelle
- Echter Login mit neuem IDP (PKCE, sicherer Token-Speicher) – später
- Store-Veröffentlichung, Signing, Deployment
- Änderungen am alten `frontend/`

### Assumed Constraints

- Neue UI ausschließlich aus dem UI Kit; fehlende Bausteine zuerst ins Kit
- Gerät gewinnt bei Konflikten (Owner 2026-12-05)
- Keine Abwärtskompatibilität nötig, Bestandsdaten werden in Etappe 7 migriert

### Expected UI Impact

- ja: App-Rahmen, Glas-Pille, Login-Seite (Dev-Nutzer-Auswahl), Platzhalterseiten, Offline-Hinweis

## Codebase Grounding

### Integration Points

- App (neu): kein App-Projekt vorhanden. Altes `frontend/` (Quasar CLI) nur Nachschlagewerk, Routen dort: `/exercises`, `/plans`, `/workouts`, Historie, Statistik, `/dev`, `/login`.
- UI Kit: `ui-kit/` als `file:../ui-kit`, Einbindung laut `ui-kit/ai-instructions/init.md` (Quasar mit Dark, mdi-v7, Kit-Styles nach Quasar-CSS, `createUiKit({ locale })`). Vorhanden: `UiNavPill` (untere Glas-Navigation, wird vom App-Rahmen positioniert), `UiSideMenu`, `UiPageHeader`, `UiStatusBadge`, `UiNoticeBanner`, `UiEmptyState`. Es fehlen App-Rahmen und Seiten-Wrapper.
- Speichern: `useFieldPatch({ model, patch, ... })` mit injiziertem `patch` – hier hängt die Outbox ein.
- API: alle Routen unter `/api` (`srv/routes/*.js`, automatisch geladen). `GET /api/version`, `GET /api/device` existieren. Kein Vertrags-Header, keine Sync- oder Bulk-Endpunkte.
- Auth (dev/test): `srv/server/authentication/dev-auth.js` meldet jede Anfrage als Session-Dev-Nutzer an, Standard ist Nutzer 1. Auswahl über `POST /api/dev/config { userId, roles }`, Liste über `GET /api/dev/users`. Kein Dev-Logout. Session-Cookie `st.sid`, `sameSite: lax`, MemoryStore. CSRF nur in Produktion.
- CORS (`srv/server/headers.js`): Whitelist nach Hostname, dev `localhost` – `capacitor://localhost` passt. `allowedHeaders` ohne Vertrags-Header.
- Persistenz: IDs fast überall String-cuid (User: Int), `updatedAt` auf veränderlichen Modellen, kein `deletedAt`, harte Deletes.
- CI: `.github/workflows/pull-request-qa.yaml`, Jobs backend-tests, provider-tests, frontend-tests (nicht blockierend, Kommentar „ab Etappe 2 Fail-Step“), ui-kit-tests, lint, npm-audit, license-check. Node 22.

### Vorlage Svenja (`frontend/mobile/`)

- Capacitor 8.6 (`@capacitor/app`, `keyboard`, `network`, `@capacitor-community/sqlite` 8.1), reines Vite mit `@quasar/vite-plugin`, Hash-Router, keine Boot-Dateien. iOS mit SPM (iOS 15+, Xcode 26), Android minSdk 24 / SDK 36, JDK 21. Native Projekte eingecheckt.
- `MOBILE_API_URL` zur Build-Zeit; Simulator/Emulator nutzen `localhost` (Android über `adb reverse`). `CAP_SERVER_URL` für Live-Reload.
- API-Client: axios mit `withCredentials` und `X-App-Contract: 1`. Server: fehlend → 400, nicht unterstützt → 426.
- Offline: SQLite mit append-only Migrationsliste, Outbox (`seq`, `kind`, `payload`, `state pending|failed`, Patch-Merge pro Datensatz, `registerSender`), Sync bei Start/Reconnect/Resume/nach Schreiben, Verbindungsstatus über `@capacitor/network`. Kein globaler Pull: Seiten zeigen gespeicherte Daten und laden die Serverseite nach. Client-UUIDs, idempotente Creates.
- Konflikte: Felder mit offenen Outbox-Einträgen behalten den lokalen Wert; Zeilen mit Outbox-Einträgen werden vom Server nicht überschrieben.
- Tests: Vitest, SQLite-Fake über `node:sqlite` (Node 22), Fakes für Network und App, MSW-Handler aus Vertragsbeispielen.
- Kein i18n, keine Browser-SQLite, kein Login-Flow.
- Nicht übernehmen: App-ID/Name, Domänen-Code, `wt`-Tooling, BRALE-Tokens, offene CORS-Reflexion.

### Existing Patterns To Follow

- Kit-Einbindung `ui-kit/ai-instructions/init.md`, Seitenregeln `.ai/detail-instructions/vue-guidance.md`, Tests `.ai/detail-instructions/frontend-tests-guidance.md` (Pfade auf neue App anpassen).
- Fehlervertrag `{ code, message, fieldErrors? }`, `srv/server/api-errors.js`, `srv/constants/api-error-codes.js`.

### Relevant Constraints

- Neue UI nur aus dem Kit, fehlende Bausteine zuerst ins Kit (Komponente, Spec, Playground).
- Keine Server-Texte anzeigen; Codes → feste Texte (de/en, „Du“).
- `vue-guidance.md`: Create per Sheet mit POST ohne ID – passt nicht zu Client-IDs offline, muss in der Doku angepasst werden.
- Es gibt keine `mobile-instructions.md`.

### Initial Risk / Gap Signals

- Dev-Auth fällt immer auf Nutzer 1 zurück → 401-Behandlung ist lokal nicht erlebbar.
- Cookie `sameSite: lax` funktioniert nur, solange die API für die WebView `localhost` ist (Simulator, Emulator mit `adb reverse`). Echtes Gerät im WLAN geht damit nicht.
- Offline-Strategie für „ganze App offline inkl. Statistik“ braucht mehr als Svenjas Seiten-Cache.

### UI Grounding

- UI-01 App-Rahmen: Safe-Areas, Kopfzeile mit Verbindungsstatus, untere Glas-Pille, Platzhalterseite – Phone, dunkel und hell, Nutzer angemeldet.
- UI-02 Dev-Anmeldung: Liste der Dev-Nutzer – Phone, nicht angemeldet.
- UI-03 Offline-Zustand: Hinweis in der Kopfzeile, Platzhalterseite ohne Netz.

## UI Design & Mockups

Entscheidung: `declined` (Owner 2026-12-05, Register #6). Das Gerüst setzt freigegebene Kit-Bausteine zusammen; Anforderungen stehen in UI-01 bis UI-03 und im Technischen Plan.

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Lösung / Annahme |
|---|---|---|---|---|---|
| 1 | Datenmodell / Sync | Offline-Strategie: vollständige Kopie der Nutzerdaten auf dem Gerät (Pull pro Domäne) oder Svenja-Muster (Seiten-Cache, nur Gesehenes offline)? | blocking | answered | Owner 2026-12-05: vollständige Kopie, pro Domäne kompletter Snapshot-Pull (Datenmenge klein), kein `deletedAt` nötig |
| 2 | Datenmodell / API | IDs für neue Datensätze erzeugt das Gerät (UUID), Creates sind idempotent – Konvention ab Etappe 3? | blocking | answered | Owner 2026-12-05: ja, wie Svenja |
| 3 | Projekt | Ort der App: neuer Ordner `app/` im Root (eigenes Paket wie `ui-kit/`) oder `frontend/mobile/`? | blocking | answered | Owner 2026-12-05: `app/` |
| 4 | Projekt | App-ID und App-Name für iOS/Android | blocking | answered | Owner 2026-12-05: `com.schwarzentracker.app`, „SchwarzenTracker“ |
| 5 | UI | Einträge der unteren Glas-Pille | blocking | answered | Owner 2026-12-05: Training, Pläne, Übungen, Statistik; Historie unter Training, Profil im Seitenmenü |
| 6 | UI | Mockups für Etappe 2? | non-blocking | assumed | nein, nur Zusammenbau freigegebener Kit-Bausteine |
| 7 | Kit | App-Rahmen und Seiten-Wrapper als Kit-Bausteine (`UiAppFrame`, `UiAppPage`, Verbindungsstatus) | non-blocking | assumed | ja, Kit-Kandidat-Regel |
| 8 | Auth | Dev-Anmeldung: Seite mit Dev-Nutzer-Liste, Session-Cookie wie heute; neuer `POST /api/dev/logout`; Dev-Auth meldet nur noch an, wenn ein Nutzer gewählt ist (sonst 401), damit die 401-Behandlung testbar ist | non-blocking | assumed | wie beschrieben |
| 9 | Mobile | Entwicklung nur auf Simulator/Emulator (`localhost`, Android `adb reverse`), echtes Gerät im WLAN vorerst nicht unterstützt | non-blocking | assumed | wie in der Frage beschrieben |
| 10 | Mobile | Browser-Entwicklung ohne echte SQLite (kein jeep-sqlite); Web-Build nur für CI und Tests | non-blocking | assumed | wie in der Frage beschrieben |
| 11 | API | Vertrags-Header `X-App-Contract: 1` Pflicht auf allen `/api`-Routen außer öffentlichen; fehlend 400, veraltet 426 mit Code; App zeigt „Bitte aktualisiere die App“ | non-blocking | assumed | wie in der Frage beschrieben |
| 12 | Konflikte | „Gerät gewinnt“ umgesetzt als: Outbox-Einträge werden der Reihe nach gesendet und überschreiben den Server; ein Pull überschreibt keine Datensätze mit offenen Einträgen. 4xx-Fehler markieren den Eintrag als „nicht übertragen“ mit Erneut senden / Verwerfen | non-blocking | assumed | wie in der Frage beschrieben |
| 13 | Sync | Auslöser: App-Start, Wiederverbindung, Rückkehr in die App, nach jedem Schreiben; Retry nach 30 s | non-blocking | assumed | wie in der Frage beschrieben |
| 14 | i18n | `vue-i18n` mit de/en; Sprache aus dem Nutzerprofil (`PATCH /api/user/locale`), Gerätesprache als Start | non-blocking | assumed | wie in der Frage beschrieben |
| 15 | CI | Frontend-Job testet die neue App und wird blockierend; Tests des alten `frontend/` fliegen aus der CI; neue Jobs Web-Build und Native-Build (iOS/Android, ohne Signing) | non-blocking | assumed | wie in der Frage beschrieben |
| 16 | Doku | `vue-guidance.md` und Test-Doku auf die neue App und Client-IDs umstellen, neue `app-guidance.md` für Offline-Regeln | non-blocking | assumed | wie in der Frage beschrieben |

N/A in Runde 1: Datenmigration/Backfill (keine Bestandsdaten in Etappe 2, Migration in Etappe 7), Datum/Zeit (keine Datumsfelder im Gerüst).

## Technical Plan

### Feature Sizing

**Complex.** Neues App-Paket, neue Kit-Bausteine, Backend-Vertrag (Header, Dev-Auth), CI – mehrere Schichten, parallelisierbar. Ausführung nach `multi-agent-usage`.

### Zielbild (zero-tech-debt, Planung)

Ein eigenes Paket `app/` ist die einzige neue Oberfläche. Sie spricht ausschließlich über einen API-Client mit Vertrags-Header mit dem Backend, liest und schreibt Daten nur über den Offline-Kern (SQLite + Outbox) und baut ihre UI nur aus Kit-Bausteinen.

Entfernungen:
- Dev-Auth-Rückfall auf Nutzer 1 (`DEFAULT_DEV_USER`) – kein Verbraucher außer Bequemlichkeit, verhindert 401.
- Root-Skripte und CI-Schritte für Tests und Lint des alten `frontend/` (`test:frontend`, `lint:frontend`, `test:frontend:github` zeigen künftig auf `app/`). `frontend/` selbst, `app:build`, `start:frontend`, Dockerfile und `start:prod` bleiben unverändert bis Etappe 7.
- Folge: Das alte `frontend/` funktioniert gegen den neuen Server nicht mehr (fehlender Vertrags-Header, keine Auto-Anmeldung). Das ist gewollt, es ist nur noch Nachschlagewerk.

Geteilte Regeln an einer Stelle:
- Vertrags-Version und Header-Name: `srv/constants/app-contract.js` (Server) und `app/src/api/client.js` (App).
- Fehlercode → Text: `app/src/i18n/*` unter `errors.<CODE>`, eine Funktion `errorText(error)`.
- Öffentliche Pfade: bestehende Liste in `srv/server/authentication/oidc.js` wird nach `srv/constants/public-paths.js` verschoben und von OIDC und Vertragsprüfung genutzt.

### Contract

**Vertrags-Header**
- Request-Header `X-App-Contract: 1` auf allen `/api`-Anfragen außer `/api/health`, `/api/version`, `/api/device`, `/api/csrf-token` und `/api/dev/*`.
- Fehlt er: `400 { code: 'APP_CONTRACT_REQUIRED', message }`.
- Nicht unterstützt: `426 { code: 'APP_CONTRACT_UNSUPPORTED', message }`.
- CORS `allowedHeaders` enthält `X-App-Contract`.

**Dev-Auth (nur development/test)**
- Ohne `req.session.devUser` bleibt `req.user` leer → geschützte Routen `401 AUTHENTICATION_REQUIRED`.
- `GET /api/dev/users` → `200 [{ id, firstName, lastName, email, roles }]` (unverändert).
- `POST /api/dev/config { userId, roles }` → unverändert (Anmeldung).
- `GET /api/dev/config` → `200 devUser` oder `200 null`.
- Neu `POST /api/dev/logout` → zerstört die Session, löscht `st.sid`, `204`.

**Aktueller Nutzer**
- `GET /api/user/current` → `200 User` (unverändert), `401` ohne Anmeldung. Die App nutzt ihn als „me“.
- `PATCH /api/user/locale { locale: 'de'|'en' }` → unverändert.

**Konvention für Domänen ab Etappe 3** (nur dokumentiert, in Etappe 2 kein Endpunkt)
- Create: Gerät schickt `id` (UUID v4); erneutes Senden derselben ID liefert `200` mit dem gespeicherten Datensatz, dieselbe ID bei fremdem Eigentümer/Elternteil `409 CONFLICT`, keine UUID `422`.
- PATCH sendet nur geänderte Felder und liefert den vollständigen Datensatz.
- Pull: pro Domäne ein Snapshot-Endpunkt mit allen Datensätzen des Nutzers (z. B. `GET /api/exercises/snapshot`), die App ersetzt ihre Tabelle bis auf Datensätze mit offenen Outbox-Einträgen.

**App-interne Schnittstellen (Offline-Kern)**
- `database.js`: `openDatabase()`, `queryRows(sql, params)`, `runStatement(sql, params)`, `runStatements(list)` (eine Transaktion), `clearAll()`. Migrationen in `migrations.js` als append-only Liste `{ toVersion, statements }`. v1: `outbox`, `kv`.
- `outbox.js`: `enqueue({ kind, entityId, payload })` (Patch gleicher `kind`+`entityId` wird per `json_set`-Merge zusammengeführt), `registerSender(kind, fn)`, `flushOutbox()`, `entityIdsWithOutbox(kinds)`, `listEntries()`, `retryEntries(ids)`, `discardEntries(ids)`, `hasUnsentEntries()`. Flush-Regeln: keine Antwort, 401, 426 → Stopp; 5xx → Datensatz für diesen Lauf zurückhalten; anderes 4xx → `failed`; Erfolg → Löschen nur bei unverändertem Payload.
- `sync.js`: `syncNow()` (me laden; bei Nutzerwechsel `clearAll()`; Outbox senden; registrierte Pulls ausführen; `lastSyncedAt`), `registerPull(domain, fn)`, Zustände `isSyncing`, `lastSyncedAt`, `syncBlocked` (`'auth'|'update'|null`), Retry nach 30 s, `stopSync()`. Auslöser: Start, Reconnect, Resume, nach `enqueue` wenn online.
- `connectivity.js`: `isOnline`, `onReconnect(fn)`, `onResume(fn)` über `@capacitor/network` und `@capacitor/app`.

**Kit (neu)**
- `UiAppFrame`: fester Kopf mit Safe-Area oben/seitlich, Slots `start`, `center`, `end`; Standard-Slot für die Seite; Slot `bottom` fest unten mit Safe-Area (für `UiNavPill`); Seite erhält passendes Padding.
- `UiAppPage`: Seiten-Wrapper mit `title` (Pflicht), `subtitle`, Padding mit Safe-Areas, Slot `actions` (in den Kopf über `UiPageHeader`-Ende), Standard-Slot.

### Arbeitspakete

Alle Pakete lesen vorab `AGENTS.md`, `PROJECT-SPECIFIC.md` und diesen Plan.

#### WP1 – Backend: Vertrags-Header und Dev-Auth
- Subagent: Implementierungs-Agent A. Parallel, Start sofort.
- Ziel: Contract-Abschnitte „Vertrags-Header“ und „Dev-Auth“.
- Write-Scope: `srv/**`, `test/**`.
- Inhalt: `srv/constants/app-contract.js`, `srv/constants/public-paths.js`, Middleware `srv/server/app-contract.js` vor den Routen, CORS-Header, neue Fehlercodes in `api-error-codes.js` und Helfer in `api-errors.js`, Dev-Auth ohne Rückfall, `POST /api/dev/logout`, `GET /api/dev/config` → `null`. `test/server.js` schickt den Header bei allen Methoden (auch GET). Integrationstests für 400/426/Erfolg, öffentliche Pfade ohne Header, 401 ohne Dev-Nutzer, Logout. Bestehende Tests, die sich auf den Rückfall verlassen, rufen `setAuth`. Provider-Tests mit Matchern für `GET /api/user/current` und `GET /api/dev/users` (Fixtures der App).
- Verboten: `app/`, `ui-kit/`, `frontend/`, Prisma-Schema.
- Detail Instructions: `.ai/detail-instructions/srv-tests-guidance.md`, `.ai/detail-instructions/crud-operations.md` (Fehlervertrag).
- Abnahme: `npm run test:ci` und `npm run test:provider` grün, `npm run lint` grün.

#### WP2 – Kit: App-Rahmen und Seiten-Wrapper
- Subagent: Implementierungs-Agent B. Parallel, Start sofort.
- Ziel: `UiAppFrame`, `UiAppPage` nach Contract.
- Write-Scope: `ui-kit/**`.
- Inhalt: Komponenten unter `ui-kit/src/components/surfaces/`, Export, Specs, Playground-Abschnitt (Rahmen mit `UiNavPill` und Statusbadge), `component-map.md`, `index.md`.
- Verboten: alles außerhalb `ui-kit/`.
- Detail Instructions: `ui-kit/ai-instructions/index.md`, `design-tokens.md`, `component-map.md`, `.ai/detail-instructions/frontend-tests-guidance.md` (Kit-Specs), `.ai/detail-instructions/vue-guidance.md`.
- Abnahme: `npm run test:ui-kit` mit Schwellen 95/90, `npm run lint` grün.

#### WP3 – App-Gerüst
- Subagent: Implementierungs-Agent C. Parallel, Start sofort.
- Ziel: lauffähiges Paket `app/` ohne Rahmen-Komposition und ohne Daten.
- Write-Scope: `app/` außer `app/src/offline/**`, `app/src/api/**`, `app/src/session/**`.
- Inhalt: `package.json` (Vue, Quasar, `@quasar/extras`, vue-router, vue-i18n, axios, `@schwarzentracker/ui-kit` `file:../ui-kit`, Capacitor 8 `core/ios/android/app/network/keyboard`, `@capacitor-community/sqlite`; dev: vite, `@vitejs/plugin-vue`, `@quasar/vite-plugin`, vitest, jsdom, MSW, eslint, `@capacitor/cli`, license-checker); Skripte `dev`, `build`, `test`, `lint`, `license:check`; `vite.config.js` (`__APP_API_URL__` aus `APP_API_URL`, Pflicht im Build, dev-Fallback `http://localhost:5001`; `__APP_VERSION__`); `index.html` mit `viewport-fit=cover`; `capacitor.config.js` (`com.schwarzentracker.app`, „SchwarzenTracker“, `webDir: 'dist'`, SQLite iOS-Ort `Library/CapacitorDatabase`, Keyboard, `server.url` nur mit `CAP_SERVER_URL`); `src/main.js` nach `ui-kit/ai-instructions/init.md`; `src/i18n/` (de/en, Locale-Sync mit Kit-Locale); `src/router.js` (Hash, Routen `/login`, `/training`, `/plans`, `/exercises`, `/statistics`, `/profile`, Platzhalterseiten mit `UiEmptyState`); Testaufbau `tests/setup` (mountWithQuasar wie Kit, MSW-Server), `tests/mocks/capacitor/` (SQLite-Fake über `node:sqlite`, Network, App) per Alias in `vitest.config.js`; `eslint.config.js` wie Kit; native Projekte über `npx cap add ios` und `npx cap add android` im Ordner `app/` (iOS mit SPM), Android `allowBackup="false"`.
- Verboten: Root-`package.json`, `.github/`, `ui-kit/`, `srv/`.
- Detail Instructions: `ui-kit/ai-instructions/init.md`, `.ai/detail-instructions/vue-guidance.md`, `.ai/detail-instructions/frontend-tests-guidance.md`.
- Risiko: `cap add ios` braucht Xcode-Werkzeuge lokal; falls nicht möglich → Needs Decision, Rest läuft weiter.
- Abnahme: `cd app && npm run build` mit `APP_API_URL`, `npm test`, `npm run lint` grün.

#### WP4 – Offline-Kern
- Subagent: Implementierungs-Agent D. Sequenziell, startet nach WP3.
- Ziel: `app/src/offline/**` nach Contract, ohne Domänen-Tabellen.
- Write-Scope: `app/src/offline/**`, `app/tests/offline/**`.
- Inhalt: database, migrations (v1), outbox, sync, connectivity; Unit-Specs gegen SQLite-Fake mit Test-Sender und Test-Pull: Merge, Reihenfolge, Stopp-/Halte-/Fehlerregeln, Löschen nur bei unverändertem Payload, Nutzerwechsel, Pull überspringt Datensätze mit Outbox-Einträgen, Retry, Reconnect/Resume.
- Verboten: alles außerhalb Write-Scope.
- Detail Instructions: `.ai/detail-instructions/frontend-tests-guidance.md`, Abschnitt Offline dieses Plans.
- Abnahme: `cd app && npm test` grün, Abdeckung `src/offline/**` ≥ 90 %.

#### WP5 – API-Client, Sitzung und App-Rahmen
- Subagent: Implementierungs-Agent E. Sequenziell, startet nach WP1, WP2, WP4.
- Ziel: App startet, Dev-Anmeldung, Rahmen mit Pille, Verbindungsstatus, Update-Hinweis, Abmelden.
- Write-Scope: `app/src/api/**`, `app/src/session/**`, `app/src/appRoot.vue`, `app/src/pages/**`, `app/src/router.js`, `app/src/i18n/**`, `app/tests/**` außer `app/tests/offline/**`.
- Inhalt: `api/client.js` (axios, `withCredentials`, Header), `api/errorText.js`; `session/currentUser.js` (me aus `kv`, Locale setzen, 401 → `/login`, 426 → Update-Hinweis); `pages/devLoginPage.vue` (Liste aus `/api/dev/users`, Auswahl → `POST /api/dev/config` → `syncNow` → `/training`); Rahmen in `appRoot.vue` mit `UiAppFrame`, `UiNavPill` (Training, Pläne, Übungen, Statistik), `UiSideMenu` (Profil, Abmelden), `UiStatusBadge` „Offline“ / „Wird aktualisiert …“; Abmelden mit Warnung bei `hasUnsentEntries()`, dann `POST /api/dev/logout`, `stopSync`, `clearAll`, `/login`. Fixtures aus dem lokalen Server, MSW-Handler, Specs pro Komponente mit Erfolg und Fehler.
- Verboten: `app/src/offline/**`, `srv/**`, `ui-kit/**`.
- Detail Instructions: `.ai/detail-instructions/vue-guidance.md`, `.ai/detail-instructions/frontend-tests-guidance.md`, `ui-kit/ai-instructions/index.md`, `component-map.md`, `icons.md`, `design-tokens.md`.
- Abnahme: `cd app && npm test` ≥ 80 % Abdeckung, Lint grün; App läuft im iOS-Simulator gegen den lokalen Server.

#### WP6 – Skripte, CI und Doku
- Subagent: Implementierungs-Agent F. Sequenziell, startet nach WP3.
- Write-Scope: Root-`package.json`, `.github/workflows/pull-request-qa.yaml`, `scripts/run-mobile.js`, `docs/ENV.md`, `AGENTS.md`, `.ai/detail-instructions/vue-guidance.md`, `.ai/detail-instructions/frontend-tests-guidance.md`, `.ai/detail-instructions/crud-operations.md`, neu `.ai/detail-instructions/app-guidance.md`.
- Inhalt: Root-Skripte `install:all` (+ app), `start:mobile`, `build:mobile`, `mobile:ios`, `mobile:android` (`scripts/run-mobile.js`: Vite-Dev-Server, `cap run`, Android `adb reverse`), `test:frontend` und `lint:frontend` auf `app/`, `license:check` inkl. app; CI: frontend-tests blockierend auf `app/`, Cache-Pfade, Job `mobile-web-build`, Job `mobile-native-build` (iOS `macos-26` ohne Signing, Android JDK 21 `assembleDebug`) mit Pfadfilter `app/**`, `ui-kit/**`; Doku: ENV-Variablen `APP_API_URL`, `CAP_SERVER_URL`, `MOBILE_PLATFORM`; AGENTS-Frontend-Regeln auf `app/`; Guidance-Pfade, Create mit Geräte-ID, neue `app-guidance.md` (Offline-Regeln, Outbox, Snapshot-Pull, Konflikt „Gerät gewinnt“, Vertrags-Header).
- Verboten: `app/src/**`, `srv/**`, `ui-kit/**`.
- Abnahme: `npm run lint`, `npm run test:frontend`, `npm run license:check` lokal grün; Workflow-YAML gültig.

#### Ablauf

1. Welle 1 parallel: WP1, WP2, WP3.
2. Welle 2 parallel: WP4 und WP6 (beide nach WP3).
3. Welle 3: WP5 (nach WP1, WP2, WP4).
4. Verification Agent: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend`, `npm run build:mobile`, App im iOS-Simulator starten und Anmeldung, Pille, Offline-Anzeige, Abmelden prüfen.
5. Review Agent: Plan-Treue, Contract, Architektur.
6. PR Review Agent (`pr-review-orchestrated`): Findings hier unter „Findings“.
7. Findings Validation Agent (frischer Kontext).
8. Issue Fix Planning Agent → Issue Fix Agents (disjunkte Write-Scopes).
9. Final Verification Agent.
10. Roadmap: Status Etappe 2 und neue Entscheidungen nachtragen.

### Applicable Guidance

`PROJECT-SPECIFIC.md`, `.ai/detail-instructions/vue-guidance.md`, `.ai/detail-instructions/frontend-tests-guidance.md`, `.ai/detail-instructions/srv-tests-guidance.md`, `.ai/detail-instructions/crud-operations.md`, `ui-kit/ai-instructions/{index,init,component-map,icons,design-tokens,saving}.md`. Eine `mobile-instructions.md` existiert nicht; WP6 legt `app-guidance.md` an.

## Definition of Done

- In-Scope → Pakete: App-Projekt/Capacitor/iOS/Android → WP3; Kit-Einbindung → WP3; Rahmen, Safe-Areas, Pille, Seiten-Wrapper → WP2 + WP5; Router/Platzhalter → WP3; API-Client, Vertrags-Header, 401/426, Fehlertexte → WP1 + WP5; Dev-Anmeldung/Abmelden → WP1 + WP5; Offline-Kern inkl. Konfliktregel → WP4; Backend-Anpassungen → WP1; i18n → WP3 + WP5; Tests → alle; CI → WP6.
- Annahmen #6–#16 im Register sind dem Owner vor Freigabe gezeigt.
- Tests je Schicht: Backend-Integration (Header, Dev-Auth), Provider (`/api/user/current`, `/api/dev/users`), Kit-Specs (`UiAppFrame`, `UiAppPage`), App-Specs (Offline-Kern, Login-Seite, Rahmen, Abmelden).
- Befehle: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend`, `npm run build:mobile`.
- Unverändert: alle fachlichen Endpunkte und ihr Verhalten (abgesehen vom Pflicht-Header), Prisma-Schema, Produktions-Auth (OIDC), `frontend/`-Quellen, Dockerfile.

## Findings

### Review (Plan-Treue), 2026-12-05

Urteil: plantreu, alle In-Scope-Punkte umgesetzt.

| ID | Schwere | Ort | Befund | Empfehlung |
|---|---|---|---|---|
| R-1 | – | `SchwarzenTracker.md` | Zeile mit ssh-Login | Keine Änderung des Agenten, war vor der Session lokal geändert → Owner entscheidet, nicht Teil der Etappe |
| R-2 | medium | `uiAppFrame.vue`, `uiAppPage.vue`, `appRoot.vue` | Unterer Safe-Area doppelt; Login ohne Frame → kein oberer Safe-Area | Frame besitzt oben/unten, Page nur Seiten; Frame immer rendern, Slots auf öffentlichen Routen leer |
| R-3 | medium | `currentUser.js`, `sync.js` | Logout während laufendem Sync kann nach `clearAll` schreiben | `stopSync()` async mit Stopp-Flag, wartet laufende Läufe ab; Logout awaited |
| R-4 | medium | `api/client.js` | 401/426 nur über Sync, nicht zentral im Client | Response-Interceptor setzt `syncBlocked` |
| R-5 | low | `currentUser.js` | Sprache nicht lokal persistiert | PATCH-Antwort per `setValue('me')` speichern |
| R-6 | low | `devLoginPage.vue` | `q-spinner` statt Kit | Kit-Ladezustand ergänzen |
| R-7 | low | `appRoot.vue` | Logout mit Zurück-Icon | `icons.navigation.logout` im Kit |
| R-8 | low | `useLogout.js` | Fehler beim Logout navigiert zu /profile | Fehler im Seitenmenü zeigen |
| R-9 | low | `main.js` | Frame blitzt auf /login auf | durch R-2 oder `router.isReady()` |
| R-10 | low | `capacitor.config.js` | `require(esm)`-Trick | `capacitor.config.ts` oder `engines` |
| R-11 | – | `dev-auth.js` | Fehlerweitergabe korrekt | keine |
| R-12 | low | `sync.js` | 30-s-Retry nur bei offenen Outbox-Einträgen | auch bei fehlgeschlagenem Lauf ohne Block |
| R-13 | low | `outbox.js` | Patch-Merge kann Reihenfolge über andere Kinds hinweg ändern | nur in neuesten offenen Eintrag der Entität mergen |
| R-14 | low | Doku | `vue-guidance.md` nutzt `UiPageHeader`, `app-guidance.md` kleine Fehler | angleichen |
| R-15 | low | `ENV.md`, `app-guidance.md` | Browser-Start überzeichnet | klarstellen: Browser führt App nicht aus |
| R-16 | low | `migration-roadmap.md` | Tabelle durch Leerzeile zerbrochen | Leerzeile entfernen |
| R-17 | low | `app/vitest.config.js` | 90-%-Schwelle Offline nicht erzwungen | Glob-Schwelle |

### PR Review

Basis: unkommittierter Arbeitsstand auf `etappe-0` (git diff HEAD + untracked), 2026-12-05. Orchestriert: Backend/CI, Offline-Kern, UI/Session/Kit. R-1…R-17 nicht wiederholt. Keine Blocker.

| ID | Criticality | Category | File:Line | Description | Recommendation | Fingerprint |
|---|---|---|---|---|---|---|
| P-1 | medium | Bugs | `app/src/appRoot.vue:108-112`, `app/src/router.js:17-21` | Redirect auf `/login` nur bei *Wechsel* von `syncBlocked` auf `'auth'`; Guard prüft nur kv `me`. Per Zurück-Taste kommt man wieder auf `/training`, weitere 401 ändern `syncBlocked` nicht mehr → kein erneuter Redirect, Schreibvorgänge bleiben ungesendet | Guard leitet bei `syncBlocked.value === 'auth'` für nicht-öffentliche Routen auf `/login` um; Spec: 401 → push `/training` → bleibt `/login` | auth-block-redirect-once |
| P-2 | medium | Bugs | `app/src/offline/outbox.js:76-78`, `app/src/offline/sync.js:72-73` | Jeder Fehler ohne `response` (Programmierfehler im Sender, lokaler SQLite-Fehler nach erfolgreichem Senden) gilt als „offline“ → Eintrag bleibt ewig pending, stoppt jeden Lauf, Pulls laufen nie, 30-s-Retry endlos | Nur echte Netzwerk-/Timeout-Fehler (`error.request != null && error.response == null`) stoppen; sonst `failed` oder Rethrow ohne Retry; Spec mit Sender, der plain `Error` wirft | outbox-non-http-error-treated-as-offline |
| P-3 | medium | Bugs | `app/src/offline/outbox.js:79-84`, `srv/server/rate-limit.js:29` | Jeder 4xx außer 401/426 markiert dauerhaft `failed`. API-Limiter antwortet 429 ab 100 Req/min/IP → größerer Offline-Rückstau oder geteilte NAT-IP macht Einträge zu „Nicht übertragen“ (408 ebenso) | 429 und 408 wie 5xx behandeln (Entität im Lauf zurückhalten, später erneut) | outbox-429-marked-failed |
| P-4 | medium | Bugs | `app/src/api/client.js:6-10` | Axios ohne `timeout` (Default 0). Eine hängende Anfrage (Captive Portal, Abbruch) lässt `runningSync` nie auflösen, `isSyncing` bleibt true, alle Trigger landen nur in `followingSync` | `timeout` setzen (z. B. 15000); Timeout-Fehler fällt in die bestehende Stopp-Regel | api-client-no-timeout-hangs-sync |
| P-5 | medium | Bugs | `app/src/offline/database.js:8-23` | Schlägt `connection.open()` nach erfolgreichem `createConnection` fehl, bleibt die Verbindung JS- und nativ registriert; nächster Versuch scheitert an „Connection … already exists“ bis App-Neustart. Mock lehnt Duplikate nie ab (`tests/mocks/capacitor/sqlite.js:83`), Spec testet nur Fehler in `createConnection` | `isConnection` + `retrieveConnection` bei bestehender Verbindung, oder im `.catch` schließen; Mock lehnt Duplikate ab, Spec für fehlschlagendes `open()` | db-reopen-after-open-failure-already-exists |
| P-6 | medium | Performance | `app/src/offline/sync.js:54-58` | `scheduleRetry` prüft nur `state = 'pending'` ohne den Failed-Entity-Filter aus `nextSendableRow` (`outbox.js:66-71`). Pending-Eintrag hinter einem `failed` derselben Entität löst alle 30 s einen vollen Sync (loadMe + Pulls) aus, unbegrenzt (unabhängig von R-12) | Gleiche Sendbar-Bedingung wie `nextSendableRow` verwenden; Spec: pending hinter failed → kein Retry | retry-loop-on-blocked-pending |
| P-7 | low | Usability | `app/src/offline/outbox.js:119-121` | `discardEntries` ruft anders als `retryEntries` kein `changeListener()`; nach Verwerfen eines failed-Eintrags warten die freigewordenen Einträge auf den nächsten Trigger | `changeListener()` nach dem DELETE | discard-does-not-trigger-sync |
| P-8 | low | Bugs | `app/src/api/errorText.js:5-7` | Jeder Fehler ohne `response` wird zu `errors.NETWORK` – auch lokale SQLite-/Code-Fehler in `loginAs`/`logout`/`changeLocale` → irreführend „Keine Verbindung zum Server.“ | `NETWORK` nur bei Request ohne Antwort (`axios.isAxiosError` + `error.request`), sonst `errors.generic` | errortext-nonhttp-as-network |
| P-9 | low | Usability | `app/src/session/useLogout.js:9-10,27`, `app/src/appRoot.vue:101-105` | `logoutError` ist Modul-State und wird nur in `startLogout` zurückgesetzt → Banner bleibt dauerhaft auf `/profile`. `startLogout()` wird nicht awaited/abgefangen: Reject von `hasUnsentEntries()` = unhandled rejection ohne Rückmeldung | Fehler beim Verlassen/Betreten zurücksetzen; Rejects in `logoutError` leiten | logout-error-sticky |
| P-10 | low | Usability | `app/index.html:2`, `app/src/i18n/index.js:10-23` | `<html lang="de">` fest; nur `setLocale` setzt es, beim Start mit Geräte-Locale `en` bleibt `lang="de"` (Screenreader) | Beim Init `document.documentElement.lang` auf die Start-Locale setzen | html-lang-initial |
| P-11 | low | Code Smells | `app/src/pages/profilePage.vue:67-74` | Tippen auf die bereits gewählte Sprache sendet trotzdem `PATCH /user/locale`; offline Fehlerbanner ohne Änderung | Früh zurückkehren, wenn `locale === currentUser.value.locale` (Eingabegrenze) | locale-patch-noop |
| P-12 | low | Security | `srv/server/app-contract.js:5-7` | Prefix-Vergleich mit `'/api/'` ist case-sensitiv, Express-Routing nicht → `/API/user/current` ohne `X-App-Contract` umgeht die Prüfung (Auth greift weiterhin) | `req.path.toLowerCase()` vergleichen oder `case sensitive routing` aktivieren; Integrationstest mit Großschreibung | app-contract-case-bypass |
| P-13 | low | Code Smells | `srv/services/dev.js:49` | Cookie-Name `'st.sid'` als Literal dupliziert zu `srv/server/authentication/session.js:14`; Umbenennung bricht Logout still, Tests prüfen `Set-Cookie` nicht | Name als Konstante in `srv/constants` teilen | dev-logout-cookie-name-dup |
| P-14 | low | Bugs | `scripts/run-mobile.js:21-22,37` | Ohne `ANDROID_HOME` TypeError im `setInterval`-Callback (~2 s nach Start); `new URL(apiUrl).port` ist `''` bei Default-Port → `adb reverse tcp: tcp:` scheitert still (`stdio: 'ignore'`) | Beim Start klar abbrechen, wenn `ANDROID_HOME` fehlt; nur gesetzte Ports reversen | run-mobile-android-env |
| P-15 | low | Security | `.github/workflows/pull-request-qa.yaml` (npm-audit-Job), `package.json:22` | `license:check` deckt `app/` ab, `audit` nicht → Produktionsabhängigkeiten der App (axios, Capacitor, sqlite …) werden in CI nicht auditiert | `audit` analog um `cd ./app && npm audit --omit=dev` erweitern, App im Job installieren | ci-audit-missing-app |
| P-16 | low | Tests | `test/provider/users.js:23-31,49-56,76-84` | `POST /dev/config` nur Erfolgsfall; 422 `VALIDATION_FAILED` (von der Dev-Login-Seite genutzt) nicht vertraglich geprüft; Logout-Test prüft 401 nur per Status, nicht per `apiErrorMatcher` | Ungültigen Payload gegen `validationErrorMatcher` testen; 401-Body matchen | provider-users-error-cases |
| P-17 | low | Tests | `test/integration/app-contract.js:55-61`, `test/integration/api-contract.js:20-51`, `test/integration/dev-auth.js:530-534` | Überlappende Nachweise: 401 ohne Dev-User doppelt; `api-contract.js` erreicht 401 über unbekannte User-ID statt leerer Session | Ausnahme-Tests in `app-contract.js` belassen, 401-Fall in `api-contract.js` vereinfachen oder entfernen | integration-test-overlap |
| P-18 | low | Tests | `app/tests/pages/devLoginPage.spec.js:75-89`, `app/tests/setup/handlers/session.js:13` | Login als Dev-User 2, Handler `/user/current` liefert immer Fixture-User 1, Test erwartet User 1 – gegen echtes Backend unmöglich; Nutzerwechsel (clearAll der Vordaten) ungetestet | Handler liefert den per `/dev/config` gewählten User; Spec für Nutzerwechsel mit Löschen der Vordaten | devlogin-fixture-user-mismatch |
| P-19 | low | Tests | `app/tests/offline/syncTriggers.spec.js:37-39` | „synced once on start while online“ prüft nur `isOnline.value`, nicht dass der Start-Sync lief | `loadMe`-Aufruf des Start-Triggers erfassen und prüfen | start-sync-test-asserts-nothing |
| P-20 | low | Tests | `app/tests/offline/sync.spec.js:160-167` | Der `'broken'`-Pull wird erst am Testende ersetzt; scheitert eine Assertion, bricht er alle folgenden Tests der Datei | In `afterEach`/`finally` zurücksetzen oder Pull einmalig per Flag fehlschlagen lassen | broken-pull-leaks-on-failure |
| P-21 | low | Code Smells | `app/tests/mocks/capacitor/sqlite.js:14-25` | `failStatementsStartingWith`/`throwIfFailing` von keinem Spec genutzt | Für P-2/P-5-Specs nutzen oder entfernen | sqlite-mock-unused-failure-hook |
| P-22 | low | Code Style | `ui-kit/playground/sections/appFrame.vue:64` | Playground nutzt `icons.tracker.workout` für „Übungen“, App `icons.tracker.exercise` (`appRoot.vue:91`) | `icons.tracker.exercise` verwenden | playground-exercise-icon |

Geprüft ohne Befund: Middleware-Reihenfolge (CORS → Session → Contract → Auth → CSRF), Fehlerform über `api-errors.js`, Dev-Routen nur in development/test, Provider-Matcher passen zu Prisma-Shapes, CI installiert ui-kit vor app, keine Semikolons / verschachtelten try/catch / eslint-disable / „Sie“, Dateinamen konform, keine Rohfarben, keine Servermeldungen in der UI, Patch-Merge transaktional, Sync-Läufe koalesziert.

Restrisiken (nicht belegt): CORS-Whitelist erlaubt in Produktion jede `localhost`-Origin, `sameSite: 'lax'`-Cookie funktioniert nativ in Produktion nicht (bis PKCE-Login); Prefix-Matching von Public/Exempt-Pfaden; `Number(version)` akzeptiert `'1.0'`; `json_set` auf nativen SQLite-Builds ungetestet; Dev-Login/-Logout ohne `import.meta.env.DEV`-Gate; `dorny/paths-filter@v4` / `macos-26` offline nicht verifizierbar; seltener doppelter Retry-Timer bei verschränkten Läufen.

### Validierung

Findings Validation Agent, 2026-12-05, gegen den unkommittierten Arbeitsstand geprüft. Zusätzliche Beobachtungen der Verifikation als V-1…V-3. Gruppen = Fix-Pakete mit disjunkten Write-Scopes (siehe unten).

| ID | Status | Begründung | Fix (kurz) | Gruppe |
|---|---|---|---|---|
| R-1 | rejected | Lokale Owner-Änderung vor der Session, nicht Teil der Etappe | – | – |
| R-2 | needs regrouping | Bestätigt: `uiAppPage` setzt `safe-area-inset-bottom` zusätzlich zum Frame (`--bottom`), Login rendert ohne Frame → `UiAppPage` hat `padding-top: 0`, Titel unter Notch/Dynamic Island | Kit: Frame besitzt oben und unten (ohne `bottom`-Slot `padding-bottom: env(safe-area-inset-bottom)`), Page nur Seiten; App: Frame immer rendern, `start`/`bottom`-Slots nur auf nicht-öffentlichen Routen | C (Kit) → B (appRoot), zusammen mit R-9 |
| R-3 | needs regrouping | Bestätigt: `stopSync()` löscht nur den Timer; ein laufender Sync nach `loadMe` kann `setValue('me')`/Pulls nach `clearAll()` schreiben | `stopSync()` async: Timer löschen, dann `await (followingSync ?? runningSync)?.catch(() => {})`; `logout()` ruft `await stopSync()` vor `clearAll()` (kein Stopp-Flag nötig, neue Läufe scheitern nach Logout an 401) | A (sync.js) + B (currentUser.js) |
| R-4 | rejected | Außerhalb Scope: Alle Schreibzugriffe laufen über Outbox/Sync, 401/426 werden dort erkannt; Nicht-Sync-Aufrufe (Login, Logout, Sprache) zeigen den gemappten Text. Zentrale 401-Behandlung im Client ist laut Roadmap Teil des echten Logins | – | – |
| R-5 | valid | Bestätigt: `changeLocale` ändert nur den Ref; Start offline liest altes `me` aus kv und stellt alte Sprache ein | Nach dem PATCH `await setValue('me', currentUser.value)` | B |
| R-6 | rejected | `vue-guidance.md` erlaubt nach Kit-Bausteinen Quasar-Utilities; kein lokales CSS. Kein wiederkehrender Baustein: offline-first-Seiten lesen aus SQLite, nur die Dev-Login-Seite lädt vom Server | – | – |
| R-7 | needs regrouping | Bestätigt: Abmelden nutzt `icons.navigation.back` (Pfeil links), Kit hat kein Logout-Icon | Kit: `navigation.logout: 'mdi-logout'` in `icons.js` + `icons.md`; App: `appRoot.vue` nutzt es, Kommentar entfernen | C → B |
| R-8 | rejected | Bewusstes Verhalten: Profil trägt Abmelden-Button und Fehlerbanner; Navigation dorthin funktioniert. Rest siehe P-9 | – | – |
| R-9 | needs regrouping | Bestätigt: vor der ersten Navigation ist `route.meta.public` undefiniert → Frame blitzt auf `/login` | Entfällt durch R-2 (Frame immer gerendert) | B mit R-2 |
| R-10 | rejected | Funktioniert mit der Projekt-Node-Version (CI Node 22, `require(esm)`), Kommentar erklärt den Export; `.ts` brächte TypeScript ins JS-Projekt | – | – |
| R-11 | rejected | Kein Befund | – | – |
| R-12 | needs regrouping | Bestätigt: `scheduleRetry` plant nur bei pending-Einträgen; 5xx auf `/user/current` oder in einem Pull ohne Outbox → kein Retry bis zum nächsten Trigger | `scheduleRetry(failed)`: Retry, wenn der Lauf ohne Block fehlschlug ODER sendbare pending-Einträge existieren (gleiche Bedingung wie P-6) | A mit P-6 |
| R-13 | valid | Bestätigt: `lastOpenEntry` filtert nach `kind`; Patch nach einem anderen Kind derselben Entität (z. B. Finish/Delete) wird in den älteren Patch gemergt und davor gesendet. Generischer Kern muss vor Etappe 3 stimmen | Merge-Ziel = neuester offener Eintrag der Entität (ohne `kind`-Filter), nur mergen wenn dessen `kind` passt; sonst neuer Eintrag; Spec | A |
| R-14 | valid | Bestätigt: `vue-guidance.md` (Z. 65, 72, 179) beginnt Seiten mit `UiPageHeader`, `app-guidance.md` verlangt `UiAppPage`. „Kleine Fehler“ in `app-guidance.md` nicht belegt | `vue-guidance.md` auf `UiAppPage` umstellen | D |
| R-15 | valid | Bestätigt: `app-guidance.md:124` und `ENV.md:94` nennen `start:mobile` als Browser-Start; ohne jeep-sqlite scheitert `openDatabase()` im Browser, die App läuft dort nicht | Klarstellen: Browser nur für Vite/Build, App läuft im Simulator/Emulator | D |
| R-16 | valid | Bestätigt: Leerzeile vor den neuen Zeilen „Login auf dem Gerät“/„Offline-Konflikte“ trennt sie von der Entscheidungstabelle | Leerzeile entfernen | D |
| R-17 | valid | Bestätigt: `vitest.config.js` hat nur globale 80-%-Schwellen | Glob-Schwelle `'src/offline/**': 90` in `coverage.thresholds` | A |
| P-1 | valid | Bestätigt: Guard prüft nur kv `me`, Watcher feuert nur bei Wechsel nach `'auth'`; Zurück-Taste (Android) führt zurück in die App, weitere 401 lösen keinen Redirect aus | `requireUser`: nicht-öffentliche Route und (`syncBlocked.value === 'auth'` oder kein `me`) → `/login`; Spec | B |
| P-2 | needs regrouping | Bestätigt: `handleSendError` wertet jedes Fehlen von `response` als offline; ein Sender-/Codefehler blockiert die gesamte Outbox und alle Pulls dauerhaft, Retry alle 30 s | Stopp nur bei `error.request != null` ohne `response` (Netzwerk/Timeout) oder Stopp-Status; sonst `failed` (errorStatus NULL); Spec mit Sender, der `Error` wirft | A mit P-3 (gleiche Funktion) |
| P-3 | needs regrouping | Bestätigt: Limiter antwortet 429 ab 100 Req/min; größerer Offline-Rückstau wird dauerhaft `failed` | 408 und 429 in `stopStatuses` aufnehmen (Lauf stoppen, Retry nach 30 s); Spec | A mit P-2 |
| P-4 | valid | Bestätigt: kein `timeout`; hängende Anfrage hält `runningSync` offen, alle Trigger hängen an `followingSync` | `timeout: 15000` in `axios.create`; fällt mit P-2 in die Netzwerk-Stopp-Regel | B |
| P-5 | needs regrouping | Bestätigt: nach fehlgeschlagenem `open()` bleibt die Verbindung registriert, nächster `createConnection` scheitert bis Neustart; Mock lehnt Duplikate nicht ab | In `connect()` bestehende Verbindung per `isConnection` + `retrieveConnection` übernehmen; Mock lehnt Duplikate ab, Spec für fehlschlagendes `open()` | A mit P-21 |
| P-6 | needs regrouping | Bestätigt: `scheduleRetry` ignoriert den Failed-Entity-Filter von `nextSendableRow` → pending hinter failed löst endlos alle 30 s einen vollen Sync aus | Retry-Abfrage mit derselben Sendbar-Bedingung (`entityId NOT IN failed`) | A mit R-12 |
| P-7 | valid | Bestätigt: `discardEntries` ruft anders als `retryEntries` kein `changeListener()` | `changeListener()` nach dem DELETE; Spec | A |
| P-8 | valid | Bestätigt: jeder Fehler ohne `response` → „Keine Verbindung“, auch lokale SQLite-/Codefehler | `NETWORK` nur bei `error.request != null`, sonst `errors.generic`; Spec | B |
| P-9 | valid | Teilweise: Banner bleibt auf `/profile` nach Verlassen/Wiederkehr bestätigt. Unhandled Rejection von `hasUnsentEntries()` = interner SQLite-Fehler → kein defensives Abfangen (AGENTS.md) | Nur: `profilePage` setzt `logoutError` beim Unmount zurück | B |
| P-10 | valid | Bestätigt: `lang="de"` fest; `applyLocale` ruft `setLocale` nur bei Abweichung → bei Geräte- und Nutzer-Locale `en` bleibt `lang="de"` | In `i18n/index.js` nach `createI18n` `document.documentElement.lang = i18n.global.locale.value` | B |
| P-11 | rejected | PATCH ist idempotent und harmlos; offline zeigt der Banner korrekt „Keine Verbindung“ | – | – |
| P-12 | rejected | Vertrags-Header ist Versions-Handshake, keine Sicherheitskontrolle; Auth und Rollen greifen auch bei `/API/...`, ein Client gewinnt durch Umgehen nichts | – | – |
| P-13 | valid | Bestätigt: `'st.sid'` in `session.js:14` und `services/dev.js:49` | Konstante in `srv/constants` (z. B. `SESSION_COOKIE_NAME`), beide Stellen nutzen sie | D |
| P-14 | valid | Teilweise: fehlendes `ANDROID_HOME` → TypeError im Intervall (Env = Systemgrenze). Leerer Port nur bei explizit gesetzter URL ohne Port → nicht relevant | Bei `android` ohne `ANDROID_HOME` sofort mit klarer Meldung abbrechen | D |
| P-15 | valid | Bestätigt: `audit` prüft nur Root, `license:check` bereits mit `app/` | Root-Skript `audit` um `&& cd ./app && npm audit --omit=dev` ergänzen (braucht nur `package-lock.json`, keine Installation); vorher lokal prüfen, ob es grün ist | D |
| P-16 | rejected | App nutzt 422 von `/dev/config` nicht (Payload aus der Liste); 401-Body ist bereits in `GET /user/current` per `apiErrorMatcher` geprüft | – | – |
| P-17 | rejected | `api-contract.js` ist vorbestehend und nicht Teil des Diffs; Überlappung billig, kein Mehrwert durch Umbau | – | – |
| P-18 | valid | Bestätigt: Spec klickt User 2, Handler liefert User 1, Erwartung User 1. Nutzerwechsel ist in `sync.spec.js:90` bereits getestet (dieser Teil entfällt) | Spec klickt User 1 und erwartet dessen `userId`/`roles` | B |
| P-19 | valid | Bestätigt: Testkörper prüft nur `isOnline`; der eigentliche Nachweis steckt im `beforeAll` (`expectBackgroundSync`) | Test entfernen oder Nachweis (`lastSyncedAt` gesetzt) in den Test ziehen | A |
| P-20 | valid | Bestätigt: `'broken'`-Pull wird erst am Testende ersetzt | Pull schlägt nur einmal fehl (Flag) oder Reset in `afterEach` | A |
| P-21 | needs regrouping | Bestätigt: `failStatementsStartingWith` von keinem Spec genutzt | Für P-2-Spec (Fehler nach erfolgreichem Senden) nutzen, sonst entfernen | A mit P-5/P-2 |
| P-22 | valid | Bestätigt: Playground `icons.tracker.workout` für „Übungen“, App `icons.tracker.exercise` | `icons.tracker.exercise` | C |
| V-1 | rejected | CSRF ist nur außerhalb development/test aktiv; die App spricht in Etappe 2 nur Dev-Server, CSRF-Handling gehört zum echten Login. Fallback `generic` ist korrekt | – | – |
| V-2 | valid | Bestätigt: `ExampleInstrumentedTest.java` und `ExampleUnitTest.java` im Template-Paket `com.getcapacitor.myapp`; Instrumented-Test erwartet `com.getcapacitor.app` und schlägt bei `connectedAndroidTest` fehl | Beide Dateien löschen | D |
| V-3 | rejected | Wie P-12: `/api/healthX` existiert nicht (404), Header ist keine Sicherheitskontrolle | – | – |

**Fix-Pakete (disjunkte Write-Scopes)**

- **A – Offline-Kern**: R-3 (sync.js-Teil), R-12, R-13, R-17, P-2, P-3, P-5, P-6, P-7, P-19, P-20, P-21. Write-Scope: `app/src/offline/**`, `app/tests/offline/**`, `app/tests/mocks/capacitor/sqlite.js`, `app/vitest.config.js`. Liefert `stopSync(): Promise`.
- **C – Kit**: R-2 (Frame/Page-CSS, Specs, `component-map.md`), R-7 (Icon + `icons.md`), P-22. Write-Scope: `ui-kit/**`.
- **B – App-Session und Rahmen** (nach A und C): R-2 (appRoot), R-3 (`await stopSync()`), R-5, R-7 (appRoot), R-9, P-1, P-4, P-8, P-9, P-10, P-18. Write-Scope: `app/src/api/**`, `app/src/session/**`, `app/src/appRoot.vue`, `app/src/router.js`, `app/src/pages/**`, `app/src/i18n/**`, `app/tests/**` außer `app/tests/offline/**` und `app/tests/mocks/**`.
- **D – Backend, Skripte, CI, Doku, Android**: P-13, P-14, P-15, R-14, R-15, R-16, V-2. Write-Scope: `srv/**`, `test/**`, `scripts/run-mobile.js`, Root-`package.json`, `.ai/detail-instructions/**`, `docs/**`, `app/android/app/src/test/**`, `app/android/app/src/androidTest/**`.
- Reihenfolge: A, C, D parallel; B danach.

### Finale Verifikation

Final Verification Agent, 2026-12-05, unkommittierter Arbeitsstand auf `etappe-0`. Kein Code geändert.

| Befehl | Ergebnis |
|---|---|
| `npm run lint` | grün (backend gate, app, ui-kit; 0 Warnungen) |
| `npm run test:ci` | grün: 168 + 195 passing, 0 failing |
| `npm run test:provider` | grün: 26 passing |
| `npm run test:ui-kit` | grün: 46 Dateien, 378 Tests |
| `npm run test:frontend` | grün: 13 Dateien, 131 Tests, Coverage-Schwellen (global 80 %, `src/offline/**` 90 %) erfüllt |
| `npm run audit` | grün: Root und `app/` je 0 vulnerabilities |
| `npm run license:check` | grün (Root und `app/`) |

Hygiene: keine `.only` in `test/`, `app/tests/`, `ui-kit/tests/`; kein `eslint-disable` in Code (einziger Treffer ist der Text dieses Plans).

| ID | behoben? | Nachweis |
|---|---|---|
| R-2 | ja | `uiAppFrame.vue:120-123` (Page-Slot oben/unten Safe-Area), `uiAppPage.vue:46-50` (nur Seiten); Spec `uiAppPage.spec.js:31`; `appRoot.vue:2` Frame immer, Slots `v-if="isAppRoute"` (Z. 4, 16, 45); Spec `appRoot.spec.js:57` |
| R-3 | ja | `sync.js:133-136` (`stopped`, wartet laufenden Lauf ab); `currentUser.js:50-51` `await stopSync()` vor `clearAll()`; Specs `sync.spec.js:204,217,315` |
| R-5 | ja | `currentUser.js:58` `setValue('me', user)`; Spec `profilePage.spec.js:47` |
| R-7 | ja | `ui-kit/src/constants/icons.js:21` `logout: 'mdi-logout'`, `icons.md:14`; `appRoot.vue:108` `icons.navigation.logout` |
| R-9 | ja | über R-2; Spec `appRoot.spec.js:67` |
| R-12 | ja | `sync.js:59-60` Retry bei `failed` oder sendbaren Einträgen; Spec `sync.spec.js:261` |
| R-13 | ja | `outbox.js:24` `mergeTarget` = neuester offener Eintrag der Entität mit gleichem `kind`; Spec `outbox.spec.js:86` |
| R-14 | ja | `vue-guidance.md:66,73,180` nutzen `UiAppPage`, kein `UiPageHeader` als Seitenkopf |
| R-15 | teilweise | `docs/ENV.md:102` klar (Browser führt App nicht aus); `app-guidance.md:128` nennt `start:mobile` weiter unter „Browser:“ mit „No real SQLite in the browser“, sagt aber nicht ausdrücklich, dass die App dort nicht läuft |
| R-16 | ja | `migration-roadmap.md:47-50` Tabelle ohne Leerzeile durchgehend |
| R-17 | ja | `app/vitest.config.js:43-48` `'src/offline/**'` 90 %; `test:frontend` grün |
| P-1 | ja | `router.js:20` Guard prüft `syncBlocked.value === 'auth'`; Spec `appRoot.spec.js:132-145` (push `/training` bleibt `/login`) |
| P-2 | ja | `outbox.js:85` Stopp nur bei `error.request != null` ohne Status; `outbox.js:92` sonst `failed` mit `null`; Spec `outbox.spec.js:190-200` |
| P-3 | ja | `outbox.js:22` `holdStatuses = [408, 429]`; Spec `outbox.spec.js:156` (`it.each([503, 408, 429])`) |
| P-4 | ja | `app/src/api/client.js:10` `timeout: 15000`; Spec `errorText.spec.js:74` |
| P-5 | ja | `database.js:13-16` `isConnection` + `retrieveConnection`; Mock lehnt Duplikate ab (`tests/mocks/capacitor/sqlite.js:89`); Spec `database.spec.js:10` |
| P-6 | ja | `sync.js:60` nutzt `hasSendableEntries()` (`outbox.js:79`, gleiche Bedingung wie `nextSendableRow`); Spec `sync.spec.js:271` |
| P-7 | ja | `outbox.js:128-131` `changeListener()` nach DELETE; Spec `outbox.spec.js:246` |
| P-8 | ja | `app/src/api/errorText.js:6` `NETWORK` nur bei `error.request != null && error.response == null`; Spec `errorText.spec.js:35` |
| P-9 | ja | `profilePage.vue:77-79` `onUnmounted` setzt `logoutError` zurück; Spec `appRoot.spec.js:222` |
| P-10 | ja | `app/src/i18n/index.js:18` setzt `document.documentElement.lang` beim Start; Spec `i18n.spec.js:19,27` |
| P-13 | ja | `srv/constants/session.js:1` `SESSION_COOKIE_NAME`; genutzt in `authentication/session.js:15`, `services/dev.js:50` |
| P-14 | ja | `scripts/run-mobile.js:8-9` bricht bei `android` ohne `ANDROID_HOME` mit Meldung ab |
| P-15 | ja | `package.json:21` `audit` inkl. `cd ./app && npm audit --omit=dev`; CI `pull-request-qa.yaml:222` ruft `npm run audit`; lokal grün |
| P-18 | ja | `devLoginPage.spec.js:75-89` klickt `dev-login-user-1`, erwartet `currentUser.id`/`roles` |
| P-19 | ja | `syncTriggers.spec.js:42-44` prüft `userLoadsOnStart === 1` |
| P-20 | ja | `sync.spec.js:166` `mockRejectedValueOnce` (Pull schlägt nur einmal fehl) |
| P-21 | ja | `failStatementsStartingWith` genutzt in `outbox.spec.js:194` und `database.spec.js:11` |
| P-22 | ja | `ui-kit/playground/sections/appFrame.vue:64` `icons.tracker.exercise` |
| V-2 | ja | `app/android/app/src/test` und `src/androidTest` existieren nicht mehr; keine `Example*Test.java` unter `app/android` |

Urteil: alle Befehle grün; alle valid/needs-regrouping-Findings behoben, R-15 nur teilweise (Wortlaut in `app-guidance.md:128`, rein dokumentarisch, kein Blocker).

### Simulator-Prüfung (2026-12-05)

- iOS-Build im Simulator grün, Anmeldung, Pille, Seitenmenü, Abmelden und Neustart mit gespeicherter Sitzung geprüft.
- Dabei gefunden und behoben: `UiAppFrame` erkannte Kopf-Slots nur beim ersten Rendern (computed auf `slots` ist nicht reaktiv) → nach der Anmeldung überdeckte der Menü-Knopf den Titel. Jetzt im Template ausgewertet, Regressions-Spec im Kit.

## Needs Decision

_leer_
