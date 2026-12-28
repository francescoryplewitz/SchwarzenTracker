# Migrations-Roadmap

Stand: 2026-12-18

Ziel: SchwarzenTracker wird eine Mobile-only-App auf Capacitor-Basis mit eigenem UI Kit. Das bestehende Web-Frontend wird nicht weiterentwickelt und am Ende gelöscht. Bestandsdaten werden einmalig am Schluss aus dem Produktiv-Backup migriert, bis dahin gibt es keine Rücksicht auf Abwärtskompatibilität.

## Arbeitsweise

- Jede Etappe läuft in einer eigenen Session. Alle Etappen gehen in einen gemeinsamen Branch und PR (Owner 2026-12-05).
- Jede Etappe beginnt mit einer Planung, die der Owner freigibt, bevor Code entsteht.
- Diese Datei ist das gemeinsame Gedächtnis: Am Ende jeder Etappe werden Status und neue Entscheidungen hier nachgetragen.
- Jede Domänen-Etappe startet mit einer Bestandsaufnahme der Domäne: was bleibt, was fliegt raus, was wird erweitert.
- Gebaut wird pro Feature als vollständiger Durchstich: Prisma-Modell, Route, Service, Integrationstest, Provider-Test, Fixture und MSW-Handler, lokaler Store und Sync, Komponente, Komponententest.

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
| Secrets | Bleiben, wo sie sind (`.secrets.json` im Git, Kopie ins Docker-Image). Owner-Entscheidung 2026-12-05. Session- und CSRF-Secret entfallen mit der zustandslosen Anmeldung (2026-12-13) |
| API | Alle JSON-Routen unter `/api`, nur `/login`, `/callback`, `/logout` an der Wurzel. Fehler immer als `{ code, message, fieldErrors? }` mit englischer `message`, der Client übersetzt die Codes. Validierung antwortet mit 422 |
| Seed | Nie beim Serverstart, in keiner Umgebung. Nur `npm run db:seed` von Hand (System-Übungen und -Pläne; ein Standardnutzer nur, wenn es noch keinen Nutzer gibt; Owner 2026-12-23) |
| Prisma | Version 7 mit `@prisma/adapter-pg` und `prisma.config.js`. Override für `effect` nötig, bis Prisma eine sichere Version mitbringt |
| Lizenzen | EPL-2.0 ist erlaubt (Owner 2026-12-05) |
| CI | GitHub Actions `pull-request-qa.yaml`. Der Frontend-Job testet seit Etappe 2 die neue App `app/` und blockiert. Web-Build bei jedem PR. Keine nativen Builds in CI (macOS-Runner zu teuer), iOS und Android werden lokal gebaut |
| UI Kit | Eigenes Paket `ui-kit/` (`@schwarzentracker/ui-kit`) ohne Build-Schritt, die App kompiliert die Quellen. Neue UI entsteht nur aus dem Kit; fehlende Bausteine kommen zuerst ins Kit. Einstieg für Agenten: `ui-kit/ai-instructions/index.md` |
| Kit-Umfang | Neben den geplanten Bausteinen gehören Datentabelle, Rich Text (Tiptap), Seitenmenü und Dirty-Guard ins Kit (Owner 2026-12-05). Rich Text liegt im eigenen Einstieg `./rich-text`; Tiptap und DOMPurify sind optionale peerDeps |
| Kit-Reduktion | Datentabelle, Rich Text, Checkbox, Zahlen- und Datumsfeld und Fehlerliste sind aus dem Kit entfernt, weil die App sie nicht nutzt (Owner 2026-12-15). Tiptap und DOMPurify sind keine Abhängigkeiten mehr |
| Kit und App | Das Kit enthält nur allgemeine Grundelemente. Anzeigen (Charts, Muskelkarte, Kennzahl-Kacheln) liegen in `app/src/components/display/`, fachliche Zusammensetzungen (Satzzeile, Legende, Karte des laufenden Workouts) bei ihrer Domäne in der App; sie dürfen eigenes CSS aus `--ui-*`-Tokens tragen. Tokens: drei Radien, zwei Abstände, zwei Schriftgrößen, ein Mint, keine Verläufe, kein Leuchten. Abstände in der App nur über die Kit-Klassen `.ui-mt-*`/`.ui-mb-*`, keine Quasar-Hilfsklassen (Owner 2026-12-17) |
| Speichern | Kit-Eingaben senden Commit-Events, `useFieldPatch` patcht einzelne Felder über ein injiziertes `patch` und kennt weder API noch Store |
| Login auf dem Gerät | Anmeldung mit Apple oder Google, siehe Zeile „Anmeldung“ (löst die reine Dev-Auth vom 2026-12-05 ab) |
| Offline-Konflikte | Das Gerät gewinnt: offline gemachte Änderungen überschreiben beim Sync den Serverstand (Owner 2026-12-05) |
| App | Eigenes Paket `app/` (`com.schwarzentracker.app`, „SchwarzenTracker“), Capacitor 8 mit reinem Vite. Untere Pille: Workouts (bis 2026-12-22 „Training“), Pläne, Übungen, Statistik; Profilbild, Sprache, Abmelden und Konto löschen im Seitenmenü (Owner 2026-12-05) |
| Offline-Daten | Vollständige Kopie der Nutzerdaten auf dem Gerät. Pro Domäne ein Snapshot-Endpunkt, die App ersetzt ihre Tabelle bis auf Datensätze mit offenen Outbox-Einträgen. Das Gerät vergibt UUIDs, Creates sind idempotent (Owner 2026-12-05, Regeln in `crud-operations.md` und `app-guidance.md`) |
| Vertrags-Header | Jede `/api`-Anfrage außer den öffentlichen und `/api/dev/*` sendet `X-App-Contract: 1`; fehlend 400, veraltet 426. |
| Sichtbarkeit Übungen | Ein Nutzer sieht nur System-Übungen und seine eigenen; der Snapshot liefert genau diese (Owner 2026-12-07) |
| Übungs-Varianten und -Bilder | Entfernt samt Modellen, Endpunkten und UI; die Video-URL bleibt (Owner 2026-12-07) |
| Löschen verwendeter Übungen | Steckt eine eigene Übung in einem Plan oder im Workout-Verlauf, lehnt der Server das Löschen mit `409 EXERCISE_IN_USE` ab; die App zeigt den Eintrag als „Nicht übertragen“ mit Grund. Seit Etappe 4 verhindert die App das Löschen einer Übung aus einem eigenen Plan schon lokal (Owner 2026-12-07, Etappe 4 #15) |
| Nicht übertragene Einträge | Eigene Seite `/unsent` mit Einträgen je Domäne („Erneut senden“, „Verwerfen“), Zähler am Menü-Knopf und im Seitenmenü, Hinweis-Banner auf Domänen-Listen (Owner 2026-12-07, Mockup UI-07 V2) |
| Sichtbarkeit Pläne | Ein Nutzer sieht nur System-Pläne und seine eigenen; der Snapshot liefert genau diese, fremde Pläne antworten `404` (Owner 2026-12-07, Etappe 4 #1) |
| Satz-Ziele | Nur gleichförmig in `PlanExercise` (Sätze, Wiederholungsbereich, Zielgewicht, Pause); `PlanExerciseSet` ist entfernt (Owner 2026-12-07, Etappe 4 #2) |
| Workouts und Pläne | Workouts sind vom Bestand eines Plans entkoppelt: `Workout.planId` und `WorkoutSet.planExerciseId` sind optional mit `onDelete: SetNull`, `WorkoutSet.exerciseId` zeigt direkt auf die Übung. Plan und Plan-Übung lassen sich löschen, Verlauf und Statistik bleiben (Owner 2026-12-07, Etappe 4 #3) |
| Plan-Übungen | Eigene Geräte-UUID statt Adressierung über `exerciseId`; dieselbe Übung darf mehrfach in einem Plan stehen (Owner 2026-12-07, Etappe 4 #4) |
| Sortieren | Griff an jeder Karte (`UiSortableList`, Ziehen im Kit), Reihenfolge als Zustand `PUT /api/plans/:id/exercise-order` (Owner 2026-12-07, Etappe 4 #8, #9); der eigene Sortiermodus ist entfallen (Owner 2026-12-22, Plan-Bearbeitung) |
| Detailseiten | Ohne Hauptnavigation, mit eigener Leiste `UiActionBar` aus Zurück und Seiten-Aktionen (Owner 2026-12-22) |
| Entwicklungs-DB Etappe 4 | Für das neue Schema (`WorkoutSet.exerciseId` Pflicht, `PlanExerciseSet` entfernt) wird die Entwicklungs-DB zurückgesetzt statt befüllt (Owner 2026-12-07, ND-1) |
| Workouts offline | Das Gerät rechnet den ganzen Ablauf (Sätze, Vorbelegung, Zeitstempel, Pausenzeit, Bestleistungen) und vergibt alle IDs; der Server speichert Zustand und Geräte-Zeitstempel als Feld-PATCHes und prüft nur Form, Besitz und Sichtbarkeit. Keine Aktions-Endpunkte mehr (Owner 2026-12-11, Etappe 5 #1) |
| Vorbelegung | Auf dem Gerät aus dem Verlauf: gleicher Satz der gleichen Plan-Übung im letzten abgeschlossenen Workout, sonst der gleichen Übung, sonst das Ziel; `PlanExerciseProgressSet` ist entfernt (Owner 2026-12-11, Etappe 5 #2) |
| Notizen | Eine Tabelle `ExerciseNote` (frühere Historie) in der Übungs-Domäne, Kind-Datensätze unter `/api/exercises/:id/notes`, im Übungs-Snapshot eingebettet; die Kopie der neuesten Notiz ist entfernt (Owner 2026-12-11, Etappe 5 #3) |
| Ausführungs-Feedback | Ein Wert je Nutzer und Übung in der Übungs-Domäne (`executionFeedback` im Snapshot, `PUT /api/exercises/:id/execution-feedback`) (Owner 2026-12-11, Etappe 5 #4, #26) |
| Bestleistungen | Je Übung gegen alle früheren abgeschlossenen Workouts (bestes Gewicht, bei gleichem Gewicht mehr Wdh.), auf dem Gerät gerechnet (Owner 2026-12-11, Etappe 5 #5, #29) |
| Pausentimer | Lokale Benachrichtigung (`@capacitor/local-notifications`) und Vibration (`@capacitor/haptics`) beim Ablauf (Owner 2026-12-11, Etappe 5 #6). Seit dem Feature Pausentimer (Owner 2026-12-18, `.ai/features/pausentimer.md` #4): Benachrichtigung mit Ton auch bei offener App und auch nach der Aufwärm-Pause; Android sekundengenau, sofern „Wecker & Erinnerungen“ erlaubt ist (die App fragt einmal, sonst ungefähr). Das löst „Android ungefähr“ (ND-1, Owner 2026-12-12) ab |
| Timer-Anzeige | Laufzeit und Pause stehen dauerhaft in einer schwebenden Leiste unten (`UiTimerBar`); `UiRestTimer` und `UiDurationDisplay` sind entfernt (Owner 2026-12-18, Pausentimer UI-01 V1) |
| Aufwärmen | Je Übung eines Workouts ein Datensatz `WorkoutExercise` (Geräte-UUID, `warmupRestSeconds` als Kopie aus dem Plan, `warmupCompletedAt`), synchronisiert wie Sätze; `PlanExercise.warmupRestSeconds` optional, ohne Wert gilt die Satzpause. Sichtbar nur im laufenden Workout, nicht in Zusammenfassung und Statistik; kein Backfill für alte Workouts (Owner 2026-12-18, Pausentimer #2, #3, #11, #21) |
| Live Activity | iOS zeigt das laufende Workout in Dynamic Island und auf dem Sperrbildschirm (nur Anzeige, keine Knöpfe): eigenes Capacitor-Plugin `WorkoutActivity` im App-Target und Widget-Target `WorkoutActivityWidget`; Deployment-Target iOS 16.2. Kein Android-Gegenstück (Owner 2026-12-18, Pausentimer #5, #8, #15, UI-03 V1) |
| Workout-Führung | Das laufende Workout hat eine geführte Ansicht (ein Schritt = Aufwärmen oder ein Satz) und eine Übersicht aller Übungen (`?view=overview`). Es ist frei anpassbar (Sätze und Übungen hinzufügen und entfernen, Übungen sortieren, „Später machen“), ohne in den Trainingsplan zurückzuschreiben. Die Reihenfolge steht in `WorkoutSet.sortOrder`, es gibt keine Schemaänderung. Workouts ohne Workout-Übungen (vor dem Aufwärm-Modell gestartet) sind nicht anpassbar (Owner 2026-12-21, `.ai/features/workout-fuehrung.md`) |
| Anmeldung | Pflichtkonto über „Mit Apple anmelden“ oder „Mit Google anmelden“, iOS und Android. Das eigene Backend prüft das ID-Token und führt Sitzungen (Schlüssel als Bearer-Token, in der DB nur als Hash, 90 Tage ohne Nutzung); kein weiterer Dienst, keine Cookies, keine Anbieter-Tokens in der DB. In development/test bleibt der Mock-Nutzer `devUserId` für Anfragen ohne `Authorization`. Löst den reinen Dev-Weg vom 2026-12-13 ab (Owner 2026-12-23) |
| Statistiken | Auf dem Gerät aus dem lokalen Verlauf gerechnet, die Endpunkte `/api/stats/*` sind entfernt. Bereiche Training (Ø pro Woche, Workouts, Volumen pro Woche), Übungen (Top-Satz und e1RM je Workout) und Muskelgruppen (abgeschlossene Sätze pro Woche; der frühere Muskelgruppen-Index ist entfernt); Einstieg „Fortschritt“ aus der Übungsdetailseite (Owner 2026-12-12, Etappe 6 #2–#4). Seit 2026-12-28: Zeitraum frei wählbar statt 8/12/24 Wochen, Übungen als Karussell nach Häufigkeit oder Volumen, Diagramme mit y-Achse und Auswahl per Finger |
| Entwicklungs-DB Etappe 5 | Für das neue Schema (Notizen, ohne `PlanExerciseProgressSet`, `startedAt` ohne Default, Indizes) wird die Entwicklungs-DB zurückgesetzt statt befüllt (Owner 2026-12-11, Etappe 5 #21) |

## Etappen

| # | Etappe | Status |
|---|---|---|
| 0 | Fundament | in Review (Branch `etappe-0`) |
| 1 | UI Kit | umgesetzt und reviewt (Branch `etappe-0`, alle Etappen in einem PR, Plan `.ai/features/etappe-1-ui-kit.md`) |
| 2 | App-Gerüst und Offline-Kern | umgesetzt und reviewt (Branch `etappe-0`, Plan `.ai/features/etappe-2-app-geruest.md`) |
| 3 | Übungen | umgesetzt und reviewt (Branch `etappe-0`, Plan `.ai/features/etappe-3-uebungen.md`) |
| 4 | Trainingspläne | umgesetzt und reviewt (Branch `etappe-0`, Plan `.ai/features/etappe-4-trainingsplaene.md`) |
| 5 | Workouts | umgesetzt und reviewt (Branch `etappe-0`, Plan `.ai/features/etappe-5-workouts.md`) |
| 6 | Statistiken | umgesetzt (Branch `etappe-0`, Plan `.ai/features/etappe-6-statistiken.md`) |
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

Ergebnis (2026-12-05): App in `app/` mit Dev-Anmeldung, Rahmen, Pille, Verbindungsanzeige, Offline-Kern (SQLite, Outbox, Sync) und i18n; im iOS-Simulator geprüft (Anmeldung, Navigation, Seitenmenü, Abmelden), Android-Build grün. Regeln für Agenten in `.ai/detail-instructions/app-guidance.md`. Hinweise für Etappe 3:
- Erste Domäne braucht: Migration v2 mit der Tabelle, Snapshot-Endpunkt, Create mit Geräte-UUID (idempotent), `registerPull` und `registerSender`.
- Ein echtes Gerät im WLAN geht erst mit dem richtigen Login (Session-Cookie `sameSite: lax`).
- Offene Kit-Kandidaten: Ladezustand für Seiten (Login nutzt vorerst `q-spinner`).

### 3 Übungen

Erste Domäne und Referenz für alle weiteren. Bestand: Bibliothek mit Suche und Filtern, Detail mit Varianten und Muskel-Diagramm, eigene Übungen, Kopieren, Favoriten.

Ergebnis (2026-12-07): Backend mit Snapshot `GET /api/exercises/snapshot` (System + eigene), idempotentem Create mit Geräte-UUID (Validierungstyp `UUID`), `PUT /api/exercises/:id/favorite`, `409 EXERCISE_IN_USE`; Varianten, Bilder und die alten Listen-, Detail-, Fork- und Favoriten-Endpunkte sind entfernt. Kit mit `UiMuscleMap`, `UiFieldRow` und Erweiterungen (`UiListRow`, `UiStatusBadge`, `UiSelectField`, `UiSideMenu`, Icons). App mit SQLite-Migration v2, Domänen-Modul `app/src/exercises/exerciseStore.js` (Referenz für weitere Domänen), Seiten Liste und Detail (Suche, Filter, Anlegen, Autosave, Kopieren, Favorit, Löschen) und der Seite „Nicht übertragen“. Regeln in `app-guidance.md` und `crud-operations.md`. Für den Owner:
- Entwicklungs-DB: `db:apply` ist gelaufen (2026-12-07).
- Im iOS-Simulator geprüft (2026-12-07): Liste, Suche, Filter, Favorit, Kopieren, Bearbeiten, Anlegen, Löschen, 409 mit „Nicht übertragen“ und Verwerfen. Offline/online nur durch Tests abgedeckt. Abweichungen zu den Mockups S-1 bis S-4 behoben: Seitenaktionen von `UiAppPage` stehen in der Kopfzeile von `UiAppFrame` (Zurück ersetzt das Menü), `UiIconButton active`, `UiActionMenu variant`; Details im Etappen-Plan.
- Lokaler Start: Docker-MinIO belegt Port 9001, der Vite-Dev-Server läuft deshalb standardmäßig auf Port 10000 (Owner 2026-12-13).

Hinweise für Etappe 4 (alle erledigt in Etappe 4):
- Die Übungsauswahl für Pläne liest die lokale Tabelle `exercises` über `listExercises()`. Erledigt.
- Plan-Muskel-Diagramm mit `UiMuscleMap` und Balken-Legende (Mockup UI-06 V1); die Einheiten-Beschriftung der Legende (`legendUnitLabel`) kommt erst dann ins Kit. Erledigt (`legend="bars"`, `legendUnitLabel`).
- Sobald Pläne lokal liegen, verhindert die App das Löschen einer in einem Plan verwendeten Übung schon lokal; `409 EXERCISE_IN_USE` bleibt als Server-Regel. Erledigt (lokale Lösch-Sperre mit Hinweis in der Übungsdetailseite).
- Bekannte Lücke (Review Etappe 3, F-15): `addExercise` in `srv/services/plans.js` prüft nur die Existenz der Übung, nicht ihre Sichtbarkeit. Behoben: Anlegen von Plan und Plan-Übung prüft die Sichtbarkeit über `visibleWhere` (`422 INVALID_OPTION`).

### 4 Trainingspläne

Bestand: Bibliothek und eigene Pläne, Übungen mit Sätzen, Wiederholungen, Gewicht, Pause und A/B-Tag, Sortieren, Kopieren, Favoriten. Datenmodell bereinigen: Satz-Ziele sind heute in `PlanExercise` und `PlanExerciseSet` doppelt gespeichert.

Ergebnis (2026-12-07): Backend mit Snapshot `GET /api/plans/snapshot` (System + eigene, Plan-Übungen eingebettet), idempotentem Create mit Geräte-UUID für Plan und Plan-Übung (Kopieren = Create mit vollständigen Plan-Übungen), `PUT /api/plans/:id/favorite`, `PUT /api/plans/:id/exercise-order`, Plan-Übungen unter `/api/plans/:id/exercises/:planExerciseId`, Sichtbarkeitsprüfung der Übungen (F-15); Listen-, Detail-, Copy- und alte Favoriten-/Reorder-Endpunkte sowie `PlanExerciseSet` sind entfernt, `srv/services/plans.js` braucht keine `max-lines`-Ausnahme mehr. Workouts sind vom Plan entkoppelt (`WorkoutSet.exerciseId`, `SetNull`), `409 EXERCISE_IN_USE` gilt auch bei Workout-Verlauf. Kit mit `UiSortableList`, `UiToast`/`useUiToast`, Balken-Legende in `UiMuscleMap`, Bereichsmodus und leerem Wert in `UiNumberPickerSheet`, `UiListRow number`, `UiFieldRow muted`, `UiActionButton pill`. App mit SQLite-Migration v3 (`plans`, `planExercises`), Domänen-Modul `app/src/plans/planStore.js` (Regel „gehaltener Plan“ für Domänen mit Kind-Datensätzen), Seiten Liste, Detail, Plan-Übung und Sortiermodus (`/plans/:id/order`) sowie lokaler Lösch-Sperre für Übungen in eigenen Plänen. Regeln in `app-guidance.md` und `crud-operations.md`. Für den Owner:
- Entwicklungs-DB zurücksetzen (ND-1): `npm run db:reset`; danach legt der Server-Start die Dev-Nutzer, System-Übungen und -Pläne neu an.
- Simulator-Durchlauf und Reviews folgen; Stand und Findings im Etappen-Plan unter „Umsetzungsstand“.

Hinweise für Etappe 5 (erledigt in Etappe 5 bis auf P-10):
- Workout-Sätze liefern `exercise` statt `planExercise.exercise`; `Workout.planId` und `WorkoutSet.planExerciseId` können `null` sein, `Workout.planName` bleibt die Anzeige-Quelle (#24). Erledigt (`planName` als Kopie, gelöschter Plan bzw. entfernte Plan-Übung → `null`).
- Bestleistungen eines Workouts ohne Plan bleiben leer, weil sie über `planExerciseId` verglichen werden; neu über `exerciseId` klären (#26). Erledigt (je Übung gegen alle früheren Workouts, auf dem Gerät).
- `PlanExerciseProgressSet` hängt weiter an der Plan-Übung und gehört fachlich zu Workouts; Zuordnung prüfen. Erledigt (entfernt, Vorbelegung aus dem Verlauf).
- `ExerciseNote` und `ExerciseNoteHistory` auf Überschneidung prüfen (siehe Abschnitt 5). Erledigt (eine Tabelle `ExerciseNote`).
- Die `max-lines`-Ausnahme für `srv/services/workouts.js` in `.eslintrc.gate.js` auflösen. Erledigt (keine `max-lines`-Ausnahme mehr).
- Workouts liegen dann lokal: die lokale Lösch-Sperre für Übungen um den Workout-Verlauf erweitern. Erledigt (`workoutIdsUsingExercise`).
- Index auf `WorkoutSet.exerciseId` (Statistik, Lösch-Prüfung) beim nächsten Schema-Schritt ergänzen (Review Etappe 4 P-12). Erledigt.
- Kit-Backlog: Auto-Scroll beim Ziehen in `UiSortableList` (P-10); Pause im Picker als m:ss statt Sekunden (R-05). R-05 erledigt (`UiNumberPickerSheet format="duration"`), P-10 nicht in Etappe 5 (Owner #20), bleibt im Backlog.

### 5 Workouts

Bestand: Start mit A/B-Vorschlag, Sätze mit Vorbelegung, Gewichts- und Wiederholungsauswahl, Pausentimer, Pause und Fortsetzen, Abbruch, Notizen mit Historie, Ausführungs-Feedback, Zusammenfassung mit Bestleistungen, Historie. Datenmodell prüfen: `ExerciseNote` und `ExerciseNoteHistory` überschneiden sich.

Ergebnis (2026-12-11): Backend mit Snapshot `GET /api/workouts/snapshot` (nur eigene, Sätze eingebettet), idempotentem Create mit Geräte-UUID samt allen Sätzen, Feld-PATCHes für Workout (`status`, `pausedAt`, `totalPausedMs`, `completedAt`) und Satz (`weight`, `reps`, `completedAt`) mit Geräte-Zeitstempeln (Validierungstyp `TIMESTAMP`), `DELETE`; fremdes Workout `404`, gelöschter Plan bzw. entfernte Plan-Übung → `null` (#27). Listen-, Detail-, Active-, Start-Options-, Aktions-, `/complete`- und Feedback-Endpunkte der Workouts sowie die alten Notiz-Endpunkte sind entfernt; `srv/services/workouts.js` braucht keine `max-lines`-Ausnahme mehr (es gibt keine mehr). Übungs-Domäne mit Notizen (`/api/exercises/:id/notes`) und Feedback (`PUT …/execution-feedback`) im Snapshot. Schema: `PlanExerciseProgressSet` und die alte `ExerciseNote` entfernt, `ExerciseNoteHistory` heißt `ExerciseNote`, Indizes auf `Workout.userId`, `WorkoutSet.workoutId` und `WorkoutSet.exerciseId`. Kit mit `UiSetRow`, `UiSetLegend`, `UiWorkoutStatusCard`, `UiDurationDisplay`, `UiStatTile`, `UiStatGrid` und Erweiterungen (`UiCard highlight`, `UiStatusBadge` Ton `accent` und `icon`, `UiListRow iconTone`, `UiConfirmDialog` Slot und `stacked`, `UiIconButton tone`, `UiNumberPickerSheet format="duration"` (R-05), Tracker-Icons). App mit SQLite-Migration v4 (`workouts`, `workoutSets`, `exerciseNotes`, `exercises.executionFeedback`), Domänen-Modul `app/src/workouts/workoutStore.js` mit Gerätelogik in `workoutMetrics.js`, Pausentimer `restTimer.js` mit lokaler Benachrichtigung und Vibration, Notizen und Feedback in `exerciseStore.js`, Seiten Training (`/training`: laufendes Workout, Schnellstart, Verlauf mit Filter, Start-Sheet mit Tag-Vorschlag, Start auch aus dem Plan-Detail), aktives Workout und Zusammenfassung/Detail (`/training/workouts/:id`) sowie Notizen und erweiterter Lösch-Sperre in der Übungsdetailseite. Regeln in `app-guidance.md` und `crud-operations.md`, Stand und Abweichungen im Etappen-Plan unter „Umsetzungsstand“. Für den Owner:
- Entwicklungs-DB zurücksetzen (#21): `npm run db:reset`; danach legt der Server-Start die Dev-Nutzer, System-Übungen und -Pläne neu an.
- Neue Capacitor-Plugins: `npm ci` in `app/`.
- ND-1 entschieden (Owner 2026-12-12): Android-Benachrichtigung des Pausentimers bleibt ungefähr. Abgelöst durch die Owner-Entscheidung vom 2026-12-18 (Benachrichtigung auch bei offener App, Android sekundengenau), siehe „Pausentimer“ unter „Features nach den Etappen“. ND-2 entschieden: „eingetragen“ gilt je Seitenbesuch.
- Verifikation, Simulator-Durchlauf und Reviews folgen.

Hinweise für Etappe 6:
- Die Statistik-Endpunkte (`srv/services/stats.js`) rechnen weiter auf dem Server und gehen nur online. Etappe 6 entscheidet, ob Statistiken auf dem Gerät aus dem lokalen Workout-Verlauf (`workouts`, `workoutSets`) gerechnet werden, wie schon Bestleistungen und Volumen.
- Offene Sätze (`completedAt = null`) zählen nirgends: nicht für Volumen, Bestleistung, Vorbelegung und Statistik.
- `UserExerciseExecutionFeedback` hält nur den letzten Wert je Nutzer und Übung; einen Feedback-Verlauf für Statistiken gibt es nicht.
- Kit-Lücken aus Etappe 5, falls noch offen: schwebender unterer Slot für `UiTimerPill` (heute fest unten positioniert in der App), Platz für Badges in der Kopfzeile (Tag- und Status-Badges stehen im Seiteninhalt).

### 6 Statistiken

Bestand: Workouts pro Woche, Übungs-Trend mit Top-Satz und e1RM, Muskelgruppen-Index. Backend-Tests fehlen heute vollständig.

Ergebnis (2026-12-12): Statistik rechnet das Gerät aus `workouts` und `workoutSets` (`app/src/statistics/statisticsMetrics.js`, Abfragen `completedSetsSince`, `completedWorkoutsSince`, `trainedExerciseIds` in `workoutStore.js`); `srv/services/stats.js` und `srv/routes/stats.js` sind entfernt. Seite `/statistics` mit den Bereichen Training, Übungen und Muskelgruppen und Zeitraum 8/12/24 Wochen (lokale Wochen ab Montag); Zeile „Fortschritt“ in der Übungsdetailseite öffnet `/statistics?exercise=<id>`. Platzhalter-Seite entfernt. Kit: `UiBarChart` passt Balkenbreite und Beschriftung an viele Balken an. Kein Schema-Schritt, kein Datenbank-Reset. Stand und Annahmen im Etappen-Plan.

Nachtrag (2026-12-28): Der Zeitraum steht als Menü in der Titelzeile (letzter Monat, letztes Quartal, letztes Jahr, Gesamt, eigener Zeitraum über `UiDateRangeSheet`), Balken je Woche, ab einem halben Jahr je Monat. Die Übungen lassen sich suchen und führen zur Detailseite mit Notizen. Abfragen heißen jetzt `completedSetsBetween`, `completedWorkoutsBetween` und `completedWorkoutTimes`. Kein Schema-Schritt.

Hinweise für Etappe 7:
- Kit-Backlog unverändert: Auto-Scroll in `UiSortableList` (P-10), schwebender Slot für `UiTimerPill`, Badges in der Kopfzeile. Nachtrag 2026-12-18: Slot (`floating`) und Badges (`badges`) gibt es in `UiAppPage`, `UiTimerPill` ist entfernt; offen bleibt P-10.
- Der Workout-Snapshot hat keine Grenze und wächst mit dem Verlauf; Statistiken lesen nur den gewählten Zeitraum.

### 7 Abschluss

- Bestandsdatenmigration aus dem Produktiv-Backup, das der Owner bereitstellt. Etappe 4: `WorkoutSet.exerciseId` (Pflicht) zweistufig befüllen (Spalte optional anlegen, aus `planExercise.exerciseId` füllen, dann Pflicht), `PlanExerciseSet` erst danach entfernen.
  Stand (2026-12-12): `npm run db:restore:dev -- <dump> <quell-schema>` (aus Sanierung übernommen) spielt einen Dump in das konfigurierte Schema; `npm run db:migrate:legacy -- <dump> <quell-schema> [--url …]` spielt den Dump der alten App in ein Hilfsschema `legacy`, überträgt die Daten per `scripts/legacy-migration.sql` in das Zielschema (Inhalt wird ersetzt, Struktur muss bereits neu sein) und löscht `legacy` wieder. Produktivdaten liegen auf dem Pi (`milei`) im Container `database-db-1`, Datenbank `cory`, Schema `schwarzentracker-dev` (App v0.1.5). Dump vom 2026-12-12 gegen `base-test` migriert: alle Zeilenzahlen stimmen (Notizen = 12 Historie + 5 ohne Historie). `PlanExerciseSet` war identisch mit `PlanExercise`, es gehen nur die 34 `PlanExerciseProgressSet`-Zeilen (wie entschieden) verloren; Varianten und Bilder waren leer.
- Altes `frontend/` und alle verbliebenen Altlasten löschen.
  Stand (2026-12-18): `frontend/` ist gelöscht, ebenso die Auslieferung der Web-App (`srv/server/production.js`), die CSP, `/api/device` mit `express-useragent`, die Skripte `start:frontend`, `app:build` und `commit`, ungenutzte Abhängigkeiten, `test/static/`, die alten Modul- und Anmelde-Dokumente, `SchwarzenTracker.md` und `CHANGELOG.md`. Offen bis zur Deployment-Strategie: `Dockerfile` (baut noch `frontend/` und läuft deshalb nicht), `docker-compose.pi.yml`, die `docker:*`- und `ecr:login`-Skripte, `scripts/build-image.sh` und `commands.txt`.
- Deployment-Strategie.

## Features nach den Etappen

Features, die nicht zu einer Etappe gehören. Jedes hat seinen Plan in `.ai/features/`.

### Pausentimer

Plan und Entscheidungen: `.ai/features/pausentimer.md` (Scope, Mockups UI-01 bis UI-03 je Version 1, Contract, Annahmen, Umsetzungsstand).

Status (2026-12-18): umgesetzt im Worktree `pausentimer` (Branch `pausentimer`), nicht committet. Lint und alle Tests grün, im iOS-Simulator geprüft. Der Owner muss das Schema noch auf die Entwicklungs-DB anwenden.

Ergebnis:
- Backend: `PlanExercise.warmupRestSeconds` (optional), neues Modell `WorkoutExercise`; `POST /api/workouts` verlangt zusätzlich `exercises`, neu `PATCH /api/workouts/:id/exercises/:workoutExerciseId { warmupCompletedAt }`, der Workout-Record bettet `exercises` ein; `409 EXERCISE_IN_USE` zählt auch Workout-Übungen.
- Kit: `UiTimerBar` ersetzt `UiRestTimer` und `UiDurationDisplay`.
- App: SQLite-Migration v5 (`workoutExercises`, `planExercises.warmupRestSeconds`), Outbox-Art `workoutExercisePatch`, Aufwärm-Zeile über Satz 1 (`workoutWarmupRow.vue`), Leiste `workoutTimerBar.vue` im `floating`-Slot der Workout-Seite, Zeile „Aufwärm-Pause“ im Plan-Editor. `restTimer.js` kennt Satz- und Aufwärm-Pause und den Satz, zu dem die Pause führt; Benachrichtigung mit Ton auch bei offener App.
- iOS: Live Activity über `app/src/workouts/workoutActivity.js`, das Plugin `WorkoutActivity` (`app/ios/App/App/WorkoutActivityPlugin.swift`) und das Widget-Target `WorkoutActivityWidget`; Deployment-Target 16.2.
- Regeln in `app-guidance.md` (Abschnitte 6 „Workouts“ und 9) und `crud-operations.md`.

Für den Owner:
- Entwicklungs-DB: `npm run db:plan` prüfen, dann `npm run db:apply` (neue Spalte `PlanExercise.warmupRestSeconds`, neue Tabelle `WorkoutExercise`; kein Reset, kein Backfill).
- Die App braucht Server und Schema dieses Stands: ohne `exercises` lehnt der Server das Anlegen eines Workouts mit `422` ab. Der Vertrags-Header bleibt bei Version 1 (keine veröffentlichte App).
- Im Simulator geprüft (iPhone 18 Pro): Leiste, Aufwärm-Zeile, Panel, kompakte und erweiterte Insel, Karte und Benachrichtigung auf dem Sperrbildschirm, Ende der Activity mit dem Workout. Nicht geprüft: echtes Gerät, Signierung der Widget-Bundle-ID `com.schwarzentracker.app.WorkoutActivityWidget`, Ton der Benachrichtigung bei offener App, Android.
- Bekannte Grenze: Am Ende einer Pause zeigt der Sperrbildschirm 0:00 und einen vollen Balken, die Überschrift wechselt erst beim Öffnen der App auf „Pause vorbei“; die Benachrichtigung meldet das Ende (Plan #16).

### Workout-Führung

Plan und Entscheidungen: `.ai/features/workout-fuehrung.md` (Scope, Mockups UI-01 bis UI-08, Contract).

Status (2026-12-22): umgesetzt und committet im Branch `workout_fuehrung` (baut auf `pausentimer` auf). Lint, Frontend- und Kit-Tests grün; Backend-Tests (`wt test:ci`, `wt test:provider`) liefen grün, bevor die späteren reinen UI-Runden (UI-04 bis UI-08) dazukamen.

Ergebnis:
- App: geführte Ansicht und Übersicht des laufenden Workouts, Übungsdetails als Sheet, Sätze und Übungen hinzufügen und entfernen, Übungen sortieren, „Später machen“; der Plan bleibt unverändert.
- Backend: `srv/services/workout-structure.js` mit `POST|DELETE /api/workouts/:id/sets`, `POST|DELETE /api/workouts/:id/exercises` und `PUT /api/workouts/:id/exercise-order`; keine Schemaänderung, die Reihenfolge steht in `WorkoutSet.sortOrder`.
- Kit: `UiStepDots`, Erweiterungen an `UiSortableList` und `UiValueButton`.
- Regeln in `app-guidance.md` (Abschnitte 6 „Workouts“ und 9) und `crud-operations.md`.

### Plan-Bearbeitung

Plan und Entscheidungen: `.ai/features/plan-bearbeitung.md` (Scope, Mockup UI-01 Runde 2 Version 1, Contract, Annahmen).

Status (2026-12-22): umgesetzt im Branch `plan_bearbeitung`. Lint, App- und Kit-Tests grün, im iOS-Simulator geprüft. Das Schema ist unverändert, im Backend nimmt nur `PUT /api/plans/:id/exercise-order` jetzt auch alte IDs (cuid) übernommener Plan-Übungen an; vorher lehnte der Server das Sortieren solcher Pläne mit 422 ab.

Ergebnis:
- Planliste (Owner 2026-12-22): Suche in der Titelzeile zwischen Überschrift und Plus, jeder Plan eine eigene Karte mit Muskel-Figur, Name, Zahl der Übungen und Sätze (`planList.vue`).
- Workouts-Tab (vorher „Training“, Owner 2026-12-22): Start als Symbol in der Titelzeile, Schnellstart und Verlauf als Karten mit Muskel-Figur (Verlauf: erledigte Sätze), Statusfilter entfallen. Route und Code heißen weiter `training`.
- Abgeschlossenes Workout (Owner 2026-12-22): Muskelgrafik oben (`muscleCard.vue`, auch auf der Plan-Seite), Datum und Status unter dem Titel, Übungen als dieselben Karten wie im Plan und im laufenden Workout (`workoutSummaryExercises.vue`), Zurück in der unteren Leiste.
- Übungen-Tab (Owner 2026-12-22): Suche in der Titelzeile, Übungen als Karten mit Muskel-Figur, gruppiert nach Hauptmuskel (erste Muskelgruppe der Übung, bei Muskelfilter die gefilterte). Im Filter ist die Muskelgrafik antippbar und läuft mit den Chips mit; ein gesetzter Filter steht als eine Zeile mit Mini-Figur über der Liste.
- App: Die Plan-Seite bearbeitet alle Übungen direkt in aufklappbaren Karten wie die Workout-Übersicht (`planOverview.vue`, `planOverviewTargets.vue`): Wiederholungen, Gewicht, Sätze, Pausen und Notiz, Tag im Karten-Menü, Sortieren am Griff mit „Rückgängig“, Entfernen per Menü oder Wischen mit Rückfrage. Die Muskel-Karte steht über den Übungen. „Allgemein“ ist entfallen: Der Name wird über „Umbenennen“ im Seiten-Menü geändert, die Beschreibung zeigt die App nicht mehr (Feld in Datenbank und API bleibt; Owner 2026-12-22). Die geschätzte Dauer ist überall entfernt (Owner 2026-12-22). Plan-Karte und Workout-Karte teilen sich den Kopf `exerciseCardHead.vue`. System-Pläne zeigen dieselben Karten nur lesend. Unterseite der Plan-Übung und Sortiermodus sind entfernt.
- Grundregel: Detailseiten ohne Hauptnavigation, mit eigener Leiste (`app-guidance.md`, Abschnitt 3).
- Kit: `UiAppPage`/`UiPageHeader` Slot `search`, `UiListGroup cards`, `UiListRow` Slot `start`, `UiActionBar`, `UiSortableList locked`, `UiSheet` Ereignis `hide`, `UiValueButton plain` auch mit `static`; `UiActionMenu` schließt auch, wenn die Auswahl die gewählte Aktion entfernt.

### Einseitiges Training

Plan und Entscheidungen: `.ai/features/unilateral.md` (Scope, Mockups UI-01 Version 1 und UI-02, Contract, Annahmen).

Status (2026-12-22): umgesetzt im Branch `plan_bearbeitung`.

Ergebnis:
- Eine Übung ist nur beidseitig, nur einseitig oder beides (`Exercise.laterality`, Feld „Seiten“ auf der Übungsseite). Bei „beides“ wählt der Plan (`PlanExercise.unilateral`), im laufenden Workout ist umschaltbar.
- Links + rechts sind ein Satz mit eigenen Werten und Haken je Seite, die Pause beginnt nach der zweiten Seite. Volumen zählt beide Seiten, Bestleistung und Verlaufskurve die schwächere (Owner 2026-12-22); verglichen wird nur gleiche Art.
- Backend: neue optionale Felder an Übung, Plan-Übung und Satz, Vertrags-Header bleibt Version 1. App: SQLite-Migration v6. Kit: `UiStepDots` mit Zustand `half`, `UiValueButton` mit `compact`.
- Regeln in `app-guidance.md` (Abschnitt 6 „Workouts“) und `crud-operations.md`.

Für den Owner:
- Datenbank: `npm run db:plan` prüfen, dann `npm run db:apply` (neuer Enum und neue Spalten mit Defaults, kein Reset, kein Backfill). In Produktion danach `npm run db:seed` für die Systemübungen.
- Server und Schema vor der App ausliefern: Ein älterer Server verwirft die neuen Felder.
- Bestehende eigene Übungen stehen auf „beides“.

### Übungskatalog eingespielt

Status (2026-12-22): umgesetzt im Branch `plan_bearbeitung`.

Ergebnis:
- Alle 359 Katalog-Übungen sind Systemübungen. Der Katalog liegt jetzt in `srv/data/exercise-catalog` (vorher `docs/exercise-catalog`), damit ihn auch das Produktions-Image enthält; neu darin ist `wide-grip-seated-cable-row`, weil der System-Plan „Pull“ die Übung nutzt.
- Schema: `Exercise.catalogKey` (Seed-Identität), `summary`, `searchTerms`, `primaryMuscles`, `secondaryMuscles` (Enum `Muscle`), sieben neue `Equipment`-Werte; `summary` und `searchTerms` auch je Übersetzung.
- `muscleGroups` bleibt für Figur, Filter und Statistik und wird aus den genauen Muskeln abgeleitet (Zuordnung in der Katalog-README; ohne eigene Region: Rotatorenmanschette → Schultern, Hüftbeuger → Bauch, Ab-/Adduktoren → Gesäß, Nacken → Rücken).
- Die 14 bisherigen Systemübungen werden beim Seed über ihren alten Namen in ihren Katalog-Eintrag überführt; ID, Pläne, Workouts und Notizen bleiben.
- Ebenso die eigenen Übungen aus dem Produktiv-Backup (Owner 2026-12-23, feste IDs im Seed): „Brustpresse“ → `machine-chest-press`, „Shoulder Press“ → `machine-shoulder-press`, „Triceps press“ → `machine-seated-dip`. Die unbenutzte „Rückenmaschine“ übernimmt der Import nicht. Reihenfolge: `npm run db:migrate:legacy`, danach `npm run db:seed`; mit dem Dump vom 2026-12-12 geprüft (122 Workouts, 1769 Sätze, 17 Notizen, 359 Übungen, keine doppelt).
- App: SQLite-Migration v7, Kurzbeschreibung und genaue Muskeln auf der Übungsseite, Suche auch über Suchbegriffe und einzelne Wörter. Kopien übernehmen die Katalog-Felder nicht.
- Kit: `UiListRow wrap` bricht auch den Titel um; Übungsliste und Übungsauswahl zeigen lange Namen vollständig.

Für den Owner:
- Datenbank: `npm run db:plan` prüfen, dann `npm run db:apply` (nur neue Spalten und Enum-Werte). Danach `npm run db:seed`, in jeder Umgebung von Hand.
- Server und Schema vor der App ausliefern: Die App erwartet die neuen Felder in `/exercises/snapshot`.

### Anmeldung und Startseite

Status (2026-12-23): umgesetzt. Google-Login auf iOS mit echtem Konto geprüft (2026-12-28), Apple-Login noch nicht.

Ergebnis:
- Backend: `UserLogin` und `UserSession`, `POST /api/auth/login/apple|google`, `DELETE /api/auth/session`, `DELETE /api/user/current`. Regeln in `AGENTS.md`, Konfiguration in `docs/ENV.md`.
- App: Startseite, native Anmeldung, Sperre ohne Anmeldung, Abmelden und Konto löschen im Profil (`app-guidance.md`, Abschnitt 5).
- Startbild mit zwei fotorealistischen Personen (KI-generiert, `people-full.webp`) in einer Blender-Szene, App-Icon als Hantel mit Neon-Pulslinie (2026-12-28, ersetzt die Zeichnung aus dem alten Icon), Quellen und Skripte in `app/design/start/`.

Für den Owner:
- Datenbank: `npm run db:plan` prüfen, dann `npm run db:apply` (nur zwei neue Tabellen).
- Zugänge bei Apple und Google nach `docs/ENV.md` anlegen und die Werte eintragen: `.secrets.json`, `app/src/session/providerIds.js` und `Info.plist`. Google für iOS ist eingetragen (2026-12-28). Offen: Android-Client bei Google, Rückgabe-Adresse und Schlüssel bei Apple.
- Bestandsdaten: einmal anmelden, sofort danach (vor eigenen Einträgen) `node scripts/link-login.js <neue Nutzer-ID> <bestehende Nutzer-ID>`.
- Adressen für Datenschutz und Impressum; die Links fehlen auf der Startseite.
- Vor der Einreichung: Web-Seite zum Löschen des Kontos (Google Play), Login-Karten gegen die Button-Vorgaben von Apple und Google prüfen.
- Mit Capacitor 9 die Login-Plugins von 0.1.x auf 9.x heben.

### Profilbild und Seitenmenü

Status (2026-12-28): umgesetzt, Menü und Profilbild im iOS-Simulator geprüft; Kamera und Android nicht.

Ergebnis:
- Seitenmenü (Owner 2026-12-28): schwebendes, rundes Panel über der komplett unscharfen, abgedunkelten Seite, Inhalt in Gruppen; Vorbild ist das Menü der Svenja-App; dahinter blass eine eigene Version des Startbilds ohne Schriftzug mit durchgehender Ziegelwand (`app/design/start`). Die zuerst gebaute Version 4 (Seite rückt als Karte zur Seite) ist verworfen. Darin Profilbild, Name, Zahl der Workouts (gesamt und im Monat), Sprache, Abmelden und Konto löschen. Die Profilseite entfällt.
- Wisch vom linken Rand: Startzone 32 px statt 20, Auslösung ab 48 px statt 80, auch schräg; die Seite scrollt dabei nicht mehr mit. Solange eine Liste noch ausrollt, stoppt iOS mit der ersten Berührung nur das Scrollen.
- Backend: `UserPhoto`, `User.photoUpdatedAt`, `GET|PUT|DELETE /api/user/photo` (JPEG bis 300 KB, nur das eigene Bild).

Für den Owner:
- Datenbank: `npm run db:plan` prüfen, dann `npm run db:apply` (eine neue Tabelle, eine neue Spalte). Server und Schema vor der App ausliefern.

Offen:
- Profilbilder der Mitglieder in Teams, sobald `team` und `awards` zusammengeführt sind. Die Zeile „Team-Profil“ aus `team` wird dabei ein Eintrag in `menuItems`.
