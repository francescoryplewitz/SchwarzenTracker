# Etappe 5 – Workouts

Status: umgesetzt, reviewt und verifiziert (2026-12-12)
Branch: `etappe-0` (alle Etappen in einem PR)

## Scope

### Feature Goal

Die dritte Domäne läuft vollständig offline über den Offline-Kern: Ein Workout wird auf dem Gerät gestartet, durchgeführt, pausiert, abgebrochen oder abgeschlossen, ohne Netz. Workouts samt Sätzen, Notizen und Ausführungs-Feedback liegen in SQLite, alle Änderungen gehen über die Outbox. Das Datenmodell wird bereinigt (Vorbelegung, Notizen, Bestleistungen über die Übung statt über die Plan-Übung).

### User Outcome

- Unter „Training“ sieht der Nutzer ein laufendes Workout zum Fortsetzen, startet ein neues Workout aus einem Plan (mit A/B-Vorschlag) und sieht seinen Verlauf, auch ohne Netz.
- Im laufenden Workout trägt er Gewicht und Wiederholungen je Satz ein (vorbelegt mit den letzten Werten), schließt Sätze ab, nutzt den Pausentimer, pausiert und setzt fort, bricht ab oder schließt ab.
- Er sieht und schreibt Notizen zu einer Übung und gibt Feedback zur Ausführung.
- Nach dem Abschluss sieht er eine Zusammenfassung mit Dauer, Sätzen und Bestleistungen.
- Eine Übung aus dem Workout-Verlauf lässt sich in der App nicht mehr löschen (lokale Sperre mit Hinweis).

### In Scope (vorläufig)

- Bestandsaufnahme der Domäne (unten) mit Entscheidung: bleibt / fliegt raus / wird erweitert
- Backend: Snapshot `GET /api/workouts/snapshot`, idempotentes Create mit Geräte-UUID (Workout mit Sätzen), Zustandsänderungen und Satz-Änderungen mit Geräte-Zeitstempeln, Löschen; Entfernen der Listen-, Detail-, Active-, Start-Options- und Aktions-Endpunkte
- Schema: Umgang mit `PlanExerciseProgressSet`, `ExerciseNote`/`ExerciseNoteHistory`, `UserExerciseExecutionFeedback`; Index auf `WorkoutSet.exerciseId`
- Notizen und Feedback offline (Endpunkte nach Domänen-Konvention)
- `srv/services/workouts.js` ohne `max-lines`-Ausnahme
- `srv/services/stats.js` läuft mit dem neuen Modell weiter (keine fachliche Änderung, Etappe 6)
- App: SQLite-Migration v4, Domänen-Modul `app/src/workouts/workoutStore.js`, Seiten Training (Start, Verlauf), aktives Workout, Zusammenfassung, Workout-Detail im Verlauf
- Übungen: lokale Lösch-Sperre um den Workout-Verlauf erweitern
- Kit: fehlende Bausteine nach Kit-Regel; Backlog aus Etappe 4 (R-05 Pause als m:ss, P-10 Auto-Scroll) nach Entscheidung
- Tests je Schicht, Doku (`app-guidance.md`, `crud-operations.md`, Roadmap)

### Out of Scope (vorläufig)

- Statistik-Seiten und neue Statistik-Endpunkte (Etappe 6)
- Bestandsdatenmigration (Etappe 7)
- Echter Login mit neuem IDP
- Änderungen am alten `frontend/`

### Assumed Constraints

- Gerät gewinnt; vollständige Kopie per Snapshot; Gerät vergibt UUIDs (Roadmap).
- Neue UI nur aus dem Kit; UI-Entwürfe vor dem Bauen visuell freigeben (Owner-Vorgabe).
- Keine Abwärtskompatibilität; Bestandsdaten werden in Etappe 7 migriert.
- Schema nur über `custom-prisma-handler` (`db:plan` durch den Agenten, `db:apply`/`db:reset` durch den Owner).

### Expected UI Impact

- ja: Training-Seite (laufendes Workout, Start, Verlauf), Start-Auswahl (Plan, Tag A/B), aktives Workout (Sätze, Eingabe, Pausentimer, Pause, Abbruch, Abschluss), Notizen und Feedback, Zusammenfassung, Workout-Detail, Lösch-Sperre in der Übungsdetailseite.

## Bestandsaufnahme der Domäne

### Backend heute

- Routen `srv/routes/workouts.js`, Service `srv/services/workouts.js` (938 Zeilen, `max-lines`-Ausnahme in `.eslintrc.gate.js`).
- `GET /api/workouts` (Status-Filter, `count`, Paging 30), `GET /api/workouts/active`, `GET /api/workouts/start-options?planId` (A/B-Vorschlag: abwechselnd zum letzten abgeschlossenen Workout des Plans, sonst A; nur wenn der Plan Tag-Übungen hat), `GET /api/workouts/:id` (mit `personalRecords`).
- `POST /api/workouts { planId, dayType }`: Server-cuid, höchstens ein aktives Workout (sonst `400`), legt alle Sätze aus den Plan-Übungen des Tags an, vorbelegt aus `PlanExerciseProgressSet`, Pause = `restSeconds ?? recommendedRestSeconds ?? 90`.
- `PATCH /api/workouts/:id { action: pause|resume|complete|abandon, forceComplete }`: Server-Zeitstempel, `totalPausedMs` auf dem Server berechnet; `complete` mit offenen Sätzen → `409`, mit `forceComplete` → offene Sätze `reps = 0`; `complete` schreibt `PlanExerciseProgressSet` neu.
- `PATCH /api/workouts/:id/sets/:setId { weight, reps }`, `POST …/sets/:setId/complete` (Server-Zeitstempel, Antwort mit `restSeconds`, `nextSetId`; zweites Abschließen → `400`).
- `PATCH /api/workouts/:id/exercises/:exerciseId/execution-feedback { feedback }` → Upsert `UserExerciseExecutionFeedback` (je Nutzer und Übung, nicht je Workout).
- `DELETE /api/workouts/:id`.
- Bestleistungen: Vergleich mit dem vorigen abgeschlossenen Workout **desselben Plans** über `planExerciseId`; je Plan-Übung höchstens ein Eintrag (erst Gewicht, sonst Wiederholungen); Workouts ohne Plan → leer.
- Zugriff: fremdes Workout → `403` (Domänen-Konvention: `404`).
- Notizen (in `srv/routes/exercises.js`): `GET /api/exercises/:id/note-history`, `POST /api/exercises/:id/note`, `PATCH /api/exercises/:id/note/:noteId`; jede Notiz ist ein Eintrag in `ExerciseNoteHistory`, `ExerciseNote` hält zusätzlich eine Kopie der neuesten. Prüfen nur Existenz der Übung, nicht Sichtbarkeit.
- Keine Provider-Tests für Workouts; `test/integration/workouts.js` mit 60 Fällen.
- Verbraucher außerhalb: `srv/services/stats.js` (abgeschlossene Workouts, Top-Satz je Workout, über `WorkoutSet.exerciseId`).

### Prisma heute

- `Workout` (cuid, `planId?` `SetNull`, `userId`, `planName`, `dayType A|B?`, `status IN_PROGRESS|PAUSED|COMPLETED|ABANDONED`, `startedAt`, `completedAt?`, `pausedAt?`, `totalPausedMs`).
- `WorkoutSet` (cuid, `workoutId` Cascade, `planExerciseId?` `SetNull`, `exerciseId` Pflicht ohne Index, `setNumber`, `weight?`, `reps?`, `targetWeight?`, `targetMinReps`, `targetMaxReps`, `restSeconds?`, `completedAt?`, `sortOrder`).
- `PlanExerciseProgressSet` (je Nutzer, Plan-Übung und Satznummer die letzten Werte) – Kopie der Sätze des letzten abgeschlossenen Workouts.
- `ExerciseNote` (je Nutzer und Übung die neueste Notiz) und `ExerciseNoteHistory` (alle Notizen) – `ExerciseNote` ist eine reine Kopie des neuesten Verlaufs-Eintrags.
- `UserExerciseExecutionFeedback` (je Nutzer und Übung `POSITIVE|NEGATIVE`).

### Altes Frontend (nur gelesen)

- Start nur aus `pages/workouts/indexPage.vue` („+“ / Leerzustand) über `planPickerDialog.vue`: nur eigene Pläne, danach `start-options`; bei Tag-Übungen „Zuletzt: Tag A am <Datum>“, vorgeschlagener Tag vorausgewählt. Läuft schon ein Workout, scheitert der Start still (`400` ohne Fehlerbehandlung). Fortsetzen nur über die Karte im Verlauf.
- Aktives Workout (`activePage.vue`): Kopf mit Planname, Tag-Badge, laufender Dauer (Client-Rechnung aus `startedAt`, `totalPausedMs`, `pausedAt`), Pause/Fortsetzen, Abbrechen, Beenden. Eine Karte je Übung (gruppiert nach Übungs-ID) mit Feedback-Symbol der letzten Ausführung, „x/y erledigt“, Satz-Zeilen, Notizblock; eine scrollende Liste.
- Satz-Zeile (`workoutSetItem.vue`): „Ziel: min–max Wdh @ Gewicht“, Vorbelegung Gewicht `weight || targetWeight`, Wdh. `reps || targetMaxReps` (0 fällt fälschlich auf das Ziel zurück). Gewichts-Picker 0–300 kg mit fester Nachkomma-Liste, Wdh.-Picker 0–100, Schnellwahl-Chips. Autosave mit 500-ms-Debounce. Abhaken speichert und schließt ab; erledigte Sätze lassen sich bearbeiten.
- Pausentimer (`workoutRestTimer.vue`): startet nur, wenn der nächste Satz zur selben Plan-Übung gehört (keine Pause zwischen Übungen); Dauer aus der Server-Antwort; Vollbild-Ring, minimierbar, „Überspringen“; keine ±-Knöpfe, kein Ton, keine Vibration, keine Benachrichtigung; rechnet mit Endzeit und holt bei Rückkehr in die App auf.
- Abbrechen mit Bestätigung; Beenden mit offenen Sätzen zeigt die fehlenden Sätze und „Trotzdem beenden“ (offene Sätze werden mit 0 Wdh. gespeichert).
- Notizen (`workoutExerciseNote.vue`): neueste Notiz mit Datum und „vor X Tagen“, „Notiz hinzufügen“ legt immer eine neue an, „Historie“ lädt alle Notizen, Einträge lassen sich bearbeiten, nicht löschen.
- Feedback: nach dem letzten Satz einer Übung ein nicht überspringbarer Dialog „Wie war Deine Ausführung bei X?“ („Problematisch“ / „Sauber“). Sichtbar nur als Daumen-Symbol im nächsten Workout.
- Zusammenfassung (`workoutSummary.vue`, zugleich Detail eines vergangenen Workouts): Status, Planname, Tag; Kacheln Dauer, Anzahl Bestleistungen, Volumen (Σ Gewicht × Wdh.), Anzahl Übungen; Bestleistungen („+Δ kg“ / „+Δ Wdh“); je Übung die erledigten Sätze und die Notiz.
- Verlauf (`indexPage.vue`, `workoutCard.vue`): Filter Alle / Abgeschlossen / Abgebrochen, „Mehr laden“ (30), Karte mit Planname, Tag, Status, Datum relativ, Dauer, Sätze erledigt/gesamt. Kein Löschen in der UI.
- Startseite und Plan-Detail starten kein Workout; `IndexPage.vue`/`start-welcome.vue` sind tot.

### Ergebnis (Vorschlag, Entscheidungen im Register)

| Element | Vorschlag | Register |
|---|---|---|
| Ablauf des Workouts (Start, Sätze, Pause, Abbruch, Abschluss) | wird vollständig auf dem Gerät gerechnet, Server speichert Zustand und Geräte-Zeitstempel | #1 |
| Aktions-Endpunkt (`action: pause|resume|…`), `/complete`, `start-options`, `active`, Liste, Detail | fliegt raus, ersetzt durch Snapshot, Create mit Sätzen und Feld-PATCHes | #1 |
| `PlanExerciseProgressSet` | fliegt raus, Vorbelegung auf dem Gerät aus dem letzten abgeschlossenen Workout | #2 |
| `ExerciseNote` (Kopie der neuesten Notiz) | fliegt raus, `ExerciseNoteHistory` wird die einzige Notiz-Tabelle | #3 |
| `UserExerciseExecutionFeedback` (je Übung) | bleibt ein Wert je Nutzer und Übung, wandert in die Übungs-Domäne (Snapshot, `PUT`) | #4, #26 |
| Bestleistungen über `planExerciseId` und vorigen Plan-Lauf | werden über `exerciseId` gegen alle früheren Workouts gerechnet, auf dem Gerät | #5 |
| Pausentimer nur innerhalb einer Übung, ohne Ton | wird erweitert: auch zwischen Übungen, ±15 s, Benachrichtigung bei Ablauf | #6, #11 |
| Start nur aus dem Verlauf, nur eigene Pläne | Start auf „Training“ und im Plan-Detail, System- und eigene Pläne | #9 |
| „Trotzdem beenden“ speichert offene Sätze mit 0 Wdh. | offene Sätze bleiben offen und zählen nicht | #15 |
| Feedback-Dialog nicht überspringbar | wird überspringbar | #16 |
| Verlauf mit Paging, ohne Löschen | ganze Liste offline, Löschen im Detail | #17 |
| Fremdes Workout `403` | `404` (Domänen-Konvention) | #24 |

## Codebase Grounding

### Integration Points

- App: `app/src/offline/migrations.js` (v3 → v4), `outbox.js` (`parentId`, Merge-Regel), `sync.js`, `database.js`, `kvStore.js` (laufender Pausentimer); Referenz-Domäne mit Kind-Datensätzen `app/src/plans/planStore.js` (`listPlans`, `getPlan`, Plan-Übungen mit `exercise`), `planMetrics.js`; `app/src/exercises/exerciseStore.js` (`listExercises`, Notizen); `app/src/outbox/entryLabels.js`, `unsentEntries.js`; Router `app/src/router.js` (`/training` ist `placeholderPage.vue`); `app/src/pages/planDetailPage.vue` (Start-Knopf); `app/src/pages/exerciseDetailPage.vue` (Lösch-Sperre, `planIdsUsingExercise`).
- Kit: `UiAppPage`, `UiListGroup`/`UiListRow`, `UiFieldRow`, `UiCard`, `UiSheet`, `UiConfirmDialog`, `UiActionMenu`, `UiIconButton`, `UiActionButton`, `UiStatusBadge`, `UiEmptyState`, `UiNoticeBanner`, `UiFilterChip`, `UiChoiceChip`, `UiTabPill`, `UiNumberPickerSheet`, `UiWheel`, **`UiRestTimer`** (Ring, ±, Überspringen, Pause), **`UiTimerPill`** (kompakter Timer), `UiToast`, `UiTextInput`. Vermutlich fehlend: Satz-Zeile (Satznummer, Ziel, Gewicht × Wdh., Abhaken), Kennzahl-Kachel, Workout-Kopf mit laufender Dauer.
- API: `srv/routes/workouts.js`, `srv/services/workouts.js`, Notiz-Routen in `srv/routes/exercises.js` / `srv/services/exercises.js` (`visibleWhere`, `EXERCISE_IN_USE`), `srv/server/input-validation.js` (`UUID`), `srv/constants/api-error-codes.js`, `srv/constants/exercise-options.js` (`WORKOUT_STATUSES`).
- Persistenz: `prisma/schema.prisma` (`Workout`, `WorkoutSet`, `PlanExerciseProgressSet`, `ExerciseNote`, `ExerciseNoteHistory`, `UserExerciseExecutionFeedback`), `srv/data/data-generator.js`.
- Verbraucher: `srv/services/stats.js` (liest abgeschlossene Workouts und `WorkoutSet.exerciseId`; bleibt fachlich gleich).
- Tests: `test/integration/workouts.js` (60 Fälle, neu zu schreiben), Notiz-Fälle in `test/integration/exercises.js`, neu `test/provider/workouts.js`.

### Existing Patterns To Follow

- Domänen-Konvention `crud-operations.md` „App Domain Convention“ (Snapshot, Create mit Kindern, Kind-Pfade, idempotente Zustände), `app-guidance.md` §6 „Domains with child records“ (Referenz `planStore.js`).
- Seiten mit `UiAppPage`, Seitenaktionen in der Kopfzeile, Create per Geräte-UUID, Autosave über Commit-Events und `useFieldPatch` (keine Debounces).
- Antwortform an einer Stelle (`toPlanRecord` → `toWorkoutRecord`).

### Relevant Constraints

- Felder als Spalten, Listen als eigene Tabellen (`workoutSets`, `exerciseNotes`).
- Datumsanzeige über `Intl` in der App-Sprache; Zeitstempel als ISO-UTC.
- Keine Server-Texte in der UI; de/en mit „Du“.
- `workouts.js` muss ohne `max-lines`-Ausnahme auskommen.
- Agenten führen kein `db:apply`/`db:reset` gegen Entwicklung aus (Ausnahme nur mit Owner-Freigabe wie in Etappe 4).

### Initial Risk / Gap Signals

- Heute rechnet der Server Zeitstempel, Pausenzeit, Vorbelegung und Bestleistungen; offline muss das Gerät all das rechnen (#1, #2, #5).
- Ein laufendes Workout erzeugt viele Schreibvorgänge (je Satz Gewicht, Wdh., Abschluss); die Outbox muss sie zusammenführen (`workoutSetPatch` je Satz).
- Workout-Create kann offline mit einem Plan entstehen, dessen Create noch hängt; das Workout referenziert den Plan nur lose (`planId` optional, `planName` als Kopie).
- Ein Workout kann auf eine offline angelegte Übung zeigen, deren Create scheitert (bekannte Grenze wie bei Plan-Übungen).
- Pausentimer im Hintergrund: ohne native Benachrichtigung merkt der Nutzer das Ende nicht, wenn die App nicht vorn ist (#6).
- Notizen sind heute nicht offline und nicht im Übungs-Snapshot.

### UI Grounding

| ID | Seite / Zustand | Akteur | Viewport | Bausteine / Vorbild |
|---|---|---|---|---|
| UI-15 | `/training`: laufendes Workout (Fortsetzen), Start, Verlauf; leer | Nutzer | Phone, dunkel | `UiCard`, `UiListGroup`, `UiFilterChip`, `UiEmptyState`; alt `workouts/indexPage.vue` |
| UI-16 | Start-Sheet: Plan wählen, Tag A/B mit Vorschlag | Nutzer | Phone | `UiSheet`, `UiListRow`, `UiChoiceChip`; alt `planPickerDialog.vue` |
| UI-17 | Aktives Workout: Kopf mit Dauer, Übungen mit Sätzen, Abhaken, Gewicht/Wdh.-Picker, Notiz, Pause, Abbrechen, Beenden | Nutzer | Phone | `UiAppPage`, `UiNumberPickerSheet`, `UiTimerPill`; alt `activePage.vue`, `workoutSetItem.vue` |
| UI-18 | Pausentimer (groß und minimiert) | Nutzer | Phone | `UiRestTimer`, `UiTimerPill`; alt `workoutRestTimer.vue` |
| UI-19 | Zusammenfassung / Detail eines vergangenen Workouts | Nutzer | Phone | `UiCard`, `UiListGroup`; alt `workoutSummary.vue` |
| UI-20 | Notizen (neueste, hinzufügen, Verlauf, bearbeiten) und Feedback-Abfrage | Nutzer | Phone | `UiSheet`, `UiTextInput`, `UiChoiceChip`; alt `workoutExerciseNote.vue` |
| UI-21 | Übungsdetail: Löschen gesperrt wegen Workout-Verlauf | Nutzer | Phone | wie UI-14 (`UiNoticeBanner`) |

## UI Design & Mockups

Entscheidung: `requested` (Owner 2026-12-11, Register #7): Mockups mit je zwei Varianten für UI-15 (Training), UI-17 (aktives Workout, inkl. UI-18 Pausentimer und UI-20 Notiz/Feedback) und UI-19 (Zusammenfassung). UI-16 und UI-21 setzen freigegebene Bausteine zusammen und kommen ohne eigenes Mockup aus.

Stilquelle: Kit-Playground-Snapshot und freigegebene Mockups (UI-01 V1, UI-03 V2, UI-10 V1, UI-12 V1). Kein Ist-Zustand (`/training` ist ein Platzhalter). Phone 402 px, dunkel; mehrere Zustände je Bogen nebeneinander. Ablage `.ai/features/etappe-5-workouts/mockups/<id>/`.

### UI-15 Training (`/training`)

![Version 1](etappe-5-workouts/mockups/ui-15-training/version-1.png) ![Version 2](etappe-5-workouts/mockups/ui-15-training/version-2.png)

- [Version 1](etappe-5-workouts/mockups/ui-15-training/version-1.html): große Karte für das laufende Workout oben (Läuft/Pausiert, Plan, Tag, Dauer, „7/15 Sätze“ mit Balken, „Als Nächstes“, „Fortsetzen“); ohne laufendes Workout „Training starten“ mit Schnellstart-Zeilen („Zuletzt: Tag A am 9. Dez.“). Verlauf mit `UiChoiceChip`-Filtern, nach Woche/Monat gruppiert, Status-Symbol und Zeile „Gestern · 1:04 h · 18/18 Sätze“.
- [Version 2](etappe-5-workouts/mockups/ui-15-training/version-2.html): Wochenleiste Mo–So oben, Schnellstart als 2×2-Plan-Kacheln, laufendes Workout als schwebende Glas-Leiste über der Nav-Pille (wie ein Mini-Player); Verlauf mit `UiTabPill`-Filter und Fortschrittsring je Zeile.
- Kit-Kandidaten: V1 `UiWorkoutStatusCard`, `UiListRow iconTone`; V2 `UiWeekStrip`, `UiPlanTile`, `UiWorkoutBar` (Frame-Slot `bottom`), `UiListRow progress`.
- Status: `decided` – Owner 2026-12-11: **Version 1**

### UI-17 Aktives Workout (inkl. Pausentimer, Notizen, Feedback)

![Version 1](etappe-5-workouts/mockups/ui-17-aktives-workout/version-1.png) ![Version 2](etappe-5-workouts/mockups/ui-17-aktives-workout/version-2.png)

- [Version 1](etappe-5-workouts/mockups/ui-17-aktives-workout/version-1.html): eine scrollende Liste, jede Übung eine Karte mit Fortschritt („3/4“), Satz-Zeilen (Nummer, Ziel, kg, Wdh., Haken; vorbelegt kursiv/umrandet, eingetragen gefüllt) und letzter Notiz. Dauer groß mit Pause-Knopf, pausiert gelb mit Banner. Satzpause als Sheet, minimierbar zur `UiTimerPill`. Feedback-Sheet mit zwei Zeilen, Notiz-Verlauf als Sheet.
- [Version 2](etappe-5-workouts/mockups/ui-17-aktives-workout/version-2.html): immer eine Übung im Fokus: Workout-Leiste, Schrittbalken je Übung mit ‹ › und Übersichts-Sheet; aktueller Satz als große Karte mit Kacheln und „Satz abhaken“, erledigte Sätze kompakt darunter; Satzpause unten angedockt, schrumpft zur Pille; Feedback als zwei große Kacheln; „X“ oben links bricht ab.
- Kit-Kandidaten: V1 `UiSetRow`, Dauer-Anzeige mit Pause-Knopf, Feedback-Icons; V2 `UiWorkoutBar`, `UiStepBar`, `UiSetCard`, angedockter `UiRestTimer`, Kachel-Auswahl, Feedback-Icons. Beide: `UiConfirmDialog` mit Inhalt unter der Nachricht (offene Sätze) und gestapelten Aktionen.
- Status: `decided` – Owner 2026-12-11: **Version 1**

### UI-19 Zusammenfassung / Workout-Detail

![Version 1](etappe-5-workouts/mockups/ui-19-zusammenfassung/version-1.png) ![Version 2](etappe-5-workouts/mockups/ui-19-zusammenfassung/version-2.png)

- [Version 1](etappe-5-workouts/mockups/ui-19-zusammenfassung/version-1.html): Bestleistungen zuerst als Hero-Karte mit Pokal und Mint-Pills („+2,5 kg“), dann Kennzahl-Kacheln (Dauer, Sätze, Volumen, Übungen, Bestleistungen), dann je Übung eine Karte mit Sätzen (Rekord-Satz mint, offene Sätze durchgestrichen „nicht erledigt“), Feedback-Symbol und Notiz; „Fertig“ unten.
- [Version 2](etappe-5-workouts/mockups/ui-19-zusammenfassung/version-2.html): kompakter Bericht: Kennzahl-Leiste, je Übung eine `UiListGroup` mit Kopfzeile, nummerierten Satz-Zeilen und Notiz; Bestleistung direkt am Satz („+2,5 kg · bisher 82,5 kg“), keine eigene Rekord-Sektion; „Fertig“ als Pille oben rechts.
- Kit-Kandidaten: V1 Kennzahl-Kachel, Rekord-Karte, Satz-Liste, Icons Daumen hoch/runter, Pokal; V2 Kennzahl-Leiste, `UiStatusBadge` mit Icon und Ton `accent`, gedämpfte Zeile für offene Sätze, gleiche Icons.
- Status: `decided` – Owner 2026-12-11: **Version 1**

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Lösung / Annahme |
|---|---|---|---|---|---|
| 1 | API / Sync | Workout offline: Das Gerät rechnet den ganzen Ablauf und vergibt alle IDs und Zeitstempel. Vertrag nach der Kind-Konvention: `POST /api/workouts { id, planId, planName, dayType, startedAt, sets: [{ id, … }] }` (idempotent), `PATCH /api/workouts/:id { status, pausedAt, totalPausedMs, completedAt }`, `PATCH /api/workouts/:id/sets/:setId { weight, reps, completedAt }`, `DELETE`, `GET /api/workouts/snapshot` (alle Workouts mit Sätzen). Der Server prüft Form und Besitz, rechnet aber nichts mehr. Einverstanden? | blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 2 | Datenmodell | `PlanExerciseProgressSet` entfernen; Vorbelegung auf dem Gerät: Werte desselben Satzes (Satznummer) der gleichen Plan-Übung im letzten abgeschlossenen Workout, sonst der gleichen Übung, sonst Ziel (Gewicht = Zielgewicht, Wdh. = max. Ziel-Wdh.)? | blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 3 | Datenmodell | Notizen: `ExerciseNote` (Kopie der neuesten) entfernen, die Historie wird die einzige Tabelle `ExerciseNote` (Liste je Nutzer und Übung, Geräte-UUID, anlegen, bearbeiten, löschen). Notizen gehören zur Übungs-Domäne: Kind-Datensätze unter `/api/exercises/:id/notes`, im Übungs-Snapshot eingebettet, sichtbar im Workout und auf der Übungsdetailseite? | blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 4 | Datenmodell | Feedback „Sauber“/„Problematisch“: (a) wie heute ein Wert je Nutzer und Übung, (b) je Workout und Übung gespeichert, „letztes Feedback“ wird abgeleitet (ermöglicht später Statistik), (c) streichen. Vorschlag (b) | blocking | answered | Owner 2026-12-11: (a) – ein Wert je Nutzer und Übung wie heute |
| 5 | Fachlich | Bestleistung: pro Übung (`exerciseId`) bestes Gewicht bzw. beste Wdh. bei gleichem Gewicht gegenüber **allen** früheren abgeschlossenen Workouts (heute: nur gegen den vorigen Lauf desselben Plans)? Gerechnet auf dem Gerät | blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 6 | Mobil / Native | Pausentimer-Ende im Hintergrund: lokale Benachrichtigung (`@capacitor/local-notifications`, Berechtigungsabfrage) plus Vibration (`@capacitor/haptics`)? Ohne das merkt man das Ende nur in der App | blocking | answered | Owner 2026-12-11: ja – lokale Benachrichtigung und Vibration |
| 7 | UI | Mockups für UI-15, UI-17 (mit Pausentimer, Notiz, Feedback) und UI-19, je zwei Varianten? | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 8 | Fachlich | Höchstens ein laufendes Workout: Start bei laufendem zeigt „Fortsetzen“ statt eines Fehlers. Der Server erzwingt die Regel nicht mehr (Offline-Creates können spät eintreffen) | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 9 | UI | Start auf „Training“ und zusätzlich „Workout starten“ im Plan-Detail; System- und eigene Pläne sind startbar | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 10 | Scope | Freies Workout ohne Plan, Sätze/Übungen während des Workouts hinzufügen oder entfernen | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 11 | Fachlich | Pausentimer startet nach jedem abgehakten Satz außer dem letzten des Workouts, Dauer = Pause des abgehakten Satzes; ±15 s, Überspringen; läuft über App-Neustart weiter (Endzeit im `kv`) | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 12 | Validierung | Eingabe Gewicht 0–500 kg in 0,5er-Schritten, Wdh. 0–100; Gewicht 0 ist gültig (keine Rückfall-Logik auf das Ziel) | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 13 | Speichern | Gewicht und Wdh. eines Satzes speichern bei „Fertig“ im Picker (`workoutSetPatch`), Abhaken speichert `completedAt`; erledigte Sätze lassen sich weiter bearbeiten, Haken entfernen setzt `completedAt` zurück | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 14 | Datum / Zeit | Zeitstempel vom Gerät (ISO-UTC); Dauer = `completedAt − startedAt − totalPausedMs`; Anzeige m:ss bzw. h:mm:ss; Verlauf „Heute“, „Gestern“, sonst Datum über `Intl` | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 15 | Fachlich | „Trotzdem beenden“ mit offenen Sätzen: offene Sätze bleiben offen (kein 0-Wdh.-Eintrag), zählen nicht für Volumen, Bestleistung und Vorbelegung | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 16 | UI | Feedback-Abfrage als Sheet nach dem letzten Satz einer Übung, überspringbar, später über die Übungskarte änderbar | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 17 | UI | Verlauf: alle Workouts offline ohne Paging, Filter Alle / Abgeschlossen / Abgebrochen, Löschen eines Workouts im Detail (mit Bestätigung) | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 18 | A/B | Tag-Vorschlag lokal: Gegenteil des letzten abgeschlossenen Workouts dieses Plans, sonst A; nur bei Plänen mit Tag-Übungen; Anzeige „Zuletzt: Tag A am <Datum>“ | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 19 | Übungen | Lösch-Sperre lokal erweitert: Übung in einem eigenen Plan **oder** im Workout-Verlauf → Hinweis statt Löschen | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 20 | Kit-Backlog | R-05 Pause im Picker als m:ss: ja (Pausen erscheinen im Workout); P-10 Auto-Scroll beim Ziehen: nicht in Etappe 5 | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 21 | Schema | Index auf `WorkoutSet.exerciseId`; Entwicklungs-DB nach der Schema-Änderung zurücksetzen statt befüllen (wie Etappe 4) | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 22 | Statistik | `stats.js` bleibt fachlich unverändert und liest das neue Modell; offene Sätze zählen dort ebenfalls nicht | non-blocking | answered | Owner 2026-12-11: Vorschlag übernommen |
| 23 | Sync | Pull bei offenen Einträgen: Workout ist „gehalten“, wenn es selbst oder einer seiner Sätze offene Einträge hat (Regel „gehaltener Parent“ aus Etappe 4) | non-blocking | assumed | wie `app-guidance.md` |
| 24 | Berechtigung | Nur eigene Workouts; fremdes Workout → `404`; `planId` muss ein sichtbarer Plan sein oder `null`, sonst `422 INVALID_OPTION`; Übungen der Sätze müssen sichtbar sein | non-blocking | assumed | Domänen-Konvention |
| 26 | API / Sync | Feedback (a) offline: wo liegt der Wert und wie wird er gesendet? | non-blocking | assumed | Feedback gehört zur Übungs-Domäne: Feld `executionFeedback` (`POSITIVE`/`NEGATIVE`/`null`) im Übungs-Snapshot, idempotenter Zustand `PUT /api/exercises/:id/execution-feedback { feedback }` → `200 { exerciseId, feedback }`, Kind `exerciseFeedbackPatch`; der Workout-Endpunkt entfällt. Gilt für System- und eigene Übungen (Nutzer-Wert) |
| 25 | Datenmigration | Bestandsdaten erst in Etappe 7 (Feedback und `PlanExerciseProgressSet` brauchen dann keine Übernahme) | non-blocking | assumed | wie Roadmap |
| 27 | API | `planId` beim Workout-Create zeigt auf einen inzwischen gelöschten Plan bzw. `planExerciseId` auf eine entfernte Plan-Übung | non-blocking | assumed | Gerät gewinnt: existiert der Plan bzw. die Plan-Übung nicht (mehr), speichert der Server `null` statt abzulehnen; existiert der Plan, ist aber nicht sichtbar → `422 fieldErrors.planId = INVALID_OPTION` |
| 28 | Datum / Zeit | Herkunft von `createdAt` bei Notizen | non-blocking | assumed | Das Gerät sendet `createdAt` (ISO) mit dem Create, der Server übernimmt es; so zeigt „vor 3 Tagen“ offline wie online dasselbe |
| 29 | Fachlich | Bestleistung genau | non-blocking | assumed | je Übung des Workouts der beste erledigte Satz (höchstes Gewicht, bei gleichem Gewicht mehr Wdh.) gegen den besten erledigten Satz aller früher abgeschlossenen Workouts; Gewicht höher → Typ `WEIGHT` mit Δ kg, sonst gleiches Gewicht und mehr Wdh. → Typ `REPS` mit Δ Wdh.; Übung ohne frühere Sätze → keine Bestleistung; Sätze ohne Gewicht oder mit 0 Wdh. zählen nicht |
| 30 | Mobil / Native | Berechtigung und Verhalten der Pausen-Benachrichtigung | non-blocking | assumed | Berechtigung wird beim ersten Pausentimer gefragt; abgelehnt → nur Vibration und Anzeige in der App. Benachrichtigung „Pause vorbei – Satz N <Übung>“ nur, wenn die App im Hintergrund ist; überspringen, ±15 s und Workout-Ende verschieben bzw. löschen die geplante Benachrichtigung |
| 31 | Fachlich | Pausieren des Workouts | non-blocking | assumed | Pausieren hält die Dauer an und bricht einen laufenden Pausentimer ab; Sätze bleiben bearbeitbar (Mockup UI-17 V1) |
| 32 | UI / Kit | Farbiges, tippbares Feedback-Symbol neben dem Übungsnamen (UI-17/19) hat keinen Kit-Baustein | non-blocking | assumed | `UiIconButton` bekommt `tone` (`positive`/`warning`/`negative`); Sauber → `tracker.feedbackClean` positiv, Problematisch → `tracker.feedbackIssue` warning (WP3). Zusätzlich im Kit: `UiStatGrid`, `UiSetLegend`; Vorbelegung je Feld (`weightPrefilled`, `repsPrefilled`) |

N/A: keine.

## Konzept-Gate

✅ Konzept validiert (2026-12-11): keine blockierende Frage offen, alle Aspekte abgedeckt, Annahmen #23–#31 festgehalten, UI-15/17/19 entschieden (jeweils Version 1). Scope ist gesperrt.

## Technical Plan

### Feature Sizing

**Complex.** Schema-Änderung (Workouts, Notizen, Fortschritt), neuer Vertrag, Backend + Kit + App + native Plugins, parallelisierbare Pakete. Ausführung nach `multi-agent-usage`.

### Zielbild (zero-tech-debt, Planung)

Workouts laufen wie Übungen und Pläne vollständig über den Offline-Kern. Das Gerät rechnet den ganzen Ablauf (Sätze aus dem Plan, Vorbelegung, A/B-Vorschlag, Zeitstempel, Pausenzeit, Bestleistungen, Volumen); der Server speichert Zustand, prüft Form, Besitz und Sichtbarkeit und rechnet nichts mehr. Notizen und Feedback gehören zur Übungs-Domäne und kommen mit dem Übungs-Snapshot. Es gibt keine doppelt gespeicherten Daten mehr (`PlanExerciseProgressSet`, `ExerciseNote` als Kopie).

Entfernungen (Verbraucher nur das tote `frontend/`):
- Endpunkte `GET /api/workouts`, `GET /api/workouts/active`, `GET /api/workouts/start-options`, `GET /api/workouts/:id`, Aktions-`PATCH /api/workouts/:id { action, forceComplete }`, `POST …/sets/:setId/complete`, `PATCH …/exercises/:exerciseId/execution-feedback`, `GET /api/exercises/:id/note-history`, `POST /api/exercises/:id/note`, `PATCH /api/exercises/:id/note/:noteId`.
- In `workouts.js`: Vorbelegung, `start-options`, Statusaktionen, Bestleistungen, Dauer, `syncProgressSets`, Übersetzungs- und Feedback-Anreicherung, `buildWorkoutWhere`/`buildWorkoutQuery` (nur exportiert, ohne Verbraucher).
- Prisma-Modelle `PlanExerciseProgressSet` und `ExerciseNote` (alt); `ExerciseNoteHistory` wird zu `ExerciseNote`.
- `max-lines`-Ausnahme für `srv/services/workouts.js` in `.eslintrc.gate.js` (danach gibt es keine Ausnahme mehr).
- `WORKOUT_DAY_TYPES` doppelt (`workouts.js` lokal und `exercise-options.js`) → nur noch die Konstante.

Geteilte Regeln an einer Stelle:
- Antwortform: `toWorkoutRecord(workout)`, `toWorkoutSetRecord(set)` in `srv/services/workouts.js`; `toExerciseRecord` erweitert um `notes` und `executionFeedback`, `toExerciseNoteRecord(note)` in `srv/services/exercises.js` (oder ausgelagert in `srv/services/exercise-notes.js`, falls `exercises.js` sonst die Gate-Grenzen sprengt).
- Grenzen (#12): `srv/constants/workout-options.js` (`WORKOUT_SET_LIMITS`: Gewicht 0–500 in 0,5, Wdh. 0–100); in der App `app/src/workouts/workoutOptions.js` gespiegelt.
- Gerätelogik als reine Funktionen in `app/src/workouts/workoutMetrics.js`: Sätze aus Plan und Vorbelegung (#2), Tag-Vorschlag (#18), Dauer (#14), Volumen, offene Sätze, Bestleistungen (#5, #29), „nächster Satz“.
- Pausentimer an einer Stelle: `app/src/workouts/restTimer.js` (Endzeit im `kv`, Benachrichtigung, Vibration).

### Contract

**Workout-Datensatz (`WorkoutRecord`)**
```
{ id, planId|null, planName, dayType: 'A'|'B'|null, status: 'IN_PROGRESS'|'PAUSED'|'COMPLETED'|'ABANDONED',
  startedAt, completedAt|null, pausedAt|null, totalPausedMs, updatedAt,
  sets: WorkoutSetRecord[] }   // nach sortOrder
WorkoutSetRecord = { id, workoutId, planExerciseId|null, exerciseId, setNumber, sortOrder,
  weight|null, reps|null, targetWeight|null, targetMinReps, targetMaxReps, restSeconds,
  completedAt|null, updatedAt }
```
Zeitstempel ISO-UTC. Übungsnamen kommen nicht mit, die App hängt die lokale Übung an (wie bei Plan-Übungen).

**Endpunkte Workouts** (alle `authorize([USER_ROLES.USER])`, Header `X-App-Contract`). Nur eigene Workouts; fremd → `404` (#24).
- `GET /api/workouts/snapshot` → `200 WorkoutRecord[]` (alle Workouts des Nutzers mit Sätzen, kein Paging).
- `POST /api/workouts` Body `{ id: UUID*, planId, planName*, dayType, status, startedAt*, completedAt, pausedAt, totalPausedMs, sets: [{ id: UUID*, planExerciseId, exerciseId*, setNumber*, sortOrder*, weight, reps, targetWeight, targetMinReps*, targetMaxReps*, restSeconds*, completedAt }]* }` → `201 WorkoutRecord`; gleiche `id` vom selben Nutzer → `200` gespeicherter Datensatz (Body ignoriert); fremd → `409 CONFLICT`; doppelte Satz-IDs → `422 fieldErrors.sets = DUPLICATE_VALUE`; Satz-ID existiert schon → `409 CONFLICT`; Übung nicht sichtbar → `422 fieldErrors.sets = INVALID_OPTION`; Plan/Plan-Übung nach #27. Kein Server-Zwang auf „ein laufendes Workout“ (#8).
- `PATCH /api/workouts/:id` Teilfelder `{ status, completedAt, pausedAt, totalPausedMs }` → `200 WorkoutRecord`. Keine Übergangsprüfung (Gerät gewinnt).
- `PATCH /api/workouts/:id/sets/:setId` Teilfelder `{ weight, reps, completedAt }` → `200 WorkoutSetRecord`; Satz nicht im Workout → `404`.
- `DELETE /api/workouts/:id` → `204`.

**Endpunkte Übungs-Domäne (Notizen, Feedback)**
- `GET /api/exercises/snapshot`: jeder Datensatz zusätzlich `executionFeedback: 'POSITIVE'|'NEGATIVE'|null` und `notes: ExerciseNoteRecord[]` (neueste zuerst) des Nutzers. `ExerciseNoteRecord = { id, exerciseId, note, createdAt, updatedAt }`.
- `PUT /api/exercises/:id/execution-feedback { feedback: 'POSITIVE'|'NEGATIVE'* }` → `200 { exerciseId, feedback }` (#26); Übung nicht sichtbar → `404`.
- `POST /api/exercises/:id/notes { id: UUID*, note*, createdAt* }` → `201 ExerciseNoteRecord`; gleiche `id` am selben Nutzer und derselben Übung → `200`; sonst → `409 CONFLICT`; leer nach Trim → `422 note = REQUIRED`; Übung nicht sichtbar → `404` (behebt die Lücke „nur Existenz geprüft“).
- `PATCH /api/exercises/:id/notes/:noteId { note* }` → `200 ExerciseNoteRecord`; `DELETE /api/exercises/:id/notes/:noteId` → `204`; fremde oder nicht vorhandene Notiz → `404`.
- `DELETE /api/exercises/:id`: `409 EXERCISE_IN_USE` bleibt (Plan oder Workout-Verlauf); Notizen und Feedback des Nutzers gehen mit der Übung (Cascade).

**Validierung**: `status` aus `WORKOUT_STATUSES`, `dayType` aus `WORKOUT_DAY_TYPES` oder `null`; Zeitstempel ISO oder `null` (`completedAt`, `pausedAt`); `totalPausedMs` ganze Zahl ≥ 0; `weight` 0–500 in 0,5-Schritten oder `null`, `reps` 0–100 oder `null`, `targetMinReps ≤ targetMaxReps`, `restSeconds` 0–600; `planName` Pflicht, nicht leer. Verstöße `422` mit `OUT_OF_RANGE`, `INVALID_OPTION`, `INVALID_TYPE`, `REQUIRED`. Fehlt ein Datums-Typ in `input-validation.js`, wird er dort ergänzt (`DATETIME`, ISO).

**Schema** (`prisma/schema.prisma`):
- `PlanExerciseProgressSet` entfernen (samt `User`/`PlanExercise`-Relationen).
- `ExerciseNote` (alt, Kopie) entfernen; `ExerciseNoteHistory` heißt jetzt `ExerciseNote` (`id`, `userId`, `exerciseId`, `note`, `createdAt` ohne Default-Zwang, `updatedAt`, `@@index([userId, exerciseId, createdAt])`).
- `UserExerciseExecutionFeedback` bleibt.
- `Workout`: `@@index([userId])`; `startedAt` ohne Default (kommt vom Gerät).
- `WorkoutSet`: `@@index([exerciseId])` (#21), `@@index([workoutId])`.
- Ablauf: Agent `npm run db:init`, `npm run db:plan`, Plan im Bericht; die Entwicklungs-DB setzt der Owner zurück (`npm run db:reset`, #21). Tests nutzen `db:reset:test`.

**App: SQLite-Migration v4**
```
workouts (id TEXT PK, planId TEXT, planName TEXT NOT NULL, dayType TEXT, status TEXT NOT NULL, startedAt TEXT NOT NULL,
  completedAt TEXT, pausedAt TEXT, totalPausedMs INTEGER NOT NULL, updatedAt TEXT NOT NULL)
workoutSets (id TEXT PK, workoutId TEXT NOT NULL, planExerciseId TEXT, exerciseId TEXT NOT NULL, setNumber INTEGER NOT NULL,
  sortOrder INTEGER NOT NULL, weight REAL, reps INTEGER, targetWeight REAL, targetMinReps INTEGER NOT NULL,
  targetMaxReps INTEGER NOT NULL, restSeconds INTEGER NOT NULL, completedAt TEXT, updatedAt TEXT NOT NULL)
exerciseNotes (id TEXT PK, exerciseId TEXT NOT NULL, note TEXT NOT NULL, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL)
ALTER TABLE exercises ADD COLUMN executionFeedback TEXT
```

**App: Domänen-Modul `app/src/workouts/workoutStore.js`** (Referenz `planStore.js`, `app-guidance.md` §6 „Domains with child records“)
- Lesen: `listWorkouts()` (ohne Sätze, mit `setsDone`/`setsTotal`), `getWorkout(id)` (Sätze nach `sortOrder`, je Satz die lokale Übung angehängt), `getActiveWorkout()` (`IN_PROGRESS`/`PAUSED`, höchstens eins), `failedWorkoutIds()`, `completedSetsOfExercises(exerciseIds)` bzw. die für Vorbelegung und Bestleistung nötigen Verlaufsdaten, `workoutIdsUsingExercise(exerciseId)` (Lösch-Sperre #19), `lastCompletedWorkoutOfPlan(planId)` (#18).
- Schreiben (lokal zuerst, Datensatz mutieren, dann `enqueue`):
  - `startWorkout(plan, dayType)` → baut Sätze mit `workoutMetrics` (#2, Pause = `restSeconds ?? recommendedRestSeconds ?? 90`), `workoutCreate` (voller Body); gibt das Workout zurück.
  - `pauseWorkout`, `resumeWorkout`, `finishWorkout(workout, status)` → Felder rechnen (Geräteuhr), `workoutPatch`.
  - `patchWorkoutSet(set, fields)` → `workoutSetPatch { workoutId, …fields }` (Entity = Satz, `parentId` = Workout).
  - `deleteWorkout(workout)` → Zeilen löschen, offene Satz-Einträge verwerfen, `workoutDelete { name }`.
- Sender je Kind; Antworten nur übernehmen nach der Regel „einziger offener Eintrag des ganzen Workouts“; Delete: `404` = erledigt.
- Pull `registerPull('workouts')` nach Regel „gehaltener Parent“ (#23), nach Übungen und Plänen; entfernt lokale Sätze, deren Übung nicht gespeichert ist, nicht (Verlauf bleibt; fehlt die Übung, zeigt die App „Unbekannte Übung“).
- Labels für `workoutCreate`, `workoutPatch`, `workoutDelete`, `workoutSetPatch` (Titel = Planname bzw. „Übung · Satz N“).

**App: Übungs-Domäne erweitert (`app/src/exercises/exerciseStore.js`)**
- Notizen als Kind-Datensätze der Übung: `exerciseNoteCreate`, `exerciseNotePatch`, `exerciseNoteDelete` (`parentId` = Übung); `listExerciseNotes(exerciseId)`, `addExerciseNote(exercise, note)`, `patchExerciseNote(note, text)`, `deleteExerciseNote(note)`.
- Feedback: `setExecutionFeedback(exercise, feedback)` → `exerciseFeedbackPatch` → `PUT …/execution-feedback`.
- Pull: Übungen werden zur Domäne mit Kind-Datensätzen (gehaltene Übung bei offenen Notiz-/Feedback-Einträgen), `executionFeedback` als Spalte, Notizen in `exerciseNotes`.

**App: Pausentimer `app/src/workouts/restTimer.js`** (#6, #11, #30)
- Zustand `{ workoutId, setId, endsAt, totalSeconds, pausedRemaining }` im `kv`; reaktiver `remainingSeconds` (Ticker), `startRest(set)`, `adjustRest(delta)`, `pauseRest`/`resumeRest`, `skipRest()`, `clearRest()`.
- `@capacitor/local-notifications`: Berechtigung beim ersten Start, Benachrichtigung zur Endzeit planen, bei jeder Änderung neu planen bzw. löschen; `@capacitor/haptics` vibriert beim Ablauf in der App.
- Fakes für beide Plugins in `app/tests/mocks/capacitor/`.

**Kit (neu oder erweitert)** – Vorlagen: UI-15 V1, UI-17 V1, UI-19 V1
- `UiSetRow` (tracker): Satznummer, Ziel-Text, Gewicht- und Wdh.-Wert als Knöpfe mit Zustand „vorbelegt“ (kursiv, umrandet) vs. „eingetragen“, Haken (`complete` an/aus), Modus nur lesen (Zusammenfassung), Zustand „offen / nicht erledigt“ (durchgestrichen, gedämpft), Hervorhebung „Bestleistung“; Events `edit-weight`, `edit-reps`, `toggle`; alle Texte über Props.
- `UiWorkoutStatusCard` (tracker): Status „Läuft“/„Pausiert“ (Streifen, gedämpft), Titel, Badges-Slot, Dauer-Text, Fortschritt `done/total` mit Balken, Zeile „Als Nächstes“, Hauptaktion; Event `action`.
- `UiDurationDisplay` (tracker): große Dauer, Untertitel („3 von 13 Sätzen“), Pause/Fortsetzen-Knopf, Ton „pausiert“; Event `toggle`.
- `UiStatTile` (data): Wert, Einheit, Beschriftung, Icon, Breite `wide`.
- `UiCard`: Prop `highlight` (Mint-Glanz für die Bestleistungs-Karte).
- `UiStatusBadge`: Ton `accent` (Mint-Pill „+2,5 kg“), Prop `icon`.
- `UiListRow`: Prop `iconTone` (`positive`/`negative`/`warning`).
- `UiConfirmDialog`: Default-Slot unter der Nachricht (Liste offener Sätze) und Prop `stacked` (Aktionen untereinander).
- `UiNumberPickerSheet`: Prop `format: 'number'|'duration'` (m:ss, R-05).
- Icons: `tracker.feedbackClean`, `tracker.feedbackIssue`, `tracker.record` (Pokal), `tracker.finish` (Flagge), `tracker.workout`; vorhandene `action.play|pause|skip` nutzen.
- Specs, Playground-Abschnitte, `component-map.md`, `icons.md`.

### UI-Anforderungen

- **UI-15 Training – Version 1**: `/training` (`trainingPage.vue`) statt Platzhalter. Oben `UiWorkoutStatusCard` für das laufende Workout (Läuft/Pausiert mit „pausiert seit …“, Plan, Tag-Badge, Dauer tickend, „7/15 Sätze“, „Als Nächstes: Satz 4 · Bankdrücken“, „Fortsetzen“ → Workout-Seite). Ohne laufendes Workout „Training starten“ (öffnet UI-16) und Schnellstart-Zeilen der zuletzt genutzten Pläne (bis 3) mit „Zuletzt: Tag A am 9. Dez.“ und Start-Knopf. Verlauf: `UiChoiceChip` Alle/Abgeschlossen/Abgebrochen, gruppiert „Diese Woche“, „Letzte Woche“, dann Monate; Zeile mit Status-Icon (`iconTone`), Planname, Tag-Badge, „Gestern · 1:04 h · 18/18 Sätze“, Badge „Abgebrochen“, ggf. „Nicht übertragen“; `unsentNotice.vue` oben; `UiEmptyState` ohne Workouts.
- **UI-16 Start-Sheet** (ohne Mockup): `UiSheet` „Training starten“: Pläne (Favoriten zuerst, dann eigene, dann System) als `UiListRow`; bei Plänen mit Tag-Übungen danach Auswahl Tag A/B (`UiChoiceChip`), vorgeschlagener Tag vorausgewählt mit „Vorschlag“ und „Zuletzt: Tag A am <Datum>“; „Starten“ → Workout-Seite. Läuft schon ein Workout: statt Start „Fortsetzen“ mit Hinweis (#8). Auch aus dem Plan-Detail: Aktion „Workout starten“ (öffnet das Sheet mit vorgewähltem Plan).
- **UI-17 Aktives Workout – Version 1**: `/training/workouts/:id` (`workoutPage.vue`, Status aktiv), Nav-Pille ausgeblendet (`meta.hideNav`). Kopf: Zurück (Workout läuft weiter), „Beenden“. Titel Planname, Badges Tag und Läuft/Pausiert, `UiDurationDisplay`. Legende „vorbelegt / eingetragen“. Je Übung eine `UiCard` mit Name, Feedback-Symbol (tippen ändert), „Sätze · Pause m:ss“, Fortschritts-Badge, `UiSetRow`s, Notiz-Zeile (neueste Notiz, „vor 3 Tagen“, tippen öffnet Notiz-Sheet) bzw. „Notiz hinzufügen“. Gewicht/Wdh. tippen → `UiNumberPickerSheet` (0–500/0,5 bzw. 0–100, Commit „Fertig“, #13); Haken → `completedAt` + Pausentimer-Sheet (`UiRestTimer`, −15 s/+15 s, Überspringen, „Als Nächstes“), minimierbar zur `UiTimerPill`. Nach dem letzten Satz einer Übung Feedback-Sheet (Sauber/Problematisch/Überspringen, #16). Pausiert: `UiNoticeBanner` „Workout pausiert“ mit „Abbrechen“/„Fortsetzen“. Ende der Liste „Workout abbrechen“ (`UiConfirmDialog` negativ). „Beenden“ mit offenen Sätzen → `UiConfirmDialog stacked` mit Liste (#15). Notiz-Sheet: „Notiz hinzufügen“ (Text, Commit beim Verlassen), Verlauf neueste zuerst mit Datum, `UiActionMenu` Bearbeiten/Löschen.
- **UI-19 Zusammenfassung – Version 1**: dieselbe Route bei Status `COMPLETED`/`ABANDONED` (`workoutSummary.vue`). Status-Kopf (Abgeschlossen/Abgebrochen), Plan, Tag, Datum und Uhrzeit. Bestleistungs-Karte (`UiCard highlight`, Pokal, „2 neue Bestleistungen“, je Zeile Übung, Wert, Mint-Pill Δ) nur bei Bestleistungen. Kacheln (`UiStatTile`): Dauer („ohne Pausen“, breit), Sätze `13/15`, Volumen „5.345 kg“, Übungen, Bestleistungen. Je Übung eine Karte mit `UiSetRow` nur lesen (Bestleistungs-Satz hervorgehoben, offene Sätze „nicht erledigt“), Feedback-Symbol, Notiz. Direkt nach dem Beenden „Fertig“ unten (→ `/training`), aus dem Verlauf nur Zurück und `UiActionMenu` „Löschen“ (`UiConfirmDialog`, Text „Das Workout wird endgültig gelöscht.“; der Mockup-Satz „Bestleistungen werden neu berechnet“ entfällt, weil sie ohnehin aus dem Verlauf gerechnet werden).
- **UI-21 Lösch-Sperre und Notizen auf der Übungsdetailseite** (ohne Mockup): „Löschen“ zeigt den Hinweis aus Etappe 4 auch bei `workoutIdsUsingExercise(id).length > 0`; neuer Abschnitt „Notizen“ (neueste Notiz + „Alle Notizen“ → dasselbe Notiz-Sheet wie im Workout).

### Arbeitspakete

Alle Pakete lesen vorab `AGENTS.md`, `PROJECT-SPECIFIC.md` und diesen Plan.

#### WP1 – Backend Workouts und Schema
- Subagent A, Welle 1, parallel zu WP3.
- Write-Scope: `prisma/schema.prisma`, `srv/routes/workouts.js`, `srv/services/workouts.js`, `srv/constants/workout-options.js` (neu), `srv/constants/exercise-options.js` (nur `WORKOUT_*`), `srv/server/input-validation.js` (nur Datums-Typ, falls nötig), `srv/data/data-generator.js`, `test/integration/workouts.js`, `test/unit/input-validation.js` (nur Datums-Typ), `test/provider/workouts.js` + Matcher (neu), `.eslintrc.gate.js` (Ausnahme entfernen).
- Inhalt: Contract „Workout-Datensatz“, „Endpunkte Workouts“, „Validierung“, „Schema“ (das ganze Schema, auch Notizen/Fortschritt, damit es einen Schema-Schritt gibt); Entfernungen in `workouts.js`; Integrationstests (Snapshot nur eigene, Create 201/200/409/422 inkl. doppelter Satz-ID, unsichtbarer Übung/Plan, gelöschtem Plan → `null` (#27), Patch Workout/Satz inkl. `null`, Grenzen, 404 fremd/Satz nicht im Workout, Delete 204, Statistik zählt offene Sätze nicht); Provider-Tests (Snapshot, Create, Patch Workout, Patch Satz, Delete); `npm run db:init` + `npm run db:plan`, Plan im Bericht.
- Detail Instructions: `crud-operations.md`, `srv-tests-guidance.md`, `db-model-guidance.md`.
- Abnahme: Workout-Tests grün (fokussiert), `npm run lint` grün, keine `max-lines`-Ausnahme mehr.

#### WP2 – Backend Notizen und Feedback
- Subagent B, Welle 2 (nach WP1 Schema und `db:init`).
- Write-Scope: `srv/routes/exercises.js`, `srv/services/exercises.js`, `srv/services/exercise-notes.js` (neu, falls nötig), `test/integration/exercises.js`, `test/provider/exercises.js` + Matcher.
- Inhalt: Contract „Endpunkte Übungs-Domäne“; alte Notiz-Endpunkte entfernen; Tests (Snapshot mit `notes`/`executionFeedback` nur des Nutzers, Feedback-PUT idempotent/404, Notiz Create 201/200/409/422, Patch/Delete 404 fremd, Übung löschen nimmt Notizen mit).
- Detail Instructions: `crud-operations.md`, `srv-tests-guidance.md`.
- Abnahme: `npm run test:ci`, `npm run test:provider`, `npm run lint` grün.

#### WP3 – Kit
- Subagent C, Welle 1, parallel zu WP1.
- Write-Scope: `ui-kit/**`.
- Inhalt: Contract „Kit“; Vorlagen: Mockups UI-15 V1, UI-17 V1, UI-19 V1 (`.ai/features/etappe-5-workouts/mockups/`).
- Detail Instructions: `ui-kit/ai-instructions/{index,component-map,saving,icons,design-tokens}.md`, `frontend-tests-guidance.md`.
- Abnahme: `npm run test:ui-kit` (Schwellen), `npm run lint`.

#### WP4 – App: Domäne Workouts
- Subagent D, Welle 2 (nach WP1). Parallel zu WP2 und WP5.
- Write-Scope: `app/src/offline/migrations.js` (v4, als erster Schritt, WP5 wartet darauf), `app/src/workouts/workoutStore.js`, `workoutMetrics.js`, `workoutOptions.js`, `app/src/main.js`, `app/tests/offline/**` (Migration), `app/tests/workouts/**` (ohne Pausentimer), `app/tests/fixtures/**` und `app/tests/setup/handlers/**` (nur Workouts), `app/src/i18n/**` (nur `unsent.actions` der Workout-Kinds).
- Inhalt: Contract „Migration v4“, „Domänen-Modul“; Specs (Pull mit gehaltenem Workout, Start mit Vorbelegung #2 inkl. Gewicht 0, Tag-Vorschlag, Pause/Fortsetzen/Beenden/Abbrechen mit Geräte-Zeitstempeln, Satz-Patch-Merge, Delete samt Satz-Einträgen, Sender-Antworten, Bestleistungen #29, Volumen, offene Sätze, `workoutIdsUsingExercise`).
- Detail Instructions: `app-guidance.md`, `crud-operations.md`, `frontend-tests-guidance.md`.
- Abnahme: `npm run test:frontend` grün, Abdeckung `src/offline/**` ≥ 90 %.

#### WP5 – App: Notizen, Feedback, Pausentimer
- Subagent E, Welle 2 (nach WP2 für Fixtures und nach der Migration v4 aus WP4). Parallel zu WP4.
- Write-Scope: `app/src/exercises/exerciseStore.js`, `app/src/workouts/restTimer.js`, `app/package.json` (+ Lockfile) mit `@capacitor/local-notifications` und `@capacitor/haptics`, native Projekte `app/ios/**`, `app/android/**` (nur was `cap sync` und die Berechtigung brauchen), `app/tests/mocks/capacitor/**` (neue Fakes), `app/tests/exercises/**`, `app/tests/workouts/restTimer*`, `app/tests/fixtures/**` und `app/tests/setup/handlers/**` (nur Übungen), `app/src/i18n/**` (nur `unsent.actions` der Übungs-Kinds und Benachrichtigungstext).
- Inhalt: Contract „Übungs-Domäne erweitert“, „Pausentimer“; Lizenzprüfung der Plugins (`license-checker`); Specs (Notiz anlegen/bearbeiten/löschen offline, gehaltene Übung im Pull, Feedback-Merge, Timer über Neustart, ±15 s, Überspringen, Benachrichtigung geplant/gelöscht, Berechtigung abgelehnt).
- Detail Instructions: `app-guidance.md` (§6, §9), `crud-operations.md`, `frontend-tests-guidance.md`.
- Abnahme: `npm run test:frontend` grün, `npm run build:mobile` grün.

#### WP6 – App: Training-Seite und Start
- Subagent F, Welle 3 (nach WP3, WP4).
- Write-Scope: `app/src/pages/trainingPage.vue` (neu), `app/src/components/workouts/startWorkoutSheet.vue` und weitere Training-Komponenten, `app/src/pages/planDetailPage.vue` (nur Aktion „Workout starten“), `app/src/router.js` (Route `/training`, Platzhalter `training` entfällt), `app/src/i18n/**` (Abschnitt `training`), `app/tests/pages/training*`, `app/tests/components/workouts/start*`, `app/tests/pages/planDetail*` (nur Start).
- Inhalt: UI-15, UI-16.
- Detail Instructions: `vue-guidance.md`, `app-guidance.md`, `frontend-tests-guidance.md`, `ui-kit/ai-instructions/{index,component-map,saving,icons,design-tokens}.md`.
- Abnahme: Specs (laufend/pausiert, kein Workout, leer, Filter, Start mit und ohne Tag, Start bei laufendem Workout), Lint grün.

#### WP7 – App: Aktives Workout
- Subagent G, Welle 3 (nach WP3, WP4, WP5), parallel zu WP6 und WP8.
- Write-Scope: `app/src/pages/workoutPage.vue` (neu), `app/src/components/workouts/` (aktive Teile, Pausen-Sheet, Feedback-Sheet), `app/src/components/exercises/exerciseNotesSheet.vue` (neu), `app/src/router.js` (nur Route `/training/workouts/:id`, nach WP6 einfügen bzw. konfliktfrei ergänzen), `app/src/i18n/**` (Abschnitt `workout`, `notes`), `app/tests/pages/workout*`, `app/tests/components/workouts/**` (aktive Teile), `app/tests/components/exercises/exerciseNotes*`.
- Inhalt: UI-17 inkl. Pausentimer, Notizen, Feedback; Übergabe an die Zusammenfassung (WP8) über den Status.
- Detail Instructions: wie WP6 plus `ui-kit/ai-instructions/saving.md`.
- Abnahme: Specs (Wert ändern speichert bei „Fertig“, Haken an/aus, Timer startet und wird minimiert, Feedback überspringen/ändern, Pause/Fortsetzen, Abbrechen, Beenden mit offenen Sätzen, Notiz anlegen/bearbeiten/löschen), Lint grün.

#### WP8 – App: Zusammenfassung und Detail
- Subagent H, Welle 3 (nach WP3, WP4), parallel zu WP6 und WP7.
- Write-Scope: `app/src/components/workouts/workoutSummary.vue` (+ Teilkomponenten), `app/src/i18n/**` (Abschnitt `summary`), `app/tests/components/workouts/workoutSummary*`.
- Inhalt: UI-19; `workoutPage.vue` (WP7) bindet die Komponente bei abgeschlossenem Status ein.
- Detail Instructions: wie WP6.
- Abnahme: Specs (abgeschlossen mit/ohne Bestleistung, abgebrochen, offene Sätze, aus Verlauf mit Löschen, „Fertig“), Lint grün.

#### WP9 – App: Übungsdetail (Notizen, Lösch-Sperre)
- Subagent I, Welle 4 (nach WP7 wegen `exerciseNotesSheet.vue`).
- Write-Scope: `app/src/pages/exerciseDetailPage.vue`, `app/src/i18n/**` (nur betroffene Schlüssel), `app/tests/pages/exerciseDetail*`.
- Inhalt: UI-21.
- Detail Instructions: `vue-guidance.md`, `app-guidance.md`, `frontend-tests-guidance.md`.

#### WP10 – Doku und Roadmap
- Subagent J, nach WP1–WP9.
- Write-Scope: `.ai/detail-instructions/app-guidance.md` (Migration v4, Workout-Domäne, Gerätelogik, Übungen als Domäne mit Kind-Datensätzen, Pausentimer und Plugins in §9), `.ai/detail-instructions/crud-operations.md` (Zustand mit Geräte-Zeitstempeln, keine Aktions-Endpunkte), `docs/migration-roadmap.md`, dieser Plan (Umsetzungsstand).

#### Ablauf
1. Welle 1 parallel: WP1, WP3.
2. Owner: Entwicklungs-DB zurücksetzen (`npm run db:reset`, #21) nach Durchsicht des `db:plan` aus WP1. Tests laufen unabhängig davon über `db:reset:test`.
3. Welle 2: WP2, WP4 parallel; WP5 startet, sobald WP2 fertig ist und WP4 die Migration v4 geschrieben hat.
4. Welle 3 parallel: WP6, WP7, WP8 (WP7 nach WP5).
5. Welle 4: WP9.
6. WP10.
7. Verification Agent: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run build:mobile`; iOS-Simulator gegen den lokalen Server (`PORT=9101 npm run mobile:ios`): Start mit Tag-Vorschlag, Vorbelegung, Werte eintragen, Haken, Pausentimer (minimieren, ±15 s, überspringen, App im Hintergrund → Benachrichtigung), Pause/Fortsetzen, Feedback, Notiz, Beenden mit offenen Sätzen, Zusammenfassung mit Bestleistung, Verlauf mit Filter, Detail löschen, Abbrechen, Start aus dem Plan-Detail, Lösch-Sperre, offline durchtrainieren und wieder online.
8. Review Agent (Plan-Treue), PR Review (`pr-review-orchestrated`), Findings Validation, Fix Planning, Fixes, Final Verification – wie Etappe 4; Findings in diesen Plan.
9. Roadmap: Status Etappe 5, neue Entscheidungen (#1–#6), Hinweise für Etappe 6.

### Applicable Guidance

`PROJECT-SPECIFIC.md`, `.ai/detail-instructions/{app-guidance,vue-guidance,crud-operations,frontend-tests-guidance,srv-tests-guidance,db-model-guidance}.md`, `ui-kit/ai-instructions/{index,component-map,saving,validation,icons,design-tokens}.md`.

## Definition of Done

- In-Scope → Pakete: Bestandsaufnahme → dieser Plan; Snapshot, Create mit Sätzen, Feld-PATCHes, Delete, Entfernungen, Schema, Index, `max-lines`-Ausnahme → WP1; Notizen und Feedback im Backend → WP2; Kit-Bausteine inkl. R-05 → WP3; Migration v4, Workout-Store, Gerätelogik → WP4; Notizen/Feedback in der App, Pausentimer, Plugins → WP5; Training-Seite, Start-Sheet, Start im Plan-Detail → WP6; aktives Workout → WP7; Zusammenfassung/Detail → WP8; Lösch-Sperre und Notizen im Übungsdetail → WP9; Doku/Roadmap → WP10.
- UI: UI-15 V1, UI-17 V1, UI-19 V1 umgesetzt; UI-16 und UI-21 nach den Anforderungen oben; beide Varianten bleiben im Plan referenziert.
- Annahmen #23–#31 sind dem Owner vor der Freigabe gezeigt.
- Tests: Backend-Integration (Workouts, Übungen mit Notizen/Feedback, Statistik mit offenen Sätzen), Provider (Workouts neu, Übungen angepasst), Kit-Specs (alle neuen/erweiterten Bausteine), App-Specs (Migration v4, Stores, Sender, Pull, Gerätelogik, Pausentimer, Seiten, Lösch-Sperre).
- Befehle: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run build:mobile`, Simulator-Durchlauf.
- Unverändert: Statistik-Endpunkte und ihre Ergebnisse (bis auf: offene Sätze zählen nicht, wie schon heute über `completedAt`), Plan-Endpunkte, Übungs-Endpunkte außer Snapshot-Erweiterung, Notizen und Feedback, `frontend/`-Quellen.

## Umsetzungsstand

Stand 2026-12-11: WP1–WP10 umgesetzt; Verifikation (Ablauf 7) und Reviews (Ablauf 8) stehen aus.

- **WP1 Backend Workouts und Schema**: Snapshot, idempotentes Create mit Sätzen, Feld-PATCHes für Workout und Satz, Delete nach Contract; alte Endpunkte und Server-Rechnungen entfernt, `workouts.js` (243 Zeilen) ohne `max-lines`-Ausnahme, Schema mit Indizes. Abweichungen: kein neuer Typ `DATETIME`, Zeitstempel nutzen den vorhandenen Typ `TIMESTAMP`; `WORKOUT_STATUSES`/`WORKOUT_DAY_TYPES` bleiben in `exercise-options.js`, `workout-options.js` hält nur die Grenzen (`WORKOUT_SET_LIMITS`, `WORKOUT_LIMITS`); `planExerciseId` bleibt nur, wenn die Plan-Übung zum gespeicherten Plan gehört, sonst `null` (#27); `restSeconds` ist Pflicht (0–600, auch im Schema nicht mehr optional); höchstens 100 Sätze je Create (allgemeine Array-Grenze der Validierung).
- **WP2 Backend Notizen und Feedback**: Notizen unter `/api/exercises/:id/notes`, Feedback-`PUT`, beides im Übungs-Snapshot; alte Notiz-Endpunkte entfernt. Abweichungen: kein eigenes `srv/services/exercise-notes.js` (alles in `exercises.js`); die Notiz wird ungetrimmt gespeichert (nur „leer nach Trim“ → `422 REQUIRED`); neue Konstante `EXECUTION_FEEDBACKS` in `exercise-options.js`.
- **WP3 Kit**: Bausteine und Erweiterungen nach Contract inkl. R-05 (`UiNumberPickerSheet format="duration"`), Specs, Playground (`trackerWorkout`, `trackerSummary`), `component-map.md`, `icons.md`. Zusätzlich: `UiStatGrid`, `UiSetLegend`, Vorbelegung je Feld (`weightPrefilled`, `repsPrefilled`) und `UiIconButton tone` (#32).
- **WP4 App Domäne Workouts**: Migration v4, `workoutStore.js`, `workoutMetrics.js`, `workoutOptions.js`, Import in `main.js`, Labels. Abweichungen: der Satz-Patch trägt nur die geänderten Felder (das Workout steht in `parentId`, nicht im Payload); Vorbelegung und Bestleistungen lesen nur Sätze aus `COMPLETED`-Workouts (`completedSetsOfExercises`).
- **WP5 App Notizen, Feedback, Pausentimer**: Notizen als Kind-Datensätze der Übung, `exerciseFeedbackPatch`, `restTimer.js` mit `kv`, `restoreRest` beim Start, `clearRest` bei Logout, Pause und Ende; Plugins `@capacitor/local-notifications` 8.3.1 und `@capacitor/haptics` 8.0.2 (MIT), Fakes in `app/tests/mocks/capacitor/`. Abweichungen: Android plant die Benachrichtigung ungefähr (`isExactNotification: false`) → ND-1; `skipRest` ist `clearRest`.
- **WP6 Training-Seite und Start**: `trainingPage.vue` (laufendes Workout, Schnellstart, Verlauf mit Filter und Gruppen), `startWorkoutSheet.vue`, „Workout starten“ im Plan-Detail. Abweichungen: Schnellstart öffnet das Start-Sheet mit vorgewähltem Plan statt direkt zu starten; der vorgeschlagene Tag steht im Chip-Label („Tag A · Vorschlag“).
- **WP7 Aktives Workout**: `workoutPage.vue`, `workoutActive.vue`, Übungskarten, Pausen- und Feedback-Sheet, `exerciseNotesSheet.vue`. Abweichungen: Regel vorbelegt/eingetragen: ein Wert gilt als eingetragen, sobald sein Satz erledigt ist oder er in diesem Besuch der Seite mit „Fertig“ bestätigt wurde; `formatDuration` und `exerciseGroups` liegen in `workoutMetrics.js`; die Texte `workout` und `notes` liegen in den Split-Dateien `workoutDe.js`/`workoutEn.js` (Regel in `app-guidance.md` §7). Kit-Lücken: Tag- und Status-Badges stehen im Seiteninhalt statt in der Kopfzeile; `UiTimerPill` ist in der App fest unten positioniert, ohne schwebenden Slot im Kit.
- **WP8 Zusammenfassung und Detail**: `workoutSummary.vue` mit `workoutSummaryExercise.vue`. Abweichungen: Bestleistungen nur bei `COMPLETED`; „Löschen“ aus dem Seitenmenü über `v-model:confirmDelete`, die Komponente bestätigt und löscht.
- **WP9 Übungsdetail**: Abschnitt „Notizen“ (neueste Notiz, „Alle Notizen“ öffnet dasselbe Notiz-Sheet) und Lösch-Sperre auch bei Workout-Verlauf (`workoutIdsUsingExercise`).
- **WP10 Doku und Roadmap**: `app-guidance.md` (Migration v4, Workouts mit Gerätelogik, Übungen mit Notizen und Feedback, i18n-Split-Dateien, Pausentimer und Plugins in §9), `crud-operations.md` (Zustand mit Geräte-Zeitstempeln, Create mit Sätzen, nicht mehr vorhandene Referenzen → `null`, Notizen), Roadmap (Status, Entscheidungen, Ergebnis, Hinweise für Etappe 6).

## Findings (Review Etappe 5)

Basis: unkommittierter Stand auf `etappe-0` (2026-12-11), nur Etappe 5, rein lesend. Verifikation vorher grün (`lint`, `test:ci` 147+183, `test:provider` 33, `test:ui-kit` 506, `test:frontend:coverage` 535 / 98,6 %, `build:mobile`). Validierung durch den Lead-Agenten am Code (Stichproben je Finding).

### Plan-Treue-Review (R)

| ID | Schwere | Ort | Befund | Empfehlung | Validierung |
|---|---|---|---|---|---|
| R-01 | major | `workoutActive.vue:101-110` | `UiTimerPill` mit `fixed-bottom`-Klassen in der App (Kit-Regel: keine eigenen festen Leisten); Badges Tag/Läuft stehen im Inhalt statt unter dem Titel | Kit: schwebender Bereich mit Safe-Area in `UiAppPage`, Badges-Slot im Seitenkopf; App nutzt beide | bestätigt → Fix 1 + 2 · erledigt (2026-12-11) |
| R-02 | major | `planExerciseTargets.vue:78-86` | Pausen-Picker im Plan zeigt Sekunden, `format="duration"` (R-05/#20) ungenutzt | `format="duration"`, Sekunden-Einheit weg, Spec | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-03 | major | `exerciseDetailPage.vue:42-46` | Lösch-Hinweis nennt nur Trainingsplan, auch wenn nur der Verlauf sperrt | Text „…in einem Plan oder in Deinem Trainingsverlauf verwendet.“ (auch `unsent.reasons.EXERCISE_IN_USE`, gilt für den Server-409 ebenso) | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-04 | minor | `workoutExerciseCard.vue:8-15` | Feedback-Symbol nur bei vorhandenem Feedback; nach „Überspringen“ kein Weg zurück (#16) | neutrales Symbol, sobald alle Sätze der Übung erledigt sind | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-05 | minor | `outbox.js:134`, `sync.js` | `entityIdsWithOutbox` ohne Verbraucher | entfernen samt Pull-Argument, Specs | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-06 | minor | `placeholderPage.vue:16-18` | Icon-Map mit einem Eintrag | Icon direkt setzen | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-07 | minor | `workoutSummaryExercise.vue:29-31` | doppelte Wert-Texte | `workoutFormat.js` nutzen | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-08 | minor | `workoutSummary.vue:204-214` | lädt Notizen je Übung, obwohl `exercise.notes` vorliegt | `exercise.notes[0]`; `listExerciseNotes` entfernen, falls ungenutzt | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-09 | minor | i18n | „Unbekannte Übung“ in vier Schlüsseln | ein Schlüssel | bestätigt → Fix 2 · erledigt (2026-12-11) |
| R-10 | minor | `workoutExerciseCard.vue:113`, `workoutActive.vue:161` | „eingetragen“ gilt nur je Seitenbesuch; nach Neustart wieder „vorbelegt“ | Owner-Entscheidung | Owner 2026-12-12: so lassen (ND-2) |

### PR-Review (P)

| ID | Schwere | Ort | Befund | Empfehlung | Validierung |
|---|---|---|---|---|---|
| P-01 | minor | `restTimer.js:67-103` | Pause 0 s: Ticker beendet sofort, `clearRest` nicht abgewartet, danach wird trotzdem eine Benachrichtigung geplant → auf Android sofort „Pause vorbei“; gleiches Muster bei `adjustRest` auf 0 | bei 0 s keine Pause starten; `adjustRest` auf 0 → `clearRest` | bestätigt → Fix 2 · erledigt (2026-12-11) |
| P-02 | minor | `exerciseNotesSheet.vue:117-130` | Löschen einer gerade bearbeiteten Notiz setzt den Bearbeiten-Zustand nicht zurück → Patch nach Delete, 404, „Nicht übertragen“, Notiz kehrt lokal zurück | beim Löschen `editingNote`/`draft` zurücksetzen | bestätigt → Fix 2 · erledigt (2026-12-11) |
| P-03 | minor | `workoutStore.js:161` | Uhr läuft während der Pause zurück → negatives `totalPausedMs` → 422, Workout-Einträge hängen | `Math.max(0, …)` | bestätigt → Fix 2 · erledigt (2026-12-11) |
| P-04 | minor | `restTimer.spec.js:106-114` | keine Prüfung „keine Benachrichtigung übrig“, kein 0-s-Fall, keine Tests der Pausen-Sheet-Verdrahtung | Tests ergänzen | bestätigt → Fix 2 · erledigt (2026-12-11) |
| P-05 | nit | `workoutActive.vue:101-112` | wie R-01 (Safe-Area) | – | Duplikat von R-01 |

Restrisiken (nicht umgesetzt, dokumentiert): Pull liest gehaltene IDs zwischen zwei `await` (Bestand seit Etappe 3, alle Domänen; ein frisch gestartetes Workout kann bis zum nächsten Pull lokal fehlen); Snapshot ohne Grenze wächst mit dem Verlauf (Etappe 6/7 beobachten); `restSecondsOf` erwartet eine lokale Übung (der Pull entfernt Plan-Übungen ohne lokale Übung, daher nur theoretisch).

### Fix-Plan

- **Fix 1 – Kit** (Subagent, zuerst): `UiAppPage` bekommt einen schwebenden Bereich über dem unteren Rand mit Safe-Area (Slot `floating`) und einen Slot `badges` unter dem Titel; Specs, Playground, `component-map.md`.
- **Fix 2 – App** (Subagent, nach Fix 1): R-01 (App nutzt beide Slots), R-02 bis R-09, P-01 bis P-04, ggf. R-10 nach Owner-Entscheidung.
- Danach Final Verification (alle Befehle) und Simulator-Durchlauf.

### Simulator-Durchlauf (2026-12-12, iPhone 18 Pro)

Nach dem DB-Reset durch den Owner: Anmelden, Workout aus dem Training starten, Satz abhaken, Pause (Pille schwebt über dem unteren Rand, Sheet mit ±15 s und Überspringen), Beenden mit offenen Sätzen, Zusammenfassung, Verlauf und Schnellstart. Sync zum Server bestätigt (`POST /api/workouts`, `PATCH …/sets/:id`, `PATCH /api/workouts/:id`). Zwei Funde direkt behoben:
- S-01: Der Beenden-Dialog listete jeden offenen Satz einzeln; bei vielen Sätzen lagen die Buttons außerhalb des Bildschirms. Jetzt eine Zeile je Übung („Sätze 2, 3“).
- S-02: Die Legende hieß „vorbelegt (letztes Workout)“, obwohl die Werte beim ersten Workout aus dem Plan kommen. Jetzt „vorbelegt“.

## Needs Decision

- **ND-2 R-10 „eingetragen“ nach Neustart** (Review) – **entschieden Owner 2026-12-12: (a) so lassen**. Option (a) so lassen: nach Verlassen der Seite zeigen offene Sätze ihre Werte wieder als vorbelegt; (b) dauerhaft: lokale Spalte `workoutSets.enteredFields` (oder Vergleich mit der Vorbelegung) markiert bestätigte Werte.
- **ND-1 Android: genaue oder ungefähre Pausen-Benachrichtigung** (WP5) – **entschieden Owner 2026-12-12: (a) ungefähr**. Blockiert: nichts, Umsetzung läuft mit „ungefähr“. Grund: Die genaue Planung (`isExactNotification: true`) öffnet auf Android 14+ ohne Freigabe „Wecker & Erinnerungen“ mitten im Workout die Systemeinstellungen. Geparkt: `isExactNotification: false` – auf Android kann die Benachrichtigung verspätet kommen (Doze); iOS ist nicht betroffen, in der App läuft der Timer immer genau. Optionen: (a) ungefähr lassen, (b) genau und die Berechtigung `SCHEDULE_EXACT_ALARM` beim ersten Timer erklären und anfragen.
