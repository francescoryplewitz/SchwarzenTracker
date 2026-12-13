# Etappe 6 – Statistiken

Status: umgesetzt und reviewt (2026-12-12), Owner-Freigabe des Plans 2026-12-12
Branch: `etappe-0` (alle Etappen in einem PR)

## Scope

### Feature Goal

Die Statistik-Seite der App (Pille „Statistik“, heute Platzhalter) zeigt den Trainingsfortschritt vollständig offline. Die Zahlen rechnet das Gerät aus dem lokalen Workout-Verlauf (`workouts`, `workoutSets`), wie schon Bestleistungen und Volumen. Die Statistik-Endpunkte auf dem Server entfallen.

### User Outcome

- Unter „Statistik“ sieht der Nutzer ohne Netz, wie oft und mit wie viel Volumen er pro Woche trainiert hat, wie sich eine Übung entwickelt (Top-Satz, e1RM) und wie viele Sätze er pro Woche für eine Muskelgruppe gemacht hat.
- Der Zeitraum (8 / 12 / 24 Wochen) ist umschaltbar.
- Aus der Übungsdetailseite öffnet die Zeile „Fortschritt“ den Übungs-Trend dieser Übung.

### In Scope (vorläufig)

- Bestandsaufnahme (unten) mit Entscheidung: bleibt / fliegt raus / wird erweitert
- App: Gerätelogik `app/src/statistics/statisticsMetrics.js` (reine Funktionen), Abfrage abgeschlossener Sätze im Zeitraum in `workoutStore.js`, Seite `statisticsPage.vue` statt `PlaceholderPage` unter `/statistics`, i18n de/en
- Backend: `srv/services/stats.js`, `srv/routes/stats.js` und der Statistik-Test in `test/integration/workouts.js` entfernen
- Kit: fehlende Bausteine nach Kit-Regel (nach Mockup-Entscheidung)
- Tests (App-Specs, ggf. Kit-Specs), Doku (`app-guidance.md`, Roadmap)

### Out of Scope (vorläufig)

- Schema-Änderungen (Prisma und SQLite): keine nötig
- Feedback-Verlauf (es gibt nur den letzten Wert je Übung)
- Bestandsdatenmigration, altes `frontend/` (Etappe 7)
- Echter Login

### Assumed Constraints

- Nur abgeschlossene Workouts (`status = COMPLETED`) und abgeschlossene Sätze (`completedAt` gesetzt) zählen.
- Kein Netz nötig, kein Server-Aufruf von der Seite.
- Neue UI nur aus dem Kit.

### Expected UI Impact

- ja: neue Seite `/statistics` (drei Bereiche), ggf. Einstieg aus der Übungsdetailseite (#4)

## Bestandsaufnahme

| Bestand (alt) | Quelle | Vorschlag |
|---|---|---|
| Workouts pro Woche (Linie) + Ø pro Woche | `GET /api/stats/workouts-trend` | bleibt, als Balken (`UiBarChart`) + Kachel Ø/Woche |
| – | – | neu: Volumen pro Woche (Σ Gewicht × Wdh. abgeschlossener Sätze) im Bereich Training (#4) |
| – | – | neu: Einstieg „Fortschritt“ aus der Übungsdetailseite (#4) |
| Übungs-Trend: Top-Satz je Workout und e1RM (Epley `w × (1 + r/30)`), Auswahl unter Übungen mit Verlauf | `GET /api/stats/exercise-trend` | bleibt (`UiLineChart`, zwei Linien) |
| Filter `planId` / `dayType` im Übungs-Trend | API | fliegt raus (vom alten Frontend nie genutzt) |
| Muskelgruppen-Index: e1RM je Übung relativ zum Median der ersten 3 Workouts, gewichtet nach Kategorie (Compound 1, Isolation 0,85, Cardio 0,7, Dehnen 0,6), Wochenmittel | `GET /api/stats/muscle-group-trend` | fliegt raus, ersetzt durch abgeschlossene Sätze pro Woche je Muskelgruppe (#2) |
| Zeitraum 8 / 12 / 24 Wochen | Query `range` | bleibt (#5) |
| Erklär-Karten (e1RM-Formel, Index-Herleitung) | altes Frontend | gekürzt als Beschreibungstext (#6) |
| Wochen in UTC (Server) | `getUtcWeekStart` | wird lokale Woche ab Montag auf dem Gerät (#7) |

## Codebase Grounding

### Integration Points

- frontend (app): `app/src/router.js` (`/statistics` → `PlaceholderPage`), `app/src/pages/placeholderPage.vue` (danach ungenutzt, falls keine andere Route ihn nutzt → entfernen), `app/src/workouts/workoutStore.js` (`completedSetsOfExercises`, `listWorkouts`), `app/src/workouts/workoutMetrics.js` (`isBetter`, `completedSets`), `app/src/exercises/exerciseStore.js` (`listExercises` mit `category`, Muskelgruppen), `app/src/i18n/de.js`/`en.js` (`placeholder.statistics`)
- api: `GET /api/stats/workouts-trend`, `/exercise-trend`, `/muscle-group-trend` (`srv/routes/stats.js`) – entfallen
- backend: `srv/services/stats.js` (376 Zeilen) – entfällt; einziger Test: `test/integration/workouts.js` „Statistics“
- persistence: lokal `workouts` (`status`, `completedAt`), `workoutSets` (`exerciseId`, `weight`, `reps`, `completedAt`), `exercises` (`category`), `exerciseMuscleGroups`; keine Änderung
- kit: `UiBarChart` (Balken, Ziellinie optional), `UiLineChart` (mehrere Serien, Auswahl-Tooltip), `UiStatTile`/`UiStatGrid`, `UiTabPill`, `UiSelectField` (`searchable`), `UiMuscleMap` (`interactive`), `UiEmptyState`, `UiChoiceChip`

### Existing Patterns To Follow

- Gerätelogik als reine Funktionen mit Kopfkommentar wie `workoutMetrics.js` / `planMetrics.js`
- Lesen aus dem lokalen Store, keine API-Aufrufe aus Seiten (`app-guidance.md`)
- Seiten im `UiAppPage`, Beschriftungen über Props, i18n-Split-Dateien wie `workoutDe.js`

### Relevant Constraints

- Offene Sätze zählen nirgends (Roadmap, Hinweise Etappe 6)
- Deutsche Texte mit „Du“, Zahlen über `Intl`/`useUiFormat`
- Keine defensiven Checks intern; keine `max-lines`-Ausnahmen

### Initial Risk / Gap Signals

- Muskelgruppen-Index ist schwer erklärbar und hängt an der Kategorie (#2)
- Datenmenge: der ganze Verlauf liegt lokal; Berechnung über max. 24 Wochen ist unkritisch
- Kit-Lücken aus Etappe 5 (schwebender Slot für `UiTimerPill`, Badges in der Kopfzeile) gehören fachlich nicht zur Statistik (#8)

### UI Grounding

- UI-20 `/statistics` Bereich Training: Nutzer mit Verlauf, Smartphone 390 px, Analogie altes `progress/indexPage.vue` Tab „Training“
- UI-21 `/statistics` Bereich Übungen: Übungsauswahl + Trend, Leerzustand ohne Verlauf
- UI-22 `/statistics` Bereich Muskelgruppen: Körperkarte zur Auswahl + Sätze pro Woche
- UI-23 `/exercises/:id`: Zeile „Fortschritt“

## UI Design & Mockups

Mockup-Wahl: declined (Owner 2026-12-12, #1). Vereinbarte UI-Anforderungen (Smartphone, dunkel und hell):

- **Seite `/statistics`** (`statisticsPage.vue`, `UiAppPage` Titel „Statistik“): oben `UiTabPill` „Training“ / „Übungen“ / „Muskelgruppen“, darunter `UiTabPill` für den Zeitraum „8 W“ / „12 W“ / „24 W“ (Standard 12). Beide gelten je Seitenbesuch; Query `?exercise=<id>` öffnet „Übungen“ mit dieser Übung.
- **UI-20 Training**: `UiStatGrid` mit `UiStatTile` „Ø pro Woche“ (eine Nachkommastelle), „Workouts“ (Summe im Zeitraum), `wide` „Volumen“ (Summe, Einheit kg, Tausenderpunkt). Darunter in `UiCard`s zwei `UiBarChart`: „Workouts pro Woche“ und „Volumen pro Woche“, Beschriftung „KW 49“, aktuelle Woche hervorgehoben. Ohne abgeschlossenes Workout im Zeitraum: `UiEmptyState` „Noch keine Workouts“ statt Kacheln und Diagrammen.
- **UI-21 Übungen**: `UiSelectField` (`appearance="row"`, `searchable`) „Übung“ mit allen Übungen, die einen abgeschlossenen Satz im Verlauf haben; vorgewählt die zuletzt trainierte. `UiLineChart` mit zwei Serien „Top-Satz“ (durchgezogen) und „e1RM“ (gestrichelt), x = Datum `TT.MM.` je Workout, Tooltip in kg. Beschreibung darunter: „e1RM schätzt Dein Maximum für eine Wiederholung: Gewicht × (1 + Wdh. / 30).“ Ohne Übung mit Verlauf: `UiEmptyState`; ohne Punkte im Zeitraum: Leertext des Diagramms.
- **UI-22 Muskelgruppen**: `UiMuscleMap` `interactive`, `values` = abgeschlossene Sätze je Muskelgruppe im Zeitraum, `selected` = gewählte Gruppe (Standard: die mit den meisten Sätzen, sonst `CHEST`), darunter `UiBarChart` „Sätze pro Woche – <Muskel>“. Beschreibung: „Jeder abgeschlossene Satz zählt für alle Muskelgruppen seiner Übung.“
- **UI-23 Übungsdetail**: `UiListRow` „Fortschritt“ mit Statistik-Icon und Chevron, nur wenn die Übung einen abgeschlossenen Satz hat; öffnet `/statistics?exercise=<id>`.

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Auflösung / Annahme |
|---|---|---|---|---|---|
| 1 | UI | Mockups für die Statistik-Seite? | non-blocking | answered | Owner 2026-12-12: keine Mockups; UI-Anforderungen oben |
| 2 | Bestand | Muskelgruppen-Bereich: Index, Sätze pro Woche oder streichen? | blocking | answered | Owner 2026-12-12: abgeschlossene Sätze pro Woche je Muskelgruppe; Index fliegt raus |
| 3 | Architektur | Statistik auf dem Gerät rechnen und Server-Endpunkte samt `stats.js` löschen? | blocking | answered | Owner 2026-12-12: ja |
| 4 | Erweiterung | Erweiterungen? | blocking | answered | Owner 2026-12-12: Einstieg „Fortschritt“ aus der Übungsdetailseite und Volumen pro Woche |
| 5 | UI | Zeiträume 8 / 12 / 24 Wochen | non-blocking | assumed | bleibt, Standard 12 Wochen, als `UiTabPill` |
| 6 | Wording | Erklär-Karten | non-blocking | assumed | je ein Beschreibungssatz unter Übungs- und Muskel-Diagramm |
| 7 | Datum | Wochen | non-blocking | assumed | lokale Zeit des Geräts, Woche ab Montag, ISO-KW als „KW 49“; ein Workout zählt in der Woche seines `completedAt`; Übungs-Trend je Workout mit Datum `TT.MM.` (en: `MM/DD`) über `Intl` |
| 8 | Scope | Kit-Lücken aus Etappe 5 | non-blocking | assumed | bleiben im Backlog |
| 9 | Fachlich | Übungsauswahl | non-blocking | assumed | alle Übungen mit abgeschlossenem Satz im ganzen Verlauf (damit der Einstieg aus der Übung immer passt); vorgewählt die zuletzt trainierte; Top-Satz = höchstes Gewicht, bei gleichem Gewicht mehr Wdh. (wie Bestleistungen); Sätze ohne Gewicht oder mit 0 Wdh. zählen nicht für Top-Satz/e1RM; e1RM auf eine Nachkommastelle |
| 10 | UI-Zustand | Auswahl je Seitenbesuch | non-blocking | assumed | Bereich, Zeitraum, Übung und Muskelgruppe werden nicht gespeichert |
| 11 | Fachlich | Muskelgruppen mehrfach | non-blocking | assumed | ein Satz zählt für jede Muskelgruppe seiner Übung (wie `planMetrics` Sätze je Muskelgruppe); Sätze unbekannter Übungen zählen nirgends |
| 12 | Fachlich | Volumen | non-blocking | assumed | Σ Gewicht × Wdh. abgeschlossener Sätze abgeschlossener Workouts; ohne Gewicht 0 (wie `workoutVolume`) |
| 13 | Kit | `UiBarChart` zeichnet bei 24 Balken überlappende Balken (fest 14 px) und Beschriftungen | non-blocking | assumed | Kit-Erweiterung: Balkenbreite aus der Slotbreite (max. 14), Beschriftung ausgedünnt mit `labelStep` aus `chartMath.js` wie `UiLineChart`; der hervorgehobene Balken behält seine Beschriftung |
| 14 | Aufräumen | `PlaceholderPage` | non-blocking | assumed | wird ungenutzt und samt Spec und i18n-Schlüsseln `placeholder.*` entfernt |
| 15 | Daten | Laufende, abgebrochene Workouts | non-blocking | assumed | zählen nicht (nur `COMPLETED`) |

## Technical Plan

### Feature Sizing

Standard: mehrere Schichten (Backend-Entfernung, Kit-Erweiterung, App-Logik und Seiten), kein Schema, kein neuer Server-Vertrag. Orchestrierung nach `multi-agent-usage`.

### Zielbild (zero-tech-debt, Planung)

- Statistik ist reine Gerätelogik über den lokalen Verlauf; der Server kennt keine Statistik mehr.
- Entfernt: `srv/services/stats.js`, `srv/routes/stats.js`, Test „Statistics“ in `test/integration/workouts.js`, `PlaceholderPage` samt Spec und `placeholder.*`-Texten. Verbraucher geprüft: einziger Server-Verbraucher ist das alte `frontend/` (läuft seit dem Vertrags-Header nicht mehr gegen diesen Server); Routen werden über das Verzeichnis geladen (beim Umsetzen prüfen, dass keine Registrierung namentlich auf `stats` verweist).
- Keine neuen Abstraktionen: die Top-Satz-Regel teilt sich `workoutMetrics.js` (`isBetter` exportieren statt kopieren).

### Applicable Guidance

- `.ai/detail-instructions/app-guidance.md` (Reads aus SQLite, Gerätelogik als reine Funktionen, Seiten)
- `.ai/detail-instructions/vue-guidance.md` (Seite, Komponenten)
- `.ai/detail-instructions/frontend-tests-guidance.md` (App- und Kit-Specs)
- `ui-kit/ai-instructions/index.md`, `component-map.md`, `icons.md`, `design-tokens.md`
- `PROJECT-SPECIFIC.md`

### Contract

Gerätelogik `app/src/statistics/statisticsMetrics.js` (reine Funktionen, Kopfkommentar wie `workoutMetrics.js`). Eingabe-Sätze sind `workoutSets`-Zeilen mit `workoutCompletedAt` (aus dem Join), nur abgeschlossene Sätze abgeschlossener Workouts:

```
weekStarts(weeks, now)                          ['2026-10-19', …] lokale Montage, älteste zuerst, letzte = aktuelle Woche
weekOf(timestamp)                               lokaler Montag 'YYYY-MM-DD'
isoWeekNumber(weekStart)                        49
workoutsPerWeek(workouts, weeks)                [{ weekStart, value }]  workouts = abgeschlossene mit completedAt
volumePerWeek(sets, weeks)                      [{ weekStart, value }]
setsPerWeekOfMuscleGroup(sets, exercises, muscleGroup, weeks)  [{ weekStart, value }]  exercises = Map id → Übung
setsPerMuscleGroup(sets, exercises)             { CHEST: 12, … }  nur Gruppen > 0
exerciseTrend(sets, exerciseId)                 [{ workoutId, date, topSetWeight, topSetReps, e1rm }] nach Datum aufsteigend
e1rm(weight, reps)                              weight × (1 + reps / 30)
```

Store `app/src/workouts/workoutStore.js`:

```
completedSetsSince(since)        abgeschlossene Sätze abgeschlossener Workouts mit workouts.completedAt >= since, Feld workoutCompletedAt
completedWorkoutsSince(since)    abgeschlossene Workouts mit completedAt >= since
trainedExerciseIds()             Set der exerciseIds mit abgeschlossenem Satz in einem abgeschlossenen Workout, sortiert nach letztem completedAt absteigend (Array)
```

Kit `UiBarChart`: keine neue Prop; Balkenbreite `min(14, Slot × 0,6)`, Achsenbeschriftung jede `labelStep(bars.length, 8)`-te, gezählt vom hervorgehobenen Balken (sonst vom ersten), damit dessen Beschriftung keinen Nachbarn hat; bis 8 Balken alle. Doku in `component-map.md` ergänzt.

Route: `/statistics` → `StatisticsPage` (`meta: { section: 'statistics' }`), Query `exercise`.

### Arbeitspakete

| WP | Inhalt | Write-Scope | Abhängigkeit | Prüfung |
|---|---|---|---|---|
| WP1 Backend entfernen | `stats.js`, `routes/stats.js`, Test „Statistics“ löschen; Routen-Laden prüfen | `srv/services/stats.js`, `srv/routes/stats.js`, `test/integration/workouts.js` | parallel | `npm run lint`, `npm run test:ci` (fokussiert auf `workouts.js`) |
| WP2 Kit `UiBarChart` | Balkenbreite und Beschriftung (#13), Spec (8/12/24 Balken, Hervorhebung behält Label), Playground mit 24 Balken, `component-map.md` | `ui-kit/src/components/tracker/uiBarChart.vue`, `ui-kit/tests/**/uiBarChart*`, `ui-kit/playground/**`, `ui-kit/ai-instructions/component-map.md` | parallel | `npm run test:ui-kit` |
| WP3 Gerätelogik und Store | `statisticsMetrics.js` nach Contract, `isBetter` aus `workoutMetrics.js` exportieren, drei Store-Abfragen; Specs: Wochen (Jahreswechsel, Montag, Zeitumstellung), offene Sätze/Workouts zählen nicht, 0-Gewicht, Mehrfach-Muskelgruppen, Top-Satz-Regel, e1RM | `app/src/statistics/**`, `app/src/workouts/workoutMetrics.js`, `app/src/workouts/workoutStore.js`, zugehörige Specs | parallel | `npm run test:frontend -- <spec>` |
| WP4 Seite und Einstieg | `statisticsPage.vue` (UI-20 bis UI-22), Route, i18n `statisticsDe.js`/`statisticsEn.js`, Zeile „Fortschritt“ in `exerciseDetailPage.vue` (UI-23), `PlaceholderPage` samt Spec und `placeholder.*` entfernen; Page-Specs (Leerzustände, Zeitraumwechsel, Übungswahl, Query `exercise`, Muskelwahl, Einstieg sichtbar nur mit Verlauf) | `app/src/pages/statisticsPage.vue`, `app/src/pages/placeholderPage.vue`, `app/src/pages/exerciseDetailPage.vue`, `app/src/router.js`, `app/src/i18n/**`, `app/tests/pages/**` | nach WP2 und WP3 | `npm run test:frontend -- <spec>` |
| WP5 Doku | `app-guidance.md` (Statistik-Abschnitt, Struktur), Roadmap (Status, Entscheidungen #2–#4, Ergebnis, Hinweise Etappe 7) | `.ai/detail-instructions/app-guidance.md`, `docs/migration-roadmap.md` | nach WP4 | Sichtprüfung |

### Ablauf

1. WP1, WP2, WP3 parallel (disjunkte Write-Scopes), je ein Implementierungs-Agent.
2. WP4 nach WP2/WP3, ein Agent.
3. Zero-tech-debt Apply auf den Etappen-Diff, dann WP5.
4. Verifikation: `npm run lint`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run test:ci` (Workouts fokussiert), Simulator-Durchlauf `/statistics` (alle drei Bereiche, Zeitraum, Einstieg aus der Übung, dunkel/hell).
5. Review mit `pr-review` (Etappen-Diff), Findings im Abschnitt „Umsetzungsstand“ dieses Dokuments, validieren, dann beheben, Schlussverifikation.

## Definition of Done

- Mapping In Scope → WP: Bestandsaufnahme → dieses Dokument; Gerätelogik/Store → WP3; Seite, Route, i18n, Einstieg, Platzhalter weg → WP4; Backend entfernen → WP1; Kit → WP2; Tests → WP1–WP4; Doku → WP5.
- UI-20 bis UI-23 umgesetzt wie unter „UI Design & Mockups“ vereinbart.
- Angenommene Punkte #5–#15 im Register sind vor der Freigabe sichtbar.
- Tests: Kit-Spec `UiBarChart`; App-Specs `statisticsMetrics`, `workoutStore` (drei Abfragen), `statisticsPage`, `exerciseDetailPage` (Einstieg); Backend: Workouts-Integration grün ohne Statistik-Test; Coverage-Schwellen der App gehalten.
- Befehle: `npm run lint`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run test:ci`.
- Unverändert: alle anderen Endpunkte und Snapshots, Prisma- und SQLite-Schema, Workout-, Plan- und Übungsabläufe, `UiBarChart`-Darstellung bei wenigen Balken (≤ 8), altes `frontend/`.

## Umsetzungsstand

- WP1–WP5 umgesetzt. WP2 und WP3 je von einem Agenten, WP1, WP4 und WP5 direkt.
- Abweichung WP2: Die Ausdünnung der Beschriftung zählt vom hervorgehobenen Balken aus (sonst säße „KW 50“ bei 12 Wochen direkt neben „KW 49“) und beginnt erst über 8 Balken (Review F-01).
- Review (pr-review, ein Agent): keine Blocker. F-01 Ausdünnung erst über 8 Balken, F-02 Wochen und Zeilen gemeinsam setzen, F-03 Specs für Reload nach Sync und Rückfall des Links, F-04 Kit-Specs 8/12 Balken und ohne Hervorhebung, F-05 Einstieg prüft über `trainedExerciseIds()`, F-06 TZ-Restore im Spec entfernt: alle behoben.
- Verifikation: `npm run lint`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run test:ci` grün.
- Nicht gemacht: Simulator-Durchlauf. Der Dev-Server aus `.claude/launch.json` startet nicht, weil macOS dem Prozess den Zugriff auf den Dokumente-Ordner verweigert (EPERM `uv_cwd`).
- Restrisiken: Bleibt die Seite offline über Montag 0 Uhr offen, rückt die aktuelle Woche erst beim nächsten Sync oder Zeitraumwechsel weiter.

## Needs Decision

Leer.
