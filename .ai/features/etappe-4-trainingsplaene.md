# Etappe 4 – Trainingspläne

Status: umgesetzt, Review-Fixes erledigt, Simulator-Durchlauf erfolgreich (2026-12-11)
Branch: `etappe-0` (alle Etappen in einem PR)

## Scope

### Feature Goal

Die zweite Domäne läuft vollständig offline über den Offline-Kern: Trainingspläne (System und eigene) mit ihren Übungen liegen in SQLite, alle Änderungen gehen über die Outbox. Das Datenmodell der Plan-Übungen wird bereinigt (keine doppelt gespeicherten Satz-Ziele mehr).

### User Outcome

- Der Nutzer sieht unter „Pläne“ die System-Pläne und seine eigenen Pläne, sucht und filtert sie, auch ohne Netz.
- Er öffnet einen Plan: Beschreibung, Übungen mit Sätzen, Wiederholungsbereich, Zielgewicht, Pause, Notiz und A/B-Tag, Muskel-Diagramm des Plans und geschätzte Dauer.
- Er legt eigene Pläne an, bearbeitet Name und Beschreibung, fügt Übungen aus der lokalen Übungsbibliothek hinzu, bearbeitet, sortiert und entfernt sie, kopiert Pläne, markiert Favoriten und löscht eigene Pläne, alles offline.
- Eine in einem eigenen Plan verwendete Übung lässt sich in der App nicht mehr löschen (lokale Sperre mit Hinweis).

### In Scope (vorläufig)

- Bestandsaufnahme der Domäne (unten) mit Entscheidung: bleibt / fliegt raus / wird erweitert
- Backend: Snapshot `GET /api/plans/snapshot`, idempotentes Create mit Geräte-UUID (Plan und Plan-Übung), Favorit als `PUT`, Reihenfolge als idempotenter Zustand, Entfernen der Listen-/Detail-/Copy-Endpunkte, Sichtbarkeitsprüfung beim Hinzufügen einer Übung (F-15)
- Schema: `PlanExerciseSet` entfernen, Plan-Übungen per Geräte-UUID, Umgang mit Workouts, die auf Pläne und Plan-Übungen zeigen (Register #3)
- Minimaler Eingriff in `srv/services/workouts.js` (Sätze aus `PlanExercise.sets` statt `planSets`)
- App: SQLite-Migration v3, Domänen-Modul `app/src/plans/planStore.js`, Seiten Liste und Detail, Anlegen, Bearbeiten (Autosave), Übung hinzufügen, Plan-Übung bearbeiten, Sortieren, Entfernen, Kopieren, Favorit, Löschen
- Übungen: lokale Lösch-Sperre für Übungen in eigenen Plänen
- Kit: Balken-Legende des Muskel-Diagramms (`legendUnitLabel`), fehlende Bausteine (z. B. sortierbare Liste) nach Kit-Regel
- Tests je Schicht, Doku (`app-guidance.md`, `crud-operations.md`, Roadmap), `max-lines`-Ausnahme für `plans.js` entfernen

### Out of Scope (vorläufig)

- Workout-Start, A/B-Vorschlag, Fortschritts-Sätze (`PlanExerciseProgressSet`), Notizen und Feedback (Etappe 5)
- Statistiken (Etappe 6)
- Bearbeiten von System-Plänen
- Änderungen am alten `frontend/`

### Assumed Constraints

- Gerät gewinnt; vollständige Kopie per Snapshot; Gerät vergibt UUIDs (Roadmap).
- Neue UI nur aus dem Kit; UI-Entwürfe vor dem Bauen visuell freigeben (Owner-Vorgabe).
- Keine Abwärtskompatibilität; Bestandsdaten werden in Etappe 7 migriert.
- Schema nur über `custom-prisma-handler` (`db:plan` durch den Agenten, `db:apply` durch den Owner).

### Expected UI Impact

- ja: Plan-Liste, Plan-Detail (System nur lesen / eigener Plan bearbeitbar), Anlege-Sheet, Übungsauswahl, Plan-Übung bearbeiten, Sortiermodus, Muskel-Diagramm mit Balken-Legende, Lösch-Sperre in der Übungsdetailseite.

## Bestandsaufnahme der Domäne

### Backend heute

- Routen `srv/routes/plans.js`, Service `srv/services/plans.js` (593 Zeilen, `max-lines`-Ausnahme bis Etappe 4–5).
- `GET /api/plans` (Suche, `onlyFavorites`, `onlyOwn`, `onlySystem`, `muscleGroups`, Paging 30). **Ohne Filter liefert die Liste die eigenen Pläne aller Nutzer.**
- `GET /api/plans/:id` liefert jeden Plan per ID, auch fremde eigene Pläne.
- `POST /api/plans` (Server-cuid), `PATCH /:id`, `DELETE /:id`, `POST /:id/copy`, `POST|DELETE /:id/favorite`.
- Plan-Übungen über `exerciseId` adressiert: `POST /:id/exercises`, `PATCH|DELETE /:id/exercises/:exerciseId`, `PATCH /:id/exercises/reorder` (`{ order: [{ id, sortOrder }] }`).
- `addExercise` prüft nur die Existenz der Übung, nicht ihre Sichtbarkeit (F-15).
- `updatePlanExercise` löscht und erzeugt bei jeder Änderung alle `PlanExerciseSet`-Zeilen neu, immer gleichförmig aus `sets/minReps/maxReps/targetWeight`.
- Löschen eines Plans mit Workouts bzw. einer Plan-Übung mit Workout-Sätzen: `Workout.plan` und `WorkoutSet.planExercise` ohne `onDelete` → Prisma-Fehler → heute `500`.

### Prisma heute

- `TrainingPlan` (cuid, `name`, `description?`, `isSystem`, `createdById?`), `TrainingPlanTranslation` (System-Pläne, de), `UserPlanFavorite`.
- `PlanExercise` (cuid, `planId`, `exerciseId`, `dayType BOTH|A|B`, `sortOrder`, `sets`, `minReps`, `maxReps`, `targetWeight?`, `restSeconds?`, `notes?`), `@@unique([planId, exerciseId])`.
- `PlanExerciseSet` (je Satz `targetWeight`, `targetMinReps`, `targetMaxReps`) – reine Kopie der `PlanExercise`-Werte; gelesen nur von `workouts.js` (`buildWorkoutSetsData`).
- `PlanExerciseProgressSet` (letzte Werte je Nutzer und Satz) – gehört fachlich zu Workouts (Etappe 5).
- `Workout.planId` Pflicht, `WorkoutSet.planExerciseId` Pflicht; `stats.js` findet die Übung eines Workout-Satzes über `set.planExercise.exerciseId`.
- Seed: 2 System-Pläne (Push, Pull) mit Übersetzung.

### Altes Frontend (nur gelesen)

- Liste: Tabs „Bibliothek“ / „Meine Pläne“, Suche, Muskelgruppen-Chips, Favoriten-Schalter, „Mehr laden“. Karte mit Stern.
- Detail: Typ System/eigen, Beschreibung, geschätzte Dauer (nur Pausen zwischen Sätzen), „Trainierte Muskeln“ (Diagramm, Sätze je Muskel), Übungsliste mit Nummer, Sätze × Wdh.-Bereich, Zielgewicht, Pause, Notiz, A/B-Badge; Sortieren per Long-Press-Drag; Bearbeiten-Dialog (Name, Beschreibung), Kopieren, Löschen, Favorit.
- Übungsauswahl (Dialog): Suche über die API, dann Sätze, Min/Max-Wdh., Zielgewicht, Pause, Notiz, A/B-Tag; „Hinzufügen“.
- Plan-Übung bearbeiten: Inline-PATCH in `planExerciseItem.vue`.

### Ergebnis (Vorschlag, Entscheidungen im Register)

| Element | Vorschlag | Register |
|---|---|---|
| Liste, Suche, Favoriten, Detail, Muskel-Diagramm, Dauer | bleibt, offline aus SQLite | #6, #10 |
| Sichtbarkeit fremder eigener Pläne | fliegt raus: nur System + eigene | #1 |
| `PlanExerciseSet` | fliegt raus, Satz-Ziele nur in `PlanExercise` | #2 |
| Tabs Bibliothek / Meine Pläne | wird eine Liste mit Filter (wie Übungen) | #5 |
| Plan-Übung über `exerciseId` adressiert | wird eigene Geräte-UUID; Übung mehrfach im Plan | #4 |
| Kopieren (`/copy`) | wird normales Create mit vollständigen Übungen | #7 |
| Favorit `POST`/`DELETE` | wird idempotenter Zustand `PUT` | – (wie Übungen) |
| Sortieren | wird idempotenter Zustand `PUT /exercise-order` | #8 |
| Löschen von Plan / Plan-Übung mit Workout-Verlauf | Entscheidung offen | #3 |
| Liste-/Detail-GET, Paging | fliegt raus, ersetzt durch Snapshot | – |

## Codebase Grounding

### Integration Points

- App: `app/src/offline/migrations.js` (v2 vorhanden → v3), `outbox.js`, `sync.js`, `database.js`; Referenz-Domäne `app/src/exercises/exerciseStore.js` (`listExercises()` für die Übungsauswahl); `app/src/outbox/entryLabels.js`, `unsentEntries.js` (`failureTextKey`); Router `app/src/router.js` (`/plans` ist `placeholderPage.vue`); Nav-Pille in `appRoot.vue` (`/plans` existiert); `app/src/pages/exerciseDetailPage.vue` (Löschen → lokale Sperre).
- Kit: `UiAppPage`, `UiSearchBar`, `UiFilterChip`, `UiChoiceChip`, `UiListGroup`/`UiListRow`, `UiFieldRow`, `UiSelectField`, `UiSheet`, `UiConfirmDialog`, `UiActionMenu`, `UiIconButton`, `UiStatusBadge`, `UiEmptyState`, `UiNoticeBanner`, `UiNumberPickerSheet`, `UiWheel`, `UiMuscleMap` (ohne `legendUnitLabel`), `UiTabPill`. **Fehlt:** sortierbare Liste.
- API: `srv/routes/plans.js`, `srv/services/plans.js`, `srv/services/exercises.js` (`visibleWhere`, `EXERCISE_IN_USE`), `srv/server/input-validation.js` (`UUID`), `srv/constants/api-error-codes.js`, `srv/common/locale.js`.
- Persistenz: `prisma/schema.prisma`, Seed `srv/data/seed/plans.js`, `srv/data/data-generator.js`.
- Verbraucher außerhalb der Domäne: `srv/services/workouts.js` (`findPlanForWorkout`, `buildWorkoutSetsData` über `planSets`), `srv/services/stats.js` (Übung eines Satzes über `planExercise`).
- Tests: `test/integration/plans.js`, `test/provider/plans.js` + Matcher.

### Existing Patterns To Follow

- Domänen-Konvention `crud-operations.md` „App Domain Convention“, `app-guidance.md` §6 (Referenz Übungen).
- Seiten mit `UiAppPage`, Seitenaktionen in der Kopfzeile, Create per `UiSheet` mit Geräte-UUID, Autosave über Commit-Events.
- Antwortform an einer Stelle (`toExerciseRecord` → hier `toPlanRecord`).

### Relevant Constraints

- Felder als Spalten, Listen als eigene Tabelle (`planExercises`).
- Keine Server-Texte in der UI; de/en mit „Du“.
- `plans.js` muss ohne `max-lines`-Ausnahme auskommen.
- Agenten führen kein `db:apply` gegen Entwicklung/Produktion aus.

### Initial Risk / Gap Signals

- Workouts und Statistik hängen an `Plan` und `PlanExercise` (Restrict) → Löschen heute `500` (#3).
- `@@unique([planId, exerciseId])` verhindert dieselbe Übung zweimal (z. B. A- und B-Tag mit unterschiedlichen Zielen) (#4).
- Outbox-Reihenfolge: Plan-Übung mit einer offline angelegten Übung wird erst nach deren Create gesendet (`seq`); scheitert das Übungs-Create, scheitert auch die Plan-Übung (422) → „Nicht übertragen“.
- Fehlende Kit-Bausteine: sortierbare Liste, Balken-Legende.

### UI Grounding

| ID | Seite / Zustand | Akteur | Viewport | Bausteine / Vorbild |
|---|---|---|---|---|
| UI-08 | `/plans` Liste: gefüllt, Suche/Filter, leer | Nutzer | Phone, dunkel | wie UI-01; alt `pages/plans/indexPage.vue` |
| UI-09 | `/plans/:id` System-Plan (nur lesen, Favorit, Kopieren) | Nutzer | Phone | `UiAppPage`, `UiMuscleMap` mit Balken-Legende, `UiListGroup`; alt `detailPage.vue` |
| UI-10 | `/plans/:id` eigener Plan (Name/Beschreibung, Übungen, Hinzufügen, Löschen) | Nutzer | Phone | `UiFieldRow`, `UiListRow`, `UiActionMenu` |
| UI-11 | Übungsauswahl (Sheet mit Suche über lokale Übungen) | Nutzer | Phone | `UiSheet`, `UiSearchBar`, `UiListRow`; alt `exercisePicker.vue` |
| UI-12 | Plan-Übung bearbeiten (Sätze, Wdh., Gewicht, Pause, Notiz, Tag, Entfernen) | Nutzer | Phone | `UiNumberPickerSheet`, `UiFieldRow`, `UiChoiceChip`; alt `planExerciseItem.vue` |
| UI-13 | Sortiermodus | Nutzer | Phone | neu im Kit |
| UI-14 | Übungsdetail: Löschen gesperrt (Hinweis) | Nutzer | Phone | `UiConfirmDialog`/`UiNoticeBanner` |

## UI Design & Mockups

Entscheidung: `requested` (Owner 2026-12-07, Register #11). Mockups für UI-09/10 (eine Einheit), UI-12 und UI-13, je zwei Varianten. UI-08 (Liste) folgt UI-01 V1, UI-11 (Übungsauswahl) und UI-14 (Lösch-Sperre) setzen freigegebene Kit-Bausteine zusammen und kommen ohne eigenes Mockup aus.

Stilquelle: freigegebene Etappe-3-Mockups (UI-01 V1, UI-03 V2, UI-06 V1, UI-07 V2). Kein Ist-Zustand (`/plans` ist ein Platzhalter). Phone 402 px, dunkel. Ablage `.ai/features/etappe-4-trainingsplaene/mockups/<id>/`.

### UI-10 Plan-Detail (`/plans/:id`, eigener Plan und System-Plan)

![Version 1](etappe-4-trainingsplaene/mockups/ui-10-plan-detail/version-1.png) ![Version 2](etappe-4-trainingsplaene/mockups/ui-10-plan-detail/version-2.png)

- [Version 1](etappe-4-trainingsplaene/mockups/ui-10-plan-detail/version-1.html): Muskel-Diagramm mit Balken-Legende als Kopf-Karte, dann „Allgemein“ (Name, Beschreibung, Dauer), dann alle Übungen in einer `UiListGroup` (Nummer, Tag-Badge, Notiz-Symbol), „Übung hinzufügen“ als Akzent-Zeile. System-Plan: Badge, Stern + Kopieren, keine Chevrons.
- [Version 2](etappe-4-trainingsplaene/mockups/ui-10-plan-detail/version-2.html): Übungen zuerst mit `UiTabPill` „Alle / Tag A / Tag B“ und Dauer je Tag, reichere Zeilen mit Kennzahl-Icons und Notizzeile; einklappbare kompakte Muskel-Karte, „Allgemein“ unten. System-Plan mit Banner „Eigene Kopie erstellen“.
- Kit-Kandidaten: `UiMuscleMap` Balken-Legende (`legendUnitLabel`), `UiListRow` Nummer statt Icon; V2 zusätzlich neutrale Hinweiszeile, einklappbare Karte, kompaktes Diagramm.
- Status: `decided` – Owner 2026-12-07: **Version 1**

### UI-12 Plan-Übung bearbeiten

![Version 1](etappe-4-trainingsplaene/mockups/ui-12-plan-uebung/version-1.png) ![Version 2](etappe-4-trainingsplaene/mockups/ui-12-plan-uebung/version-2.png)

- [Version 1](etappe-4-trainingsplaene/mockups/ui-12-plan-uebung/version-1.html): eigene Unterseite je Plan-Übung, Gruppe „Ziele“ mit Zeilen (Sätze, Wdh., Gewicht, Pause, Tag), jede öffnet einen Picker; Wiederholungen als Sheet mit zwei gekoppelten Rädern (min ≤ max), Commit bei „Fertig“. Notiz, „Übung ansehen“, „Aus Plan entfernen“.
- [Version 2](etappe-4-trainingsplaene/mockups/ui-12-plan-uebung/version-2.html): ein hohes Sheet über dem Plan mit Stepper-Kacheln (−/+) für alle Werte, Tippen auf die Zahl öffnet den Picker; Tag als `UiChoiceChip`-Reihe; Entfernen mit Bestätigung. **Weicht von der Autosave-Regel ab** (jeder Stepper-Tipp speichert; braucht neue Regel in `saving.md`).
- Kit-Kandidaten: leerer Wert im `UiNumberPickerSheet` („Kein Ziel“/„Standard“ → `null`), gedämpfter Standardwert in `UiFieldRow`; V1 Bereichsmodus des Pickers; V2 neuer `UiStepper`.
- Status: `decided` – Owner 2026-12-07: **Version 1**

### UI-13 Sortiermodus

![Version 1](etappe-4-trainingsplaene/mockups/ui-13-sortiermodus/version-1.png) ![Version 2](etappe-4-trainingsplaene/mockups/ui-13-sortiermodus/version-2.png)

- [Version 1](etappe-4-trainingsplaene/mockups/ui-13-sortiermodus/version-1.html): Modus direkt auf der Plan-Seite, Kopf „Reihenfolge“ + „Fertig“, übrige Teile ausgeblendet, einzeilige Zeilen mit Griff rechts; speichert nach jedem Ablegen, Toast „Rückgängig“.
- [Version 2](etappe-4-trainingsplaene/mockups/ui-13-sortiermodus/version-2.html): Bottom-Sheet „Reihenfolge ändern“ über dem Plan, Griff links, gruppiert nach Tag A / Tag B, Ziehen nur innerhalb des Tags. Passt schlecht zu „Beide Tage“ und einer gemeinsamen Reihenfolge.
- Kit-Kandidaten: `UiSortableList` (Reihenfolge, Ablege-Event, Griff, gehoben/Platzhalter), Icon Griff; V1 Toast mit Aktion; V2 Gruppen-Sperre.
- Status: `decided` – Owner 2026-12-07: **Version 1**

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Lösung / Annahme |
|---|---|---|---|---|---|
| 1 | Berechtigung | Sieht ein Nutzer nur System-Pläne und eigene (Snapshot genau diese, Plan-Zugriff sonst 404)? | blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 2 | Datenmodell | `PlanExerciseSet` entfernen; Satz-Ziele nur gleichförmig in `PlanExercise` (keine unterschiedlichen Ziele je Satz)? | blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 3 | Datenmodell | Plan bzw. Plan-Übung mit Workout-Verlauf löschen: (a) Workouts werden vom Plan entkoppelt (`Workout.planId` und `WorkoutSet.planExerciseId` optional mit `SetNull`, `WorkoutSet.exerciseId` als eigene Spalte; Verlauf und Statistik bleiben), (b) `409 PLAN_IN_USE` wie bei Übungen, (c) Archivieren statt Löschen | blocking | answered | Owner 2026-12-07: Vorschlag übernommen – (a) entkoppeln |
| 4 | Datenmodell | Plan-Übung bekommt eigene Geräte-UUID, `@@unique([planId, exerciseId])` entfällt, dieselbe Übung darf mehrfach in einen Plan? | blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 5 | UI | Eine Liste mit Filter („Favoriten“, „Eigene“, „System“, Muskelgruppen) wie bei Übungen statt Tabs? | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 6 | UI | Geschätzte Dauer: bisher nur Pausen; neu Sätze × 45 s + Pausen (Standard 90 s)? | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 7 | API | Kopieren = lokales Create mit vollständigen Plan-Übungen in einem `POST /api/plans` (idempotent)? | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 8 | API | Sortieren als `PUT /api/plans/:id/exercise-order { ids }`, Kind `planOrderPatch` (letzter Stand gewinnt)? | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 9 | UI | Sortieren: Long-Press-Drag (neuer Kit-Baustein) oder Sortiermodus mit Pfeilen hoch/runter? | blocking | answered | Owner 2026-12-07: Vorschlag übernommen – Sortiermodus mit Griff, Drag im Kit |
| 10 | UI | Muskel-Diagramm des Plans zählt Sätze je Muskelgruppe (alle Muskelgruppen einer Übung voll) mit Balken-Legende „Sätze“? | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 11 | UI | Mockups für UI-08 bis UI-14? | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen – Mockups für UI-09/10, UI-12, UI-13 |
| 12 | Validierung | Grenzen: Sätze 1–10, Wdh. 1–50 mit min ≤ max, Gewicht 0–500 kg in 0,5er-Schritten, Pause 0–600 s in 15-s-Schritten, Name Pflicht | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 13 | Übungen | Lösch-Sperre lokal: Übung in einem eigenen Plan → Löschen deaktiviert mit Hinweis „Die Übung wird in einem Trainingsplan verwendet.“ | non-blocking | answered | Owner 2026-12-07: Vorschlag übernommen |
| 14 | Datenmigration | Bestandsdaten erst in Etappe 7 | non-blocking | assumed | wie Roadmap |
| 15 | Datenmodell | Eigene Übung mit Workout-Verlauf löschen (nach der Entkopplung zeigt `WorkoutSet.exerciseId` direkt auf die Übung) | non-blocking | assumed | `409 EXERCISE_IN_USE` gilt für „in einem Plan **oder** im Workout-Verlauf verwendet“; Verlauf bleibt erhalten. Die App sperrt lokal nur bei Plan-Verwendung (Workouts liegen erst ab Etappe 5 lokal) |
| 16 | Sync | Pull bei offenen Outbox-Einträgen eines Plans | non-blocking | assumed | Ein Plan ist „gehalten“, wenn er selbst oder eine seiner Plan-Übungen offene Einträge hat; dann bleiben Plan-Zeile und alle seine lokalen Plan-Übungen unverändert, Snapshot-Daten dieses Plans werden übersprungen |
| 17 | API | `exercise-order` mit unbekannten oder fehlenden IDs | non-blocking | assumed | Server setzt `sortOrder` in Listenreihenfolge für IDs, die zum Plan gehören; fremde IDs werden ignoriert, nicht genannte Plan-Übungen folgen dahinter in bisheriger Reihenfolge; Antwort `200 { planId, ids }` mit der gespeicherten Reihenfolge |
| 18 | Validierung | `minReps > maxReps` | non-blocking | assumed | `422` mit `fieldErrors.minReps = OUT_OF_RANGE`, geprüft gegen die zusammengeführten Werte (Body + gespeicherter Stand); die App verhindert es im Picker (Kopplung min ≤ max) |
| 19 | UI | Übung hinzufügen | non-blocking | assumed | Auswahl-Sheet (Suche über lokale Übungen) → Tippen fügt sofort mit Standardwerten hinzu (3 Sätze, 8–12 Wdh., kein Gewicht, Pause = Übungsstandard, beide Tage, am Ende) und öffnet die Plan-Übungs-Seite |
| 20 | UI | Tippen auf eine Übung im System-Plan | non-blocking | assumed | öffnet die Plan-Übungs-Seite nur lesend (Werte ohne Chevron, „Übung ansehen“ bleibt) |
| 21 | UI | Kopieren | non-blocking | assumed | Kopie heißt „Name (Kopie)“ (de) / „Name (Copy)“ (en), ist ein eigener Plan mit allen Plan-Übungen (neue UUIDs) und öffnet sich direkt |
| 22 | Fachlich | Dauer-Formel | non-blocking | assumed | je Plan-Übung `sets × 45 s + (sets − 1) × Pause`, Pause = `restSeconds ?? recommendedRestSeconds ?? 90`; Anzeige gerundet auf Minuten; im System- und eigenen Plan gleich, alle Tage zusammen |
| 23 | UI | Rückgängig im Sortiermodus | non-blocking | assumed | Kit-Toast mit Aktion; „Rückgängig“ stellt die vorige Reihenfolge lokal wieder her und sendet sie als neuen `planOrderPatch` (wird mit dem offenen Eintrag zusammengeführt) |
| 24 | Workouts | Workout ohne Plan (Plan gelöscht) | non-blocking | assumed | `Workout.planName` bleibt Anzeige-Quelle; Workout-Endpunkte liefern `planId: null`; ein laufendes Workout eines gelöschten Plans lässt sich weiter abschließen. Statistik-Filter `planId` findet keine gelöschten Pläne mehr |
| 25 | UI | Mittiger Kopftitel „Reihenfolge“ (UI-13) und mittiges Badge „System-Plan“ (UI-10): `UiAppPage` hat keinen `center`-Slot, die Frame-Mitte gehört dem Offline-/Sync-Badge | non-blocking | assumed | Kein neuer Slot: im Sortiermodus ist der Seitentitel „Reihenfolge“ (Untertitel Planname); das Badge „System-Plan“ steht in der Muskel-Karte (wie „Eigener Plan“ im Mockup) |
| 26 | Workouts | Bestleistungen eines Workouts ohne Plan | non-blocking | assumed | bleiben leer (Vergleich über `planExerciseId`); Klärung in Etappe 5 |

N/A: Datum und Uhrzeit (Pläne haben keine fachlichen Datumsfelder, nur `updatedAt`); Performance (wenige Pläne je Nutzer, Snapshot ohne Paging).

## Konzept-Gate

✅ Konzept validiert (2026-12-07): keine blockierende Frage offen, alle Aspekte abgedeckt, Annahmen #14–#24 festgehalten, UI-10/12/13 entschieden (jeweils Version 1). Scope ist gesperrt.

## Technical Plan

### Feature Sizing

**Complex.** Schema-Änderung (Pläne und Workouts), neuer Vertrag, Backend + Kit + App, parallelisierbare Pakete. Ausführung nach `multi-agent-usage`.

### Zielbild (zero-tech-debt, Planung)

Trainingspläne laufen wie die Übungen vollständig über den Offline-Kern: Snapshot (System + eigene Pläne samt Plan-Übungen), Schreiben nur über die Outbox, Seiten nur aus SQLite und Kit-Bausteinen. Satz-Ziele stehen einmal in `PlanExercise`; Workouts hängen nicht mehr am Bestand eines Plans.

Entfernungen (Verbraucher nur das tote `frontend/`):
- Endpunkte `GET /api/plans`, `GET /api/plans/:id`, `POST /:id/copy`, `POST|DELETE /:id/favorite`, `PATCH /:id/exercises/reorder`, Adressierung von Plan-Übungen über `exerciseId`; `buildPlanWhere`/`buildPlanQuery`, `calculatePlanDuration`, `buildPlanSetsData` samt Tests und Provider-Matchern.
- Prisma-Modell `PlanExerciseSet` (Seed, `data-generator.js`, `workouts.js`), `@@unique([planId, exerciseId])`.
- `max-lines`-Ausnahme für `srv/services/plans.js` in `.eslintrc.gate.js` (die für `workouts.js` bleibt bis Etappe 5).

Geteilte Regeln an einer Stelle:
- Antwortform: `toPlanRecord(plan, locale, userId)` und `toPlanExerciseRecord(planExercise)` in `srv/services/plans.js`.
- Sichtbarkeit von Übungen: `visibleWhere` aus `srv/services/exercises.js` wird exportiert und von `plans.js` genutzt (F-15).
- Grenzen (#12): `srv/constants/plan-options.js` (`PLAN_DAY_TYPES`, `PLAN_EXERCISE_LIMITS`); in der App in `app/src/components/plans/planOptions.js` gespiegelt (Picker-Bereiche).
- Dauer und Muskel-Sätze (#10, #22): reine Funktionen in `app/src/plans/planMetrics.js`.

### Contract

**Plan-Datensatz (`PlanRecord`)**
```
{ id, name, description|null, isSystem, createdById|null, isFavorite, updatedAt,
  exercises: PlanExerciseRecord[] }   // nach sortOrder
PlanExerciseRecord = { id, planId, exerciseId, dayType: 'BOTH'|'A'|'B', sortOrder, sets, minReps, maxReps,
  targetWeight|null, restSeconds|null, notes|null, updatedAt }
```
Name und Beschreibung von System-Plänen in der Request-Sprache, eigene Pläne unverändert.

**Endpunkte** (alle `authorize([USER_ROLES.USER])`, Header `X-App-Contract`). „Sichtbar“ = System oder eigener Plan; nicht sichtbar → `404`. System-Plan ändern → `403`.
- `GET /api/plans/snapshot` → `200 PlanRecord[]` (System + eigene, kein Paging).
- `POST /api/plans` Body `{ id: UUID*, name*, description, exercises: [{ id: UUID*, exerciseId*, dayType, sortOrder*, sets, minReps, maxReps, targetWeight, restSeconds, notes }] }` → `201 PlanRecord`; gleiche `id` vom selben Nutzer → `200` gespeicherter Datensatz; fremd/System → `409 CONFLICT`; Übung nicht sichtbar → `422 fieldErrors.exercises = INVALID_OPTION`. Kopieren nutzt diesen Endpunkt (#7).
- `PATCH /api/plans/:id` `{ name, description }` → `200 PlanRecord`.
- `DELETE /api/plans/:id` → `204`; Workouts behalten ihren Verlauf (`planId` → `null`).
- `PUT /api/plans/:id/favorite` `{ isFavorite: BOOLEAN* }` → `200 { planId, isFavorite }`.
- `PUT /api/plans/:id/exercise-order` `{ ids: UUID[]* }` → `200 { planId, ids }` (#17).
- `POST /api/plans/:id/exercises` `{ id: UUID*, exerciseId*, dayType, sortOrder*, sets, minReps, maxReps, targetWeight, restSeconds, notes }` → `201 PlanExerciseRecord`; gleiche `id` im selben Plan → `200`; `id` in anderem Plan → `409 CONFLICT`; Übung nicht sichtbar → `422 fieldErrors.exerciseId = INVALID_OPTION` (F-15). Standardwerte: `sets 3`, `minReps 8`, `maxReps 12`, `dayType BOTH`.
- `PATCH /api/plans/:id/exercises/:planExerciseId` Teilfelder (ohne `exerciseId`, `sortOrder`) → `200 PlanExerciseRecord`; nicht im Plan → `404`.
- `DELETE /api/plans/:id/exercises/:planExerciseId` → `204`; Workout-Sätze behalten Übung und Werte (`planExerciseId` → `null`).

**Validierung** (#12, #18): `sets` 1–10, `minReps`/`maxReps` 1–50 mit min ≤ max (Body + gespeicherter Stand), `targetWeight` 0–500 in 0,5-Schritten oder `null`, `restSeconds` 0–600 in 15-s-Schritten oder `null`, `dayType` aus `PLAN_DAY_TYPES`, `name` Pflicht und nicht leer. Verstöße `422` mit `OUT_OF_RANGE` bzw. `INVALID_OPTION`. `null` löscht `targetWeight`, `restSeconds`, `notes`, `description` (Eingabe-Validierung muss `null` für diese Felder zulassen; prüfen, sonst gezielt erweitern).

**Schema** (`prisma/schema.prisma`):
- `PlanExerciseSet` entfernen; `PlanExercise.planSets` entfällt; `@@unique([planId, exerciseId])` entfällt, dafür `@@index([planId])`.
- `PlanExercise.id`/`TrainingPlan.id` bleiben `String @id` (cuid-Default bleibt für Seed; die App sendet UUIDs).
- `Workout.planId String?`, `plan TrainingPlan? @relation(..., onDelete: SetNull)`.
- `WorkoutSet.planExerciseId String?`, `planExercise PlanExercise? @relation(..., onDelete: SetNull)`; neu `WorkoutSet.exerciseId String` + `exercise Exercise @relation(...)` (Restrict) und `Exercise.workoutSets WorkoutSet[]`.
- Ablauf: Agent `npm run db:init`, `npm run db:plan`, Plan im Bericht; `db:apply` auf der Entwicklungs-DB führt der Owner aus. Da `WorkoutSet.exerciseId` Pflicht wird und es Entwicklungsdaten gibt, ist eine Befüllung nötig → im `db:plan` prüfen; falls der Handler das nicht kann, **Needs Decision** (Owner: Entwicklungs-DB zurücksetzen oder Spalte befüllen). Tests nutzen `db:reset:test`.

**Workouts und Statistik (Entkopplung, minimal)**
- `buildWorkoutSetsData`: Sätze `1..planExercise.sets` mit Zielen aus `PlanExercise` statt `planSets`; schreibt `exerciseId`.
- Alle Lesestellen `set.planExercise.exercise` → `set.exercise` (`workouts.js`, `stats.js`); `stats.js` ermittelt Übungen über `WorkoutSet.exerciseId`.
- `exercises.js` Delete: `409 EXERCISE_IN_USE` auch bei `workoutSet.count > 0` (#15).
- Workout-Antworten mit `planId: null` funktionieren (#24). Verhalten sonst unverändert; bestehende Workout- und Statistik-Integrationstests bleiben grün und decken einen gelöschten Plan bzw. eine entfernte Plan-Übung ab.

**App: SQLite-Migration v3**
```
plans (id TEXT PK, name TEXT NOT NULL, description TEXT, isSystem INTEGER NOT NULL, isFavorite INTEGER NOT NULL,
  createdById INTEGER, updatedAt TEXT NOT NULL)
planExercises (id TEXT PK, planId TEXT NOT NULL, exerciseId TEXT NOT NULL, dayType TEXT NOT NULL, sortOrder INTEGER NOT NULL,
  sets INTEGER NOT NULL, minReps INTEGER NOT NULL, maxReps INTEGER NOT NULL, targetWeight REAL, restSeconds INTEGER,
  notes TEXT, updatedAt TEXT NOT NULL)
```

**App: Domänen-Modul `app/src/plans/planStore.js`** (Referenz `exerciseStore.js`, `app-guidance.md` §6)
- Lesen: `listPlans()` (mit `exercises`-Anzahl und Muskelgruppen für Filter), `getPlan(id)` (mit `exercises` nach `sortOrder`, je Eintrag die lokale Übung angehängt), `getPlanExercise(id)`, `failedPlanIds()`, `planIdsUsingExercise(exerciseId)` (nur eigene Pläne, für die Lösch-Sperre #13).
- Schreiben (lokal zuerst, Datensatz mutieren, dann `enqueue`):
  - `createPlan(fields)` → `planCreate` (voller Body, `exercises: []`); `copyPlan(plan, name)` → `planCreate` mit allen Plan-Übungen (neue UUIDs).
  - `patchPlan(plan, fields)` → `planPatch`; `deletePlan(plan)` → Zeilen (Plan + Plan-Übungen) löschen, `planDelete { name }`.
  - `setPlanFavorite(plan, isFavorite)` → `planFavoritePatch`.
  - `reorderPlanExercises(plan, ids)` → `sortOrder` lokal, `planOrderPatch { ids }` (Entity = Plan).
  - `addPlanExercise(plan, exercise)` → Standardwerte (#19), `sortOrder = max + 1`, `planExerciseCreate { planId, ... }`.
  - `patchPlanExercise(planExercise, fields)` → `planExercisePatch { planId, ...fields }`; `removePlanExercise(planExercise)` → `planExerciseDelete { planId, name }`.
- Sender je Kind (Create/Patch/Favorit/Order speichern die Antwort nur, solange der gesendete Eintrag der einzige der Entität ist; Delete: `404` = erledigt).
- Pull `registerPull('plans')` nach Regel #16, in einer Transaktion.
- Labels für alle acht Kinds (`unsent.actions.<kind>`), Titel = Planname bzw. Übungsname.
- Import aus `main.js`.

**Kit (neu oder erweitert)**
- `UiMuscleMap`: Prop `legend: 'dots' | 'bars'` (Standard `dots`), **`legendUnitLabel`**, **`legendTitle`**, **`untrainedLabel`** (Zeile „Nicht trainiert: …“); Balken relativ zum Maximum (Mockup UI-10 V1).
- `UiListRow`: Prop `number` (Nummer im Icon-Feld statt Icon).
- `UiSortableList` (`data/` oder `surfaces/`): `items` (mit `id`), Slot je Zeile, Griff rechts, Ziehen per Touch und Maus, Zustände gehoben/Platzhalter, Event `reorder(ids)` nach jedem Ablegen, **`handleLabel`** (Barrierefreiheit). Ohne Fremdbibliothek, falls mit vertretbarem Aufwand machbar; sonst Bibliothek nach Lizenzprüfung.
- `UiNumberPickerSheet`: Prop **`emptyLabel`** (Footer-Knopf, übergibt `null`), Prop `range` (zwei gekoppelte Räder, `modelValue = [min, max]`, min ≤ max; Commit bei „Fertig“).
- `UiFieldRow`: Prop `muted` (gedämpfter Standardwert, z. B. „Standard · 1:30“).
- Toast: `useUiToast()` + `UiToast` (Text, eine Aktion, Auto-Schließen) – für „Rückgängig“ (#23).
- Kopf-Aktion „Fertig“ als Text-Pille: vorhandene `UiActionButton`/`UiAppPage actions` prüfen, sonst Variante ergänzen.
- Icons: `actions.reorder` (Griff), `actions.undo`, `tracker.plan` (prüfen), `tracker.sets`, `tracker.weight`, `tracker.day` (vorhandene prüfen).
- Specs, Playground-Abschnitte, `component-map.md`, `icons.md`.

### UI-Anforderungen

- **UI-08 Liste** (nach UI-01 V1): `UiAppPage` „Pläne“, Untertitel „N von M Plänen“, Aktion „+“ (Anlege-Sheet: Name Pflicht). `UiSearchBar` mit Filter-Sheet (Muskelgruppen, „Nur Favoriten“, „Nur eigene“, „Nur System“), aktive Filter als `UiFilterChip`. `UiListRow` je Plan: Name, Beschreibung „N Übungen · ca. X min · Muskelgruppen“, Stern-Knopf, Badge „Eigener“/„System“, ggf. „Nicht übertragen“; `unsentNotice.vue` oben; `UiEmptyState`.
- **UI-09/10 Detail – Version 1**: Kopf Zurück, Stern; eigener Plan `UiActionMenu` (Kopieren, Sortieren, Löschen → `UiConfirmDialog` „Der Trainingsverlauf bleibt erhalten.“), System-Plan Kopieren-Symbol und Badge „System-Plan“. Titel Name, Untertitel „N Übungen · ca. X min“. Kopf-Karte `UiMuscleMap legend="bars"` mit „Sätze je Muskelgruppe“ und Gesamtzahl. „Allgemein“: Name (`UiFieldRow`, Text, Blur/Enter), Beschreibung (Sheet mit `UiTextInput autogrow`), Geschätzte Dauer (Anzeige „Σ Sätze × 45 s + Pausen“). „Übungen · N Einträge“: `UiListRow number` mit Name, Badge „Tag A/B“ (nur wenn nicht beide), Notiz-Symbol, Beschreibung „4 × 6–8 · 80 kg · 2:30 Pause“; eigener Plan Chevron, „Übung hinzufügen“ als Akzent-Zeile (Auswahl-Sheet #19). System-Plan ohne Name-Zeile und ohne Hinzufügen.
- **UI-11 Übungsauswahl** (ohne Mockup): `UiSheet` „Übung hinzufügen“ mit `UiSearchBar` und `UiListRow`s der lokalen Übungen (Name, Muskelgruppen), Tippen fügt hinzu und öffnet UI-12.
- **UI-12 Plan-Übung – Version 1**: Route `/plans/:planId/exercises/:planExerciseId`, Titel Übungsname, Untertitel „Planname · Muskelgruppen“. Gruppe „Ziele“: Sätze (`UiNumberPickerSheet` 1–10), Wiederholungen (`range` 1–50), Zielgewicht (0–500, 0,5, `emptyLabel` „Kein Ziel“), Pause (0–600, 15 s, Anzeige m:ss, `emptyLabel` „Standard“, leer gedämpft „Standard · m:ss“), Trainingstag (`UiSelectField appearance="row"` Beide/Tag A/Tag B, sofort). Notiz (`UiTextInput autogrow`, Blur). „Übung ansehen“ → `/exercises/:id`; „Aus Plan entfernen“ (negativ, `UiConfirmDialog`) → zurück zum Plan. System-Plan: nur Anzeige (#20).
- **UI-13 Sortiermodus – Version 1**: Aktion „Sortieren“ schaltet die Detailseite in den Modus: Kopf „Reihenfolge“ + „Fertig“ (kein Zurück), Muskel-Karte, „Allgemein“ und Nav-Pille ausgeblendet; `UiSortableList` mit einzeiligen Zeilen (Nummer, Name, Tag-Badge, Griff rechts). Nach jedem Ablegen `reorderPlanExercises`, Toast „<Übung> auf Platz N · Rückgängig“ (#23).
- **UI-14 Lösch-Sperre**: In `exerciseDetailPage.vue` ist „Löschen“ bei `planIdsUsingExercise(id).length > 0` deaktiviert bzw. öffnet einen Hinweis „Die Übung wird in einem Trainingsplan verwendet.“ (Text `unsent.reasons.EXERCISE_IN_USE`).

### Arbeitspakete

Alle Pakete lesen vorab `AGENTS.md`, `PROJECT-SPECIFIC.md` und diesen Plan.

#### WP1 – Backend Pläne und Schema
- Subagent A, Welle 1, parallel zu WP3.
- Write-Scope: `prisma/schema.prisma`, `srv/routes/plans.js`, `srv/services/plans.js`, `srv/constants/plan-options.js`, `srv/constants/api-error-codes.js` (falls nötig), `srv/server/input-validation.js` (nur `null`-Zulassung, falls nötig), `srv/data/seed/plans.js`, `srv/data/data-generator.js`, `srv/services/exercises.js` (nur `visibleWhere` exportieren), `test/integration/plans.js`, `test/provider/plans.js` + Matcher, `.eslintrc.gate.js` (Ausnahme `plans.js` entfernen).
- Inhalt: Contract „Endpunkte“, „Validierung“, „Schema“ (das ganze Schema inkl. Workout-Felder, damit es nur einen Schema-Schritt gibt); Entfernungen; Integrationstests (Snapshot-Sichtbarkeit inkl. fremdem Plan, Übersetzung de/en, Create 201/200/409/422 inkl. Kopie mit Übungen und fremder Übung, Patch 403/404, Delete 204 mit vorhandenem Workout, Favorit idempotent/404, Order inkl. #17, Plan-Übung Create/Patch/Delete mit F-15, Grenzen, min ≤ max); Provider-Tests (Snapshot, Create, Patch, Plan-Übung, Favorit, Order); `npm run db:init` + `npm run db:plan`, Plan im Bericht.
- Detail Instructions: `crud-operations.md`, `srv-tests-guidance.md`, `db-model-guidance.md`.
- Abnahme: Plan-Tests grün (fokussiert), `npm run lint` grün, `plans.js` < 500 Zeilen ohne Ausnahme.

#### WP2 – Backend Workout-Entkopplung
- Subagent B, Welle 2 (startet, wenn WP1 Schema und `db:init` fertig hat).
- Write-Scope: `srv/services/workouts.js`, `srv/services/stats.js`, `srv/services/exercises.js` (Delete-Regel #15), `test/integration/workouts.js`, `test/integration/stats.js` (falls vorhanden), `test/integration/exercises.js` (Delete mit Verlauf), betroffene Provider-Tests/Matcher für Workouts.
- Inhalt: Contract „Workouts und Statistik“, #15, #24; keine weiteren Workout-Änderungen (Etappe 5).
- Detail Instructions: `srv-tests-guidance.md`, `crud-operations.md`.
- Abnahme: `npm run test:ci`, `npm run test:provider`, `npm run lint` grün.

#### WP3 – Kit
- Subagent C, Welle 1, parallel zu WP1.
- Write-Scope: `ui-kit/**`.
- Inhalt: Contract „Kit“; Vorlagen: Mockups UI-10 V1, UI-12 V1, UI-13 V1 (HTML in `.ai/features/etappe-4-trainingsplaene/mockups/`).
- Detail Instructions: `ui-kit/ai-instructions/{index,component-map,saving,icons,design-tokens}.md`, `frontend-tests-guidance.md`.
- Abnahme: `npm run test:ui-kit` (Schwellen), `npm run lint`.

#### WP4 – App: Domäne Pläne
- Subagent D, Welle 2 (nach WP1; Fixtures vom lokalen Server). Parallel zu WP2.
- Write-Scope: `app/src/offline/migrations.js` (v3), `app/src/plans/**`, `app/src/outbox/unsentEntries.js` (nur falls ein neuer Code-Grund nötig), `app/src/main.js`, `app/tests/offline/**` (Migration), `app/tests/plans/**`, `app/tests/fixtures/**`, `app/tests/setup/handlers/**`, `app/src/i18n/**` (nur Abschnitt `unsent.actions` für die acht Kinds).
- Inhalt: Contract „Migration v3“, „Domänen-Modul“, `planMetrics.js` (#10, #22); Specs (Pull mit Regel #16, alle Schreibwege lokal + Outbox, Sender-Antworten, Delete-404, Kopie mit neuen UUIDs, Order, `planIdsUsingExercise`, Metriken).
- Detail Instructions: `app-guidance.md`, `crud-operations.md`, `frontend-tests-guidance.md`.
- Abnahme: `npm run test:frontend` grün, Abdeckung `src/offline/**` ≥ 90 %.

#### WP5 – App: Seiten Pläne
- Subagent E, Welle 3 (nach WP3, WP4).
- Write-Scope: `app/src/pages/plansPage.vue`, `app/src/pages/planDetailPage.vue`, `app/src/pages/planExercisePage.vue`, `app/src/components/plans/**`, `app/src/router.js` (Routen `/plans`, `/plans/:id`, `/plans/:planId/exercises/:planExerciseId`; Platzhalter `plans` entfällt), `app/src/i18n/**` (Abschnitte `plans`, `dayTypes`), `app/tests/pages/plan*`, `app/tests/components/plans/**`.
- Inhalt: UI-08 bis UI-13 nach „UI-Anforderungen“.
- Detail Instructions: `vue-guidance.md`, `app-guidance.md`, `frontend-tests-guidance.md`, `ui-kit/ai-instructions/{index,component-map,saving,icons,design-tokens}.md`.
- Abnahme: Specs je Seite/Komponente (Erfolg, leer, System-Plan nur lesen, Sortiermodus, Fehler), Lint grün.

#### WP6 – App: Lösch-Sperre Übungen
- Subagent F, Welle 3 (nach WP4), parallel zu WP5 (disjunkte Dateien).
- Write-Scope: `app/src/pages/exerciseDetailPage.vue`, `app/tests/pages/exerciseDetail*`.
- Inhalt: UI-14.
- Detail Instructions: `vue-guidance.md`, `app-guidance.md`, `frontend-tests-guidance.md`.

#### WP7 – Doku und Roadmap
- Subagent G, nach WP1–WP6.
- Write-Scope: `.ai/detail-instructions/app-guidance.md` (Migration v3, Plan-Domäne, Regel „gehaltener Plan“ #16 als allgemeine Regel für Domänen mit Kind-Datensätzen), `.ai/detail-instructions/crud-operations.md` (Kind-Datensätze unter einem Eltern-Pfad, Reihenfolge als `PUT`-Zustand), `docs/migration-roadmap.md`, dieser Plan (Umsetzungsstand).

#### Ablauf
1. Welle 1 parallel: WP1, WP3.
2. Owner: prüft `db:plan` aus WP1 und führt `npm run db:apply` auf der Entwicklungs-DB aus (Needs Decision, falls die Befüllung von `WorkoutSet.exerciseId` nicht automatisch geht). Tests laufen unabhängig davon über `db:reset:test`.
3. Welle 2 parallel: WP2, WP4.
4. Welle 3 parallel: WP5, WP6.
5. WP7.
6. Verification Agent: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run build:mobile`; iOS-Simulator gegen den lokalen Server (`PORT=9101 npm run mobile:ios`): Liste, Suche, Filter, Anlegen, Bearbeiten, Übung hinzufügen/bearbeiten/entfernen, dieselbe Übung zweimal, Sortieren mit Rückgängig, Kopieren (System und eigen), Favorit, Löschen, Lösch-Sperre in der Übungsdetailseite, offline ändern und wieder online.
7. Review Agent (Plan-Treue), PR Review (`pr-review-orchestrated`), Findings Validation, Fix Planning, Fixes, Final Verification – wie Etappe 3; Findings in diesen Plan.
8. Roadmap: Status Etappe 4, neue Entscheidungen (#1–#4, #9, #15).

### Applicable Guidance

`PROJECT-SPECIFIC.md`, `.ai/detail-instructions/{app-guidance,vue-guidance,crud-operations,frontend-tests-guidance,srv-tests-guidance,db-model-guidance}.md`, `ui-kit/ai-instructions/{index,component-map,saving,validation,icons,design-tokens}.md`.

## Definition of Done

- In-Scope → Pakete: Bestandsaufnahme → dieser Plan; Snapshot, Creates idempotent, Favorit, Order, F-15, Entfernungen, Schema → WP1; Workout-Entkopplung, `workouts.js` ohne `planSets`, #15 → WP2; Balken-Legende, sortierbare Liste und weitere Kit-Bausteine → WP3; Migration v3, Store, Pull, Sender, Labels → WP4; Seiten Liste/Detail/Plan-Übung/Auswahl/Sortieren → WP5; Lösch-Sperre → WP6; Doku/Roadmap, `max-lines`-Ausnahme → WP1 + WP7.
- UI: UI-10 V1, UI-12 V1, UI-13 V1 umgesetzt; UI-08, UI-11, UI-14 nach den Anforderungen oben; beide Varianten bleiben im Plan referenziert.
- Annahmen #14–#24 sind dem Owner vor der Freigabe gezeigt.
- Tests: Backend-Integration (Pläne, Workouts mit gelöschtem Plan/entfernter Plan-Übung, Statistik, Übung löschen mit Verlauf), Provider (Pläne, Workouts angepasst), Kit-Specs (alle neuen/erweiterten Bausteine), App-Specs (Migration v3, Store, Sender, Pull, Metriken, Seiten, Lösch-Sperre).
- Befehle: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run build:mobile`, Simulator-Durchlauf.
- Unverändert: Workout-Ablauf und -Endpunkte außer der Entkopplung, Statistik-Ergebnisse für bestehende Daten, Übungs-Endpunkte außer der erweiterten Lösch-Regel, Notiz-Endpunkte, `frontend/`-Quellen.

## Umsetzungsstand

- WP1 Backend Pläne und Schema: erledigt (2026-12-07). 45 Integrations- und 8 Provider-Tests; `plans.js` 346 Zeilen ohne Ausnahme. Ergänzungen: `422 TOO_SHORT` bei leerem Namen, `422 exercises=DUPLICATE_VALUE`, `409` bei vergebener Plan-Übungs-ID, `exercise-order` vergibt `sortOrder` ab 0.
- WP2 Workout-Entkopplung: erledigt. Workout-Sätze liefern `exercise` statt `planExercise.exercise`; #15, #24; `getCopySuffix` und `test/unit/plans.js` entfernt; `test:ci`, `test:provider`, `lint` grün.
- WP3 Kit: erledigt. API: `UiMuscleMap legend="bars"` (+ `legendTitle`, `legendUnitLabel`, `untrainedLabel`), `UiListRow number`/`valueMuted`, `UiFieldRow muted`, `UiSortableList` (`items`, `handleLabel`, Event `reorder(ids, { id, index })`, nicht in `UiListGroup` setzen), `UiNumberPickerSheet` (`emptyLabel`, `range` mit `minLabel`/`maxLabel`/`rangeSeparator`, `modelValue` Zahl/Array/`null`), `useUiToast().show({ message, actionLabel, onAction, icon, timeout })` + `UiToast` im Default-Slot von `UiAppFrame`, `UiActionButton pill`; Icons `action.reorder|undo|view`, `data.note|description`, `tracker.sets|reps|weight|day`. `test:ui-kit` grün (100 %/99,84 %).
- WP4 App-Domäne: erledigt. Migration v3, `planStore.js` (API: `listPlans`, `getPlan`, `getPlanExercise`, `failedPlanIds` → `Set`, `planIdsUsingExercise` → `string[]`, `createPlan`, `copyPlan(plan, name)`, `patchPlan`, `deletePlan`, `setPlanFavorite`, `reorderPlanExercises(plan, ids)` sortiert `plan.exercises` um, `addPlanExercise(plan, exercise)` hängt an und gibt zurück, `patchPlanExercise`, `removePlanExercise` – Seite entfernt den Eintrag selbst aus `plan.exercises`), `planMetrics.js` (`restSecondsOf`, `planDurationMinutes`, `setsPerMuscleGroup`). Abweichungen: Sender übernehmen Antworten nur, wenn der Eintrag der einzige offene des ganzen Plans ist (konsistent mit #16); `deletePlan` verwirft offene Einträge seiner Plan-Übungen; `unsent.domains.plans` ergänzt. Fixtures nach `toPlanRecord` gebaut (Entwicklungs-DB noch nicht migriert). `test:frontend:coverage` grün (280 Tests).
- WP6 Lösch-Sperre: erledigt. „Löschen“ einer Übung in einem eigenen Plan zeigt statt der Bestätigung einen `UiNoticeBanner` (warning) mit `unsent.reasons.EXERCISE_IN_USE` (`UiActionMenu` kennt kein `disabled`, `errors.EXERCISE_IN_USE` existiert nicht). Specs 13/13 grün.
- WP5 Seiten: erledigt. Liste, Detail, Auswahl, Plan-Übung, Sortiermodus; `test:frontend:coverage` grün (343 Tests), `build:mobile` grün. Abweichungen: Sortiermodus als Route `/plans/:id/order` (Nav-Pille über `route.meta.hideNav`); Wiederholungen speichern `{ minReps, maxReps }` gemeinsam bei „Fertig“; Hinweiszeilen im Sortiermodus weggelassen; Muskel-Karte Titel „N Sätze“ mit Badge daneben; Pause-Picker startet bei leerem Wert bei 0. Offene Kit-Lücken (für die Fix-Planung): `UiFieldRow` ohne zweite Zeile (Beschreibung steht rechts), `UiListRow` ohne Akzent-Ton („Übung hinzufügen“), `UiSearchBar` ohne Variante ohne Filter-Knopf, `UiNumberPickerSheet` ohne Startwert für `null`. Offen: `placeholder.plans` samt Spec-Verwendung entfernen; Einzel-Specs für `planGeneral`, `planExerciseTargets`, `planList`, `planMuscleCard`, `planExerciseList` fehlen.
- WP7 Doku und Roadmap: erledigt (`app-guidance.md` §1/§3/§6 „Domains with child records“, `crud-operations.md` Kind-Datensätze, Roadmap Etappe 4 + Hinweise für Etappe 5).
- Für die Fix-Planung (aus WP7): Das Zurückhalten in `outbox.js` nach `failed`/5xx/408 gilt nur je `entityId`. Scheitert oder hängt ein `planCreate`, gehen `planExerciseCreate`/`planExercisePatch` desselben Plans trotzdem raus → 404 → zweiter Eintrag „Nicht übertragen“.
- Verifikation automatisch (2026-12-07): `npm run lint`, `test:ci` (191, c8 90,06 %), `test:provider` (22), `test:ui-kit` (452, 100 %), `test:frontend:coverage` (343, 98,3 %) – alle Exit 0. Simulator-Durchlauf wartet auf den DB-Reset (ND-1).
- Fixes (2026-12-11): Fix 1 Kit (P-03, R-03 `UiListRow wrap`/`UiFieldRow description`, R-04 `tone="accent"`, O-4 `UiNumberPickerSheet emptyStart`, R-06 `UiSearchBar` ohne Filter-Knopf, P-09, P-21), Fix 2 Backend (P-04, P-13, P-18, P-19, P-17), Fix 3 Outbox/Store (O-1 `outbox.parentId` inkl. „gehaltenes Kind hält Eltern“, R-02 Merge, O-3 Pull-Aufräumen, R-09, P-13, P-15, O-2 dokumentiert), Fix 4+5 Seiten und Specs (R-03..R-08, P-06..P-08, O-7, O-8, neue Komponenten-Specs). Alle umgesetzten Findings: erledigt; R-10, P-10, P-12, P-14 nicht umgesetzt (siehe Spalte bzw. Roadmap).
- Verifikation automatisch (2026-12-11): `npm run lint`, `test:ci` (147 Unit + 195 Integration), `test:provider` (22), `test:ui-kit` (464, 100 %/99,85 %), `test:frontend:coverage` (375, 98,25 %), `build:mobile` – alle Exit 0.
- Simulator-Durchlauf (2026-12-11, iPhone 18 Pro, nach `db:reset` durch den Agenten mit Owner-Freigabe): Anmeldung, Plan-Liste, System-Plan (Beschreibung als zweite Zeile), Kopie (`POST /api/plans`), „Übung hinzufügen“ in Akzentfarbe, Auswahl nur mit Suche, Plan-Übung anlegen, Pause-Picker startet beim Standard 180 s und „Fertig“ ohne Drehen sendet nichts, Sortiermodus per Griff mit Rückgängig-Toast, Toast schließt bei „Fertig“, `PUT …/exercise-order`, Auswahl-Zeile in der Sprachwahl wieder in Akzentfarbe – alles wie erwartet. Hinweis: Ein Gerät mit der alten, unveröffentlichten v3 (ohne `outbox.parentId`) muss die App neu installieren, sonst scheitert die Anmeldung.

## Findings (Review Etappe 4)

### Plan-Treue-Review (R)

| ID | Schwere | Ort | Befund | Empfehlung | Validierung |
|---|---|---|---|---|---|
| R-01 | major | `app/src/offline/outbox.js:75`, `planStore.js` | Kind-Einträge (Plan-Übung) werden nicht hinter einem gescheiterten/hängenden `planCreate` bzw. `exerciseCreate` zurückgehalten → 404/422 → bleibender „Nicht übertragen“-Eintrag; MSW-Handler verdeckt es (antwortet immer 201) | Kind-Einträge hinter dem Eltern-Datensatz zurückhalten (z. B. `outbox.parentId`, in `failed`- und `held`-Prüfung); Handler 404 für unbekannte Pläne; Test | bestätigt (major) → Fix 3, `outbox.parentId` (O-1) |
| R-02 | major | `outbox.js:27` `mergeTarget`, `planStore.js:188` | `planOrderPatch` wird in einen älteren Eintrag gemischt und überholt einen späteren `planExerciseCreate` → Reihenfolge geht still verloren | Order nicht über spätere Kind-Einträge hinweg mischen (gleiche Eltern-Klammer wie R-01); Test; `app-guidance.md` | bestätigt (major) → Fix 3, `mergeTarget` inkl. Kind-Einträge |
| R-03 | major | `planGeneral.vue`, `uiListRow.vue:161` | Beschreibung einzeilig rechts mit Ellipse statt umbrechender zweiter Zeile (UI-10 V1); im System-Plan unlesbar | Kit: `UiFieldRow`/`UiListRow` zweite Zeile, in `planGeneral` nutzen | bestätigt (major) → Fix 1+4, `UiListRow wrap`/`UiFieldRow description` |
| R-04 | minor | `planExerciseList.vue:33` | „Übung hinzufügen“ ohne Akzent-Ton | Kit `UiListRow tone="accent"` | bestätigt → Fix 1+4, `tone="accent"` |
| R-05 | minor | `planExerciseTargets.vue:66`, `uiNumberPickerSheet.vue:179` | Picker startet bei `null` auf `min` statt auf geltendem Standard; Pause im Picker in Sekunden statt m:ss | Kit-Startwert für `null`, m:ss-Format prüfen | teilweise (m:ss nur in der Zeile) → O-4 |
| R-06 | minor | `planExercisePickerSheet.vue:9` | Muskelgruppen-Filter als Workaround für `UiSearchBar` mit Pflicht-Filter-Knopf | Kit: `UiSearchBar` ohne Filter-Knopf, lokalen Filter entfernen | bestätigt → Fix 1+4, Filter-Knopf optional (O-7) |
| R-07 | minor | `app/tests/components/plans/` | Einzel-Specs fehlen (`planGeneral`, `planExerciseTargets`, `planList`, `planMuscleCard`, `planExerciseList`, `planFilters.js`) | ergänzen | bestätigt → Fix 5 |
| R-08 | minor | i18n, `placeholderPage.vue:18`, Spec | `placeholder.plans` tot | entfernen | bestätigt (nit) → Fix 4+5 |
| R-09 | minor | `planStore.js:8,19,100` | `getPlanExercise` nur in Spec genutzt; Kommentar zu `removePlanExercise` falsch | entfernen / korrigieren | bestätigt (nit) → Fix 3 |
| R-10 | minor | `planExerciseList.vue:24` | Notiz-Symbol als rohes `q-icon` in der App | Kit-Baustein (Zeilen-Marker) | teilweise → nicht umsetzen (ein Einsatz, Vorbild vorhanden) |
| R-11 | minor | `planStore.js:86`, `planOptions.js:18` | Plan-Übung ohne lokale Übung (verworfenes `exerciseCreate`) lässt Liste/Detail abstürzen | beim Verwerfen eines `exerciseCreate` abhängige lokale Plan-Übungen samt Outbox-Einträgen entfernen | bestätigt → O-3 |

### PR-Review (P, `pr-review-orchestrated`)

| ID | Schwere | Ort | Befund | Dublette | Validierung |
|---|---|---|---|---|---|
| P-01 | major | `planStore.js:198`, `outbox.js:75` | Kind-Einträge nicht hinter Plan-/Übungs-Create zurückgehalten | R-01 | = R-01 |
| P-02 | major | `planStore.js:188`, `outbox.js:27` | Order-Merge überholt späteren Kind-Create | R-02 | = R-02 |
| P-03 | major | `ui-kit/.../uiListRow.vue:200` | `--selected`-Block zerschossen (Icon 13px, ohne Akzentfarbe), z. B. Sprachauswahl im Profil | – | bestätigt (major) → Fix 1, Block aus HEAD wiederherstellen |
| P-04 | minor | `srv/services/workouts.js:531,846` | `restSeconds || …` macht Pause 0 zu Standard | – | bestätigt → Fix 2, `??` |
| P-05 | minor | `planStore.js:86,311,321`, `planOptions.js:18`, `planMetrics.js` | Plan-Übung ohne lokale Übung → TypeError in Liste/Detail; Label ohne Eintrag | R-11 | = R-11 |
| P-06 | minor | `planOrderList.vue:52` | Rückgängig-Toast überlebt Navigation → Order-Patch auf gelöschten Plan, Label-TypeError | – | bestätigt → Fix 4 (O-5) |
| P-07 | minor | `router.js`, `planDetailPage.vue:3` | Sortier-Route für System-Pläne möglich | – | teilweise (nit) → Fix 4 |
| P-08 | minor | `exerciseDetailPage.vue:176` | Lösch-Sperre nur beim Laden berechnet | – | teilweise → Fix 4, Prüfung beim Tippen |
| P-09 | minor | `uiSortableList.vue:99` | kein Filter auf `pointerId`/`button` | – | bestätigt → Fix 1 |
| P-10 | minor | `uiSortableList.vue:94` | kein Auto-Scroll / `scrollY` beim Ziehen | – | teilweise (nit) → zurückgestellt (O-6) |
| P-11 | minor | `uiNumberPickerSheet.vue:179` | bei `null` Start auf `min`, „Fertig“ speichert ungewollt `min` | R-05 | = R-05 |
| P-12 | minor | `prisma/schema.prisma` | kein Index auf `WorkoutSet.exerciseId` | – | teilweise (nit) → Roadmap Etappe 5 (O-6) |
| P-13 | minor | `plans.js`, `workouts.js` | Sortierung nur nach `sortOrder`, nicht deterministisch | – | bestätigt (nit) → Fix 2+3, `id` als zweiter Schlüssel |
| P-14 | minor | `plans.js` | Race bei parallelem Create-Retry → P2002/P2025 → 500 | – | verworfen (heilt über 5xx-Retry) |
| P-15 | minor | `app/tests/setup/handlers/plans.js` | MSW-Handler gutmütiger als Backend | R-01 | = R-01, Overrides je Test |
| P-16 | minor | Kit-Specs Sortable/Picker | fehlende Fälle | – | teilweise → mit Fix 1 |
| P-17 | minor | `test/integration/plans.js` | fehlende Fälle (PATCH ignoriert `exerciseId`/`sortOrder`, Favoriten-Isolation, fremder Plan, doppelte IDs) | – | teilweise → Fix 2, nur Favoriten-Isolation |
| P-18 | nit | `plans.js`, `routes/plans.js` | Schrittprüfung vor 403/404, zwei Fehlerrunden, `sortOrder` ohne `max` | – | teilweise → Fix 2, nur `sortOrder max` |
| P-19 | nit | `workouts.js:12`, `exercises.js`, `planStore.js` | lokales `PLAN_DAY_TYPES`, Fehlermeldung „used in a plan“, `getPlanExercise` ungenutzt | R-09 | teilweise → Fix 2 (Konstante, Meldung „Exercise is in use“) |
| P-20 | nit | `planExerciseList.vue:24`, `planExercisePickerSheet.vue:19` | Notiz-Symbol als `q-icon`, lokales `q-my-sm` | R-10 | teilweise → entfällt mit R-06 |
| P-21 | nit | `planFilterSheet.vue:28`, `uiMuscleMap.vue:77`, `uiSortableList.vue:41` | „Nur eigene“ + „Nur System“ gleichzeitig; Balken-Titel ohne Daten; gleiche Griff-Labels | – | teilweise → Fix 1 (Balken ohne Daten) + Fix 4 (Filter-Ausschluss, O-8); Griff-Labels zurückgestellt |

Validierung (2026-12-07): siehe Spalte. Fix-Pakete: 1 Kit, 2 Backend, 3 App-Outbox/Store (+ `app-guidance.md`), 4 App-Seiten/i18n/Router, 5 App-Specs. Reihenfolge: 1, 2, 3 parallel; 4 nach 1 und 3; 5 zuletzt. Owner-Fragen O-1 bis O-8 (unten unter Needs Decision).

Hinweis Produktion (P, Backend): `WorkoutSet.exerciseId` Pflicht und `PlanExerciseSet`-Entfernung brauchen in Etappe 7 eine zweistufige Befüllung → Roadmap.

## Needs Decision

- **O-1 bis O-8 (Fix-Planung, 2026-12-07):** O-1 `outbox.parentId` in v3 (nicht ausgeliefert); O-2 Plan-Übung wartet nicht auf `exerciseCreate`, bekannte Grenze, „Erneut senden“ löst es; O-3 Plans-Pull entfernt lokale Plan-Übungen ohne lokale Übung samt Outbox-Einträgen; O-4 Picker-Prop `emptyStart` (Pause startet beim geltenden Standard, Gewicht bei 0), „Fertig“ ohne Bewegung bei leerem Wert speichert nichts; O-5 Rückgängig nur im Sortiermodus; O-6 Auto-Scroll und Indizes zurückgestellt; O-7 Muskel-Filter in der Übungsauswahl entfernen; O-8 „Nur eigene“/„Nur System“ schließen sich aus. Status: **Owner 2026-12-11: alle Empfehlungen übernommen.**

- **ND-1 Entwicklungs-DB (WP1, 2026-12-07):** `db:plan` blockiert: `WorkoutSet.exerciseId` ist Pflicht ohne Default (90 bestehende Zeilen), `PlanExerciseSet` (44 Zeilen) nur mit `--allow-loss`. Optionen: (a) Entwicklungs-DB zurücksetzen (Owner), danach `db:apply`; (b) zweistufig: Spalte erst optional, `UPDATE "WorkoutSet" ws SET "exerciseId" = pe."exerciseId" FROM "PlanExercise" pe WHERE pe.id = ws."planExerciseId"`, dann Pflicht. Geparkt: Simulator-Durchlauf. Tests laufen über `db:reset:test` unabhängig davon. **Entschieden (Owner 2026-12-07): (a) zurücksetzen**; der Owner führt `npm run db:reset` aus.
