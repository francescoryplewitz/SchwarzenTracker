# Migrations-Roadmap

Stand: 2026-12-05

Ziel: SchwarzenTracker wird eine Mobile-only-App auf Capacitor-Basis mit eigenem UI Kit. Das bestehende Web-Frontend wird nicht weiterentwickelt und am Ende gelöscht. Bestandsdaten werden einmalig am Schluss aus dem Produktiv-Backup migriert, bis dahin gibt es keine Rücksicht auf Abwärtskompatibilität.

## Arbeitsweise

- Jede Etappe läuft in einer eigenen Session mit eigenem Branch und PR.
- Jede Etappe beginnt mit einer Planung, die der Owner freigibt, bevor Code entsteht.
- Diese Datei ist das gemeinsame Gedächtnis: Am Ende jeder Etappe werden Status und neue Entscheidungen hier nachgetragen.
- Jede Domänen-Etappe startet mit einer Bestandsaufnahme der Domäne: was bleibt, was fliegt raus, was wird erweitert.
- Gebaut wird pro Feature als vollständiger Durchstich: Prisma-Modell, Route, Service, Integrationstest, Provider-Test, Fixture und MSW-Handler, lokaler Store und Sync, Komponente, Komponententest.
- `frontend/` (alt) bleibt bis Etappe 7 als Nachschlagewerk liegen und wird nicht mehr verändert.

## Quellprojekte

Beide werden nur gelesen, nie verändert.

| Quelle | Pfad | Wird übernommen |
|---|---|---|
| VELO | `/Users/rypl/Documents/VELO` | UI-Kit-Methodik (`business-ui/`), Repo- und Backend-Struktur, `custom-prisma-handler/`, Teststrategie, PR-Pipeline, Agenten-Doku |
| Svenja Mobile | `/Users/rypl/Documents/Sanierung-worktrees/mobile_app` | Capacitor-Aufbau (`frontend/mobile/`, `frontend/capacitor.config.js`), App-Frame, Offline-Kern (`frontend/mobile/src/offline/`), Liquid-Glass-Tokens (`frontend/src/css/components/_uiKit.scss`), Mobile-Bausteine (`frontend/src/components/common/ui/`), Vertrags-Header, CI-Jobs für Native-Builds |

Nicht übernehmen: BRALE-Schriften und -Farben, App-ID und Development-Team aus Svenja, die offene CORS-Konfiguration, die eingecheckte `.secrets.json`, alle fachlichen Module beider Projekte. VELOs Datentabelle und Rich-Text (Tiptap) kommen laut Owner (2026-12-05) doch ins Kit, damit sie für spätere Features bereitstehen.

## Entscheidungen

| Thema | Entscheidung |
|---|---|
| Plattform | Mobile only, Smartphone zuerst |
| Kit-Quelle | VELO (aktuellster Stand), nicht das Sanierung-Template |
| Kit-Design | Liquid Glass nach Svenja im Corporate Design des Owners (Quelle `/Users/rypl/Documents/landingpage/brand/`): Navy, Slate und Mint, Schrift Jost, dunkel als Standard und hell unterstützt. Die visuelle Übersicht wurde am 2026-12-05 freigegeben (Version 1, Mockups in `.ai/features/etappe-1-ui-kit/mockups/`) |
| Offline | Die gesamte App ist offline nutzbar: Übungen, Trainingspläne, Workouts, Statistiken |
| Sprache | Deutsch und Englisch bleiben |
| Navigation | Untere Leiste als Glas-Pille |
| Backend | Bleibt und wird auf VELO-Stand gehoben, kein Neubau |
| Migrationen | `custom-prisma-handler` ersetzt `prisma/migrations`. Das Entfernen von `prisma/migrations` hat der Owner am 2026-12-05 freigegeben („erlaube ich dir“). Die Freigabe gilt nur für das Entfernen des Ordners und der alten Migrationsskripte in Etappe 0, nicht für Eingriffe in die Produktiv-Datenbank |
| Deployment | Wird später entschieden |
| Secrets | Bleiben, wo sie sind (`.secrets.json` im Git, Kopie ins Docker-Image). Owner-Entscheidung 2026-12-05. Session- und CSRF-Secret kommen aus der Konfiguration, Produktion setzt `SESSIONSECRET` und `CSRFSECRET` |
| API | Alle JSON-Routen unter `/api`, nur `/login`, `/callback`, `/logout` an der Wurzel. Fehler immer als `{ code, message, fieldErrors? }` mit englischer `message`, der Client übersetzt die Codes. Validierung antwortet mit 422 |
| Seed | Beim Start nur in Entwicklung und Test. Produktion: `npm run db:seed` von Hand nach dem Deployment (nur System-Übungen und -Pläne) |
| Prisma | Version 7 mit `@prisma/adapter-pg` und `prisma.config.js`. Override für `effect` nötig, bis Prisma eine sichere Version mitbringt |
| Lizenzen | EPL-2.0 ist erlaubt (Owner 2026-12-05) |
| CI | GitHub Actions `pull-request-qa.yaml`. Der Frontend-Job ist bis Etappe 2 nicht blockierend |
| UI Kit | Eigenes Paket `ui-kit/` (`@schwarzentracker/ui-kit`) ohne Build-Schritt, die App kompiliert die Quellen. Neue UI entsteht nur aus dem Kit; fehlende Bausteine kommen zuerst ins Kit. Einstieg für Agenten: `ui-kit/ai-instructions/index.md` |
| Kit-Umfang | Neben den geplanten Bausteinen gehören Datentabelle, Rich Text (Tiptap), Seitenmenü und Dirty-Guard ins Kit (Owner 2026-12-05). Rich Text liegt im eigenen Einstieg `./rich-text`; Tiptap und DOMPurify sind optionale peerDeps |
| Speichern | Kit-Eingaben senden Commit-Events, `useFieldPatch` patcht einzelne Felder über ein injiziertes `patch` und kennt weder API noch Store |

Offen:

- Login auf dem Gerät: wird zu Beginn von Etappe 2 entworfen. Es kommt ein anderer IDP als bisher (Owner 2026-12-05), Ausgangspunkt ist PKCE, Tokens im sicheren Gerätespeicher, zentrale 401-Behandlung im API-Client.
- Konfliktregel für Offline-Schreibzugriffe: wird in Etappe 2 festgelegt.

## Etappen

| # | Etappe | Status |
|---|---|---|
| 0 | Fundament | in Review (Branch `etappe-0`) |
| 1 | UI Kit | umgesetzt und reviewt (Branch `etappe-0`, alle Etappen in einem PR, Plan `.ai/features/etappe-1-ui-kit.md`) |
| 2 | App-Gerüst und Offline-Kern | offen |
| 3 | Übungen | offen |
| 4 | Trainingspläne | offen |
| 5 | Workouts | offen |
| 6 | Statistiken | offen |
| 7 | Abschluss | offen |

### 0 Fundament

- Toten Code und Template-Reste entfernen: `srv/modules/`, `srv/jobs/`, `srv/common/helper.js`, `srv/common/axios.js`, `mockserver/`, `idp/`, `input-validation-v2.js`, tote Skripte, wdio-Reste.
- Ungenutzte Abhängigkeiten entfernen (unter anderem aws-sdk, canvas, sharp, archiver, pdf-vue3, morgan), Test-Abhängigkeiten nach `devDependencies`.
- `custom-prisma-handler/` und `scripts/set-schema.js` aus VELO übernehmen, `db:*`-Skripte anlegen, `prisma/migrations` entfernen, Prisma-Versionen angleichen.
- Session- und CSRF-Secret aus der Konfiguration lesen. Secrets bleiben laut Owner im Git und im Image.
- Backend auf VELO-Konventionen heben: Fehlervertrag mit Fehlercodes statt deutscher Texte, ein API-Präfix, `authorize` auf allen Routen, Seed nicht bei jedem Start.
- Node 22, Lint-Regeln aus VELO (Backend-Gate).
- PR-Pipeline nach VELO: Backend-Tests, Provider-Tests, Frontend-Tests, Lint, Audit, Lizenzprüfung.
- Agenten-Doku auf VELO-Stand bringen und den Widerspruch in `CLAUDE.md` auflösen (Commit-Events statt 500-ms-Debounce).

Fertig, wenn: Backend-Tests laufen grün über den Handler ohne `prisma/migrations`, die Pipeline läuft auf einem PR.

Ergebnis (2026-12-05): Plan und Findings in `.ai/features/etappe-0-fundament.md`. Für den Owner nach dem Merge:
- `npm ci` und `npm run db:init` (Prisma 7 erzeugt den Client nicht mehr automatisch).
- Entwicklungs-DB: `npm run db:plan`, danach `npm run db:apply`. Die alte Tabelle `_prisma_migrations` taucht als zu löschen auf.
- Produktion: `SESSIONSECRET` und `CSRFSECRET` setzen, sonst startet der Container nicht. Nach dem Deployment `npm run db:seed`.
- Hinweise für spätere Etappen stehen im Plan-Dokument unter „Hinweise für spätere Etappen“.

### 1 UI Kit

- Zuerst: visuelle Übersicht aller geplanten Elemente zur Freigabe durch den Owner.
- Eigenes Paket nach VELO-Methodik: Tokens, globales SCSS, Commit-Events, Feld-PATCH, Icon-Map, Playground, Agenten-Doku.
- Tokens und Glass-Regeln nach Svenja, eigene Farben und Schrift.
- Bausteine: aus VELO die Eingaben, Aktionen, Badges, Hinweise, Leerzustand und Dialoge; nach Svenja-Vorbild Touch-Zeile, Listen-Gruppe, Karte, Panel und Bottom-Sheet, Tab-Pille, Suchleiste, Auswahl als Sheet; neu für den Tracker Zahlen- und Gewichtsauswahl, Timer-Anzeige, Diagramm.
- Beschriftungen kommen immer über Props, damit beide Sprachen funktionieren.
- Komponententests und Playground.

Ergebnis (2026-12-05): Kit in `ui-kit/` mit Playground (`npm run start:ui-kit`), Tests (`npm run test:ui-kit`) und Agenten-Doku (`ui-kit/ai-instructions/`). Umsetzungsstand und offene Review-Punkte stehen im Plan unter „Umsetzungsstand“.

### 2 App-Gerüst und Offline-Kern

- Capacitor-App nach Svenja-Aufbau mit reinem Vite und Quasar als Plugin, iOS- und Android-Projekt.
- Frame mit Safe-Areas, untere Glas-Pille, Seiten-Wrapper.
- API-Client mit Vertrags-Header und Login auf dem Gerät.
- Offline-Kern: SQLite mit Migrationen, Sync, Outbox, Verbindungsstatus.
- i18n mit Deutsch und Englisch.
- CI-Jobs für Web- und Native-Build.

### 3 Übungen

Erste Domäne und Referenz für alle weiteren. Bestand: Bibliothek mit Suche und Filtern, Detail mit Varianten und Muskel-Diagramm, eigene Übungen, Kopieren, Favoriten.

### 4 Trainingspläne

Bestand: Bibliothek und eigene Pläne, Übungen mit Sätzen, Wiederholungen, Gewicht, Pause und A/B-Tag, Sortieren, Kopieren, Favoriten. Datenmodell bereinigen: Satz-Ziele sind heute in `PlanExercise` und `PlanExerciseSet` doppelt gespeichert.

### 5 Workouts

Bestand: Start mit A/B-Vorschlag, Sätze mit Vorbelegung, Gewichts- und Wiederholungsauswahl, Pausentimer, Pause und Fortsetzen, Abbruch, Notizen mit Historie, Ausführungs-Feedback, Zusammenfassung mit Bestleistungen, Historie. Datenmodell prüfen: `ExerciseNote` und `ExerciseNoteHistory` überschneiden sich.

### 6 Statistiken

Bestand: Workouts pro Woche, Übungs-Trend mit Top-Satz und e1RM, Muskelgruppen-Index. Backend-Tests fehlen heute vollständig.

### 7 Abschluss

- Bestandsdatenmigration aus dem Produktiv-Backup, das der Owner bereitstellt.
- Altes `frontend/` und alle verbliebenen Altlasten löschen.
- Deployment-Strategie.
