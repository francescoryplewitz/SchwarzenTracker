# Mobile-Login (Gerätelogin mit Bearer-Token)

Status: umgesetzt und reviewt (2026-12-13), Owner-Freigabe des Plans 2026-12-13. Review R-1 bis R-7 behoben; Simulator-Durchlauf offen (lokales Backend lief mit altem Code)
Branch: `etappe-0` (alle Etappen in einem PR)
Vorlage: Sanierung, Worktree `codex/mobile_app` (uncommitteter Stand, `docs/mobile-login.md`)

## Scope

Entscheidung Owner 2026-12-13 (Runde 1): Nur der **Dev-Weg** aus Sanierung wird übernommen. Die Entscheidung über den Produktions-IdP (Hydra/Kratos oder Cognito) bleibt offen; Gerätelogin mit Token, Login-Seite und native Anmelde-Plugins folgen erst danach.

### Feature Goal

Die App braucht lokal keinen Login mehr: Sie schickt keine Anmeldedaten, der Server nimmt in development einen festen Mock-Nutzer (wie Sanierung ohne Cognito-Variablen). Session-Cookie, CSRF und der Web-OIDC-Login entfallen ganz. Damit läuft ein gebündelter Build auf einem echten iPhone direkt gegen das lokale Backend (Tunnel auf Port 5001), der Tunnel-Modus über Vite fliegt raus.

### User Outcome

- Simulator und echtes Gerät öffnen die App sofort, angemeldet als Mock-Nutzer.
- Echtes iPhone: Tunnel auf das Backend, gebündelter Build mit `APP_API_URL`, `npx cap open ios`, ▶ in Xcode.
- Welcher Nutzer der Mock-Nutzer ist, steht in der Konfiguration (lokal z. B. Nutzer 3 mit den Produktivdaten).

### In Scope

- Backend: Dev-Auth ohne Session (Mock-Nutzer aus der Konfiguration, in Tests per Header wählbar), Entfernen von `session.js`, `csrf.js`, `oidc.js`, `/login`, `/callback`, `/logout`, `/api/csrf-token`, `/api/dev/users|config|logout` und der zugehörigen Pakete; Produktion lehnt bis zur IdP-Entscheidung jede nicht öffentliche Anfrage mit `401` ab
- Tests: `test/server.js` wählt den Nutzer per Header statt Cookie-Session, betroffene Integration-/Provider-Tests anpassen oder entfernen
- App: Dev-Login-Seite, Route `/login`, Router-Guard auf `me`, `loginAs`/`loadDevUsers`/`logout`, Abmelden in Seitenmenü und Profil entfernen; `withCredentials` entfernen
- Tunnel-Modus entfernen (`TUNNEL_URL`, `/api`-Proxy, `allowedHosts`)
- Doku: `docs/ENV.md` (Gerät, Mock-Nutzer), `app-guidance.md`, `AGENTS.md` (OIDC-Routen, öffentliche Routen), Roadmap

### Out of Scope

- Produktions-IdP, Gerätelogin mit Token, Login-Seite, `AuthSession`-Plugin, Secure Storage, Android-Custom-Tab (bis zur IdP-Entscheidung)
- Altes `frontend/` (Etappe 7)

### Expected UI Impact

Ja, nur Wegfall: Login-Seite und Abmelden verschwinden. Keine neue UI (Mockup abgelehnt).

## Codebase Grounding

### Integration Points

- App: `app/src/api/client.js` (axios, `withCredentials`, `X-App-Contract`), `app/src/session/currentUser.js` (Dev-Login, `logout`), `app/src/session/useLogout.js`, `app/src/pages/devLoginPage.vue`, `app/src/router.js` (Route `/login`), `app/src/offline/sync.js` (401 stoppt den Flush), `app/vite.config.js` (`__APP_API_URL__`), `app/capacitor.config.js`, `app/ios`, `app/android`
- Backend: `srv/server/authentication/index.js` (dev → `dev-auth.js`, sonst `oidc.js`), `oidc.js` (`openid-client`, Session-Login, `upsertUser`, Guard für alle Nicht-Public-Pfade), `session.js` (express-session, Cookie `st.sid`), `srv/server/csrf.js`, `srv/server.js`, `srv/constants/public-paths.js`, `srv/services/dev.js` + Route `/api/dev/*`
- IdP Produktion: eigener ORY Hydra/Kratos (`cory-idp`) auf dem Pi, Issuer `https://login.schwarzentracker.com`, `strategies.access_token: jwt`, PKCE erzwungen, Access 15 min, Refresh 720 h, Selbstregistrierung an. Vertraulicher Client `schwarzen-tracker` für das Web. Der Pi wird abgeschaltet.
- Daten: `User.externalId` = Hydra-`sub` (der migrierte Owner-Account ist Nutzer 3)

### Existing Patterns To Follow

- Sanierung: `frontend/mobile/src/session.js`, `api.js`, `pages/loginPage.vue`, `ios/App/App/AuthSessionPlugin.swift`, `AppViewController.swift`, `srv/server/authentication/mobile-token.js`, `srv/services/mobile/mobile-auth.js`, `docs/mobile-login.md`
- Hier: Fehler über `srv/server/api-errors.js` und Codes in `srv/constants/api-error-codes.js`, `authorize([USER_ROLES.USER])`, Client mappt Codes auf deutsche Texte, Kit-Komponenten für die Login-Seite

### Relevant Constraints

- Nutzertexte deutsch mit „Du“, Server/Logs englisch, keine Servermeldungen anzeigen
- Neue Env-/Build-Variablen in `docs/ENV.md`
- Neue UI nur aus dem Kit; Kit-Kandidaten zuerst im Kit
- Plugin-Änderungen: `npx cap sync`, native Projekte mit committen

### Initial Risk / Gap Signals

- IdP-Frage (F-1): Sanierung nutzt Cognito, hier läuft Hydra, und der Pi geht vom Netz
- Hydra gibt Refresh-Tokens nur mit Scope `offline_access`; Pfade heißen `/oauth2/auth`, `/oauth2/token`, `/oauth2/revoke` (Cognito: `/oauth2/authorize`)
- Hydra rotiert Refresh-Tokens: eine feste Sitzungsdauer wie Sanierungs `SESSION_DAYS` muss zur Hydra-Laufzeit passen
- Für die App braucht der IdP einen neuen öffentlichen Client mit Redirect `com.schwarzentracker.app://auth/callback`

### UI Grounding

- UI-01 Login-Seite `/login`, abgemeldet / abgelaufen / Fehler, iPhone-Hochformat; Analogon `devLoginPage.vue` und Sanierungs `loginPage.vue`

## UI Design & Mockups

Owner 2026-12-13: kein Mockup (`declined`). Keine neue UI, nur Wegfall von Login-Seite und Abmelden.

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Auflösung / Annahme |
|---|---|---|---|---|---|
| F-1 | Auth / Hosting | Welcher IdP? | blocking | answered | Owner: nur Dev-Weg übernehmen, Produktions-IdP bleibt offen |
| F-2 | API / Backend | Web-Login (Session, CSRF, `/login`, `/callback`, `/logout`) entfernen? | blocking | answered | Owner: ja, ganz entfernen |
| F-3 | Dev-Login | Nutzerauswahl behalten oder fester Mock-Nutzer? | blocking | answered | Owner: fester Mock-Nutzer wie Sanierung |
| F-4 | Zulassung | Zulassung neuer Nutzer | non-blocking | answered | Entfällt mit F-1 (kein Gerätelogin in diesem Schritt) |
| F-5 | Sitzungsdauer | Feste Login-Dauer | non-blocking | answered | Entfällt mit F-1 |
| F-6 | UI | Mockup der Login-Seite? | non-blocking | answered | Owner: nein |
| F-7 | Android | Android-Anmeldeweg | non-blocking | answered | Entfällt mit F-1 |
| F-8 | Mock-Nutzer | Welcher Nutzer ist der Mock-Nutzer? | non-blocking | answered | Owner bestätigt: `devUserId` in `.secrets.json` (development 1), lokal überschreibbar in `.secrets-private.json`, z. B. 3 für die Produktivdaten |
| F-9 | Tests | Wie wechseln Integrationstests den Nutzer ohne Session? | non-blocking | answered | Owner bestätigt: Header `x-dev-user-id`, nur in development/test ausgewertet; die App sendet ihn nie. Review R-1 (2026-12-13): nur noch mit `NODE_ENV=test` ausgewertet, damit ein Tunnel auf das Dev-Backend keinen Nutzerwechsel erlaubt |
| F-10 | Produktion | Was macht Produktion ohne IdP? | non-blocking | answered | Owner bestätigt: jede nicht öffentliche Anfrage `401 AUTHENTICATION_REQUIRED` (fail closed), bis der IdP entschieden ist |
| F-11 | App | Abmelden ohne Login | non-blocking | answered | Owner bestätigt: Abmelden in Seitenmenü und Profil entfernen, kommt mit dem Gerätelogin zurück |
| F-12 | Echtes Gerät | ngrok (Gratis) schaltet vor Browser-Anfragen eine Warnseite; die WebView der App bekommt dann HTML statt JSON | blocking | answered | Owner: ngrok mit Bezahlkonto, kein Code dafür |
| F-13 | App | Vor dem ersten Sync gibt es kein `me`; was zeigt die App? | non-blocking | assumed | Seiten laufen ohne `me` aus dem lokalen Bestand; Profil zeigt Name/E-Mail erst nach dem ersten Sync (leer statt Fehler). Bei `401` bleibt der Sync blockiert wie heute, ohne Weiterleitung |
| F-14 | Konfiguration | Was passiert mit `sessionSecret`, `csrfSecret`, `auth.*` und `SESSIONSECRET`/`CSRFSECRET`/`AUTH_*`? | non-blocking | assumed | Entfernen (aus `.secrets.json`, `set-private-secrets.js`, `docs/ENV.md`); der Produktions-IdP bringt seine Konfiguration später neu mit |

## Technical Plan

### Feature Sizing

Standard: mehrere Schichten (Backend-Auth, Services, Tests, App, Doku) und ein geänderter Vertrag (Anmeldung, entfernte Routen). Daher Paketplan nach `multi-agent-usage`.

### Zielbild (zero-tech-debt)

Es gibt genau einen Anmeldeweg, und der ist zustandslos: Jede Anfrage bekommt `req.user` aus der Datenbank. In development/test ist das der konfigurierte Mock-Nutzer (Tests: Header), in Produktion niemand, bis der IdP kommt. Kein Cookie, keine Session, kein CSRF, kein Web-Login, kein Dev-Login in der App, kein Tunnel-Sonderweg. Der spätere Gerätelogin setzt `req.user` aus dem Bearer-Token an derselben Stelle.

Entfernt ohne Ersatz (keine Konsumenten mehr außer dem toten `frontend/`):
- `srv/server/authentication/session.js`, `oidc.js`, `srv/server/csrf.js`, `srv/services/dev.js` (Nutzerliste, Config, Logout)
- Routen `/login`, `/callback`, `/logout`, `/api/csrf-token`, `/api/dev/users`, `/api/dev/config`, `/api/dev/logout`
- Pakete `express-session`, `memorystore`, `cookie-parser`, `csrf-csrf`, `openid-client`, `axios-cookiejar-support`, `tough-cookie`
- App: `devLoginPage.vue`, Route `/login`, Guard `requireUser`, `loadDevUsers`, `loginAs`, `logout`, `useLogout.js`, Abmelden in `appRoot.vue` und `profilePage.vue`, `withCredentials`
- Tunnel-Modus: `TUNNEL_URL` in `run-mobile.js`, `proxy`/`allowedHosts` in `app/vite.config.js`

Bleibt: `/api/dev/test/*` (Rollen-Tests), `authorize`, `APP_CONTRACT`-Header, CORS-Whitelist (WebView-Origin `capacitor://localhost` hat den Host `localhost`).

### Contract

Anmeldung (`srv/server/authentication/index.js`, ein Middleware-Schritt vor den Routen):

| Umgebung | Anfrage | `req.user` |
|---|---|---|
| development, test | ohne `x-dev-user-id` | Nutzer `env.devUserId` aus der DB |
| development, test | mit `x-dev-user-id: <Int>` | dieser Nutzer aus der DB |
| production | jede | keiner |

- `req.user` = `{ id, firstName, lastName, email, externalId, roles, locale }` aus `User`; Rollen und Sprache pro Anfrage aus der DB.
- Unbekannter Nutzer oder kein Nutzer bei nicht öffentlicher Route: `401 { code: 'AUTHENTICATION_REQUIRED', message }` über `sendAuthenticationRequiredError` (wie heute über `authorize`).
- Öffentliche Pfade: `/api/health`, `/api/version`, `/api/device`; `/api/dev/test/*` nur development/test.
- Services lesen `req.user.id` und `req.user.locale` statt `req.session.user.*`; `PATCH /api/user/locale` schreibt nur die DB.
- CORS `allowedHeaders` ohne `x-csrf-token`. Der Header `x-dev-user-id` braucht keine CORS-Freigabe (nur Node-Tests senden ihn).
- Konfiguration: `devUserId` in `.secrets.json` für development (1) und test (1), überschreibbar in `.secrets-private.json` (z. B. 3). `sessionSecret`, `csrfSecret`, `auth.*` entfallen.
- App: keine Anmeldedaten, keine Dev-Endpunkte; Fehlercodes unverändert.

### Applicable Guidance

- `.ai/detail-instructions/app-guidance.md` (WP3, WP4)
- `.ai/detail-instructions/vue-guidance.md` (WP3: Seiten ändern)
- `.ai/detail-instructions/frontend-tests-guidance.md` (WP3)
- `.ai/detail-instructions/srv-tests-guidance.md` (WP2)
- `.ai/detail-instructions/crud-operations.md` (WP1b: Service-Anpassungen, Fehlerformat)

### Arbeitspakete

**WP1a – Backend-Anmeldung zustandslos**
- Subagent: Implementierungs-Agent A
- Ziel: Anmeldung nach Contract, Session/CSRF/OIDC/Dev-Login raus
- Write-Scope: `srv/server.js`, `srv/server/authentication/*`, `srv/server/csrf.js` (löschen), `srv/server/headers.js`, `srv/constants/public-paths.js`, `srv/routes/system.js`, `srv/routes/dev.js`, `srv/services/dev.js` (löschen), `.secrets.json`, `scripts/set-private-secrets.js`, `package.json`/`package-lock.json` (Pakete entfernen)
- Abhängigkeiten: keine; parallel zu WP1b, WP3, WP4
- Verboten: `srv/services/*` außer `dev.js`, `test/`, `app/`
- Abnahme: Server startet in development, `GET /api/user/current` ohne Header liefert den Mock-Nutzer; Lint-Gate grün

**WP1b – Services auf `req.user`**
- Subagent: Implementierungs-Agent B
- Ziel: alle `req.session.user.*` → `req.user.*`; Locale-Update ohne Session
- Write-Scope: `srv/services/exercises.js`, `plans.js`, `workouts.js`, `users.js`, `srv/common/locale.js`
- Abhängigkeiten: keine (Contract fest); parallel zu WP1a
- Verboten: `srv/server/**`, `test/`, `app/`
- Abnahme: kein `req.session` mehr unter `srv/`

**WP2 – Backend-Tests**
- Subagent: Test-Agent
- Ziel: Test-Client wählt den Nutzer per `x-dev-user-id` statt Cookie-Session; Tests der entfernten Dev-Endpunkte durch Tests des neuen Contracts ersetzen (ohne Header → Mock-Nutzer, mit Header → dieser Nutzer, unbekannt → 401)
- Write-Scope: `test/**`
- Abhängigkeiten: sequenziell nach WP1a und WP1b
- Detail Instructions: `srv-tests-guidance.md`
- Abnahme: `npm run test:ci` und `npm run test:provider` grün

**WP3 – App ohne Login**
- Subagent: Implementierungs-Agent C
- Ziel: Dev-Login, Guard und Abmelden entfernen, `withCredentials` raus, F-13 umsetzen
- Write-Scope: `app/src/**`, `app/tests/**`
- Abhängigkeiten: keine; parallel zu WP1a/WP1b
- Detail Instructions: `app-guidance.md`, `vue-guidance.md`, `frontend-tests-guidance.md`
- Verboten: `ui-kit/`, `srv/`, `app/vite.config.js`
- Abnahme: `npm run test:frontend:coverage` grün, Lint grün

**WP4 – Tunnel-Modus raus, Doku**
- Subagent: Implementierungs-Agent D
- Ziel: Tunnel-Sonderweg entfernen; Doku für Mock-Nutzer, gebündelten Gerätebuild und entfernte Routen
- Write-Scope: `app/vite.config.js`, `scripts/run-mobile.js`, `docs/ENV.md`, `.ai/detail-instructions/app-guidance.md`, `AGENTS.md` (Abschnitt Backend Rules: OIDC-Routen und öffentliche Routen), `docs/migration-roadmap.md`
- Abhängigkeiten: keine; parallel
- Abnahme: kein `TUNNEL_URL`, kein `/api`-Proxy mehr; Gerätebuild dokumentiert (`APP_API_URL=https://<ngrok> npm run build:mobile`, `npx cap sync ios`, `npx cap open ios`)

### Ablauf

1. Parallel: WP1a, WP1b, WP3, WP4
2. Danach: WP2
3. Verification Agent: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:frontend:coverage`, `APP_API_URL=https://example.com npm run build:mobile`; Simulator-Start mit `npm run mobile:ios` (App öffnet ohne Login als Mock-Nutzer)
4. Review Agent (Diff gegen Plan und Contract), PR Review Agent (`pr-review`), Findings Validation Agent
5. Issue Fix Planning und Issue Fix Agents, falls validierte Findings
6. Final Verification Agent: dieselben Befehle wie in 3

## Definition of Done

- In-Scope → Pakete: Backend-Anmeldung → WP1a; Services → WP1b; Tests → WP2; App → WP3; Tunnel und Doku → WP4
- Contract umgesetzt: Mock-Nutzer ohne Header, Testnutzer per Header, Produktion 401, entfernte Routen antworten nicht mehr
- Kein `req.session`, kein Cookie-, CSRF- oder OIDC-Code und keine dieser Pakete mehr im Backend
- App ohne Dev-Login, `/login`, Guard und Abmelden; `withCredentials` entfernt
- Tunnel-Modus entfernt, Gerätebuild dokumentiert
- Annahmen F-13, F-14 sind dem Owner vorgelegt
- Tests: Backend-Integration und Provider (WP2), App-Specs (WP3)
- Befehle: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:frontend:coverage`, `npm run build:mobile`
- Unverändert: alle Domänen-Endpunkte und ihr Verhalten, Offline-Kern, Outbox (401 blockiert den Sync weiter), App-Contract-Header, Datenmigration

## Needs Decision

Leer.
