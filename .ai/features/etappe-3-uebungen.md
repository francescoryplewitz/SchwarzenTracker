# Etappe 3 – Übungen

Status: Umgesetzt, reviewt, Review-Fixes eingearbeitet, Simulator-Durchlauf erledigt, Abweichungen zu den Mockups (S-1 bis S-4) behoben (2026-12-07).
Branch: `etappe-0` (alle Etappen in einem PR)

## Scope

### Feature Goal

Die erste Domäne der App: die Übungsbibliothek läuft vollständig offline über den Offline-Kern aus Etappe 2 und ist die Referenz für alle weiteren Domänen (Tabelle, Snapshot-Pull, Outbox-Sender, Seiten aus dem Kit).

### User Outcome

- Der Nutzer sieht in „Übungen“ die System-Übungen und seine eigenen Übungen, sucht und filtert sie, auch ohne Netz.
- Er öffnet eine Übung im Detail (Beschreibung, Muskelgruppen mit Muskel-Diagramm, Ausrüstung, Kategorie, Pause, Video-Link).
- Er legt eigene Übungen an, bearbeitet und löscht sie, kopiert System-Übungen und markiert Favoriten, alles offline; die Änderungen werden später übertragen.
- Schlägt eine Übertragung dauerhaft fehl, sieht er den Eintrag als „Nicht übertragen“ und kann ihn erneut senden oder verwerfen.

### In Scope (vorläufig)

- Bestandsaufnahme der Domäne (unten) mit Entscheidung: bleibt / fliegt raus / wird erweitert
- Backend: Snapshot-Endpunkt `GET /api/exercises/snapshot`, idempotentes Create mit Geräte-UUID, Favorit als idempotenter Zustand, Lösch-Regel bei Verwendung in Plänen, Entfernen nicht mehr gebrauchter Endpunkte und Modelle
- App: SQLite-Migration v2, Domänen-Modul Übungen (lesen, schreiben, `registerPull`, `registerSender`), Seiten Liste und Detail, Anlegen, Bearbeiten (Autosave), Löschen, Kopieren, Favorit
- Generische UI für fehlgeschlagene Outbox-Einträge („Erneut senden“ / „Verwerfen“)
- Kit: Muskel-Diagramm als Baustein (wird in Plänen und Statistik wiederverwendet)
- Tests je Schicht, Doku (`app-guidance.md`, `crud-operations.md`, Roadmap)

### Out of Scope (vorläufig)

- Übungs-Notizen mit Verlauf und Ausführungs-Feedback (gehören zu Workouts, Etappe 5; Endpunkte bleiben bis dahin unverändert)
- Übungsauswahl für Pläne (Etappe 4, liest dann die lokale Tabelle)
- Statistik-Auswahl (Etappe 6)
- Bild-Upload oder Medienverwaltung
- Bearbeiten von System-Übungen (auch nicht durch Admins)
- Änderungen am alten `frontend/`

### Assumed Constraints

- Gerät gewinnt bei Konflikten; vollständige Kopie per Snapshot, Gerät vergibt UUIDs (Roadmap „Entscheidungen“).
- Neue UI nur aus dem Kit; fehlende Bausteine zuerst ins Kit; UI-Entwürfe vor dem Bauen visuell freigeben (Owner-Vorgabe).
- Keine Abwärtskompatibilität; Bestandsdaten werden in Etappe 7 migriert.
- Schema-Änderungen nur über `custom-prisma-handler` (`db:plan` → Owner prüft → `db:apply` durch den Owner).

### Expected UI Impact

- ja: Übungsliste mit Suche und Filtern, Detailseite, Anlege-Sheet, Bearbeiten eigener Übungen, Muskel-Diagramm, Anzeige und Sheet für nicht übertragene Einträge.

## Bestandsaufnahme der Domäne

### Backend heute

- Routen `srv/routes/exercises.js`, Service `srv/services/exercises.js` (556 Zeilen, temporäre `max-lines`-Ausnahme bis Etappe 3–5).
- `GET /api/exercises` mit `search`, `muscleGroup`, `equipment`, `category`, `onlyFavorites`, `onlyOwn`, `count`, `skip` (30 pro Seite, `name asc`). **Liefert ohne `onlyOwn` die eigenen Übungen aller Nutzer.**
- `GET /api/exercises/:id` mit Varianten, Bildern, `isFavorite`; Übersetzungen nur für System-Übungen in der Request-Sprache aufgelöst.
- `POST /api/exercises` (`description` Pflicht, Server-cuid), `PATCH /:id`, `DELETE /:id` (nur eigene, nicht System → sonst 403).
- `POST /:id/fork` (Kopie mit `forkedFromId`), `POST /:id/variants` (nur eigene), `POST|DELETE /:id/favorite` (DELETE ohne Favorit → 404).
- Notizen: `GET /:id/note-history`, `POST /:id/note`, `PATCH /:id/note/:noteId` (nur im aktiven Workout genutzt).
- Löschen einer Übung, die in einem Plan steckt: `PlanExercise.exercise` ohne Cascade → Prisma-Fehler → heute `500`.
- Eingabe-Validierung kennt keinen Typ `UUID`.

### Prisma heute

- `Exercise` (cuid, `name`, `description` Pflicht, `muscleGroups MuscleGroup[]`, `category`, `equipment?`, `videoUrl?`, `recommendedRestSeconds?`, `isSystem`, `forkedFromId?`, `createdById?`, `createdAt`, `updatedAt`).
- `ExerciseTranslation` (de für System-Übungen), `ExerciseVariant` + `ExerciseVariantTranslation`, `ExerciseImage`, `UserExerciseFavorite`, `ExerciseNote`, `ExerciseNoteHistory`, `UserExerciseExecutionFeedback`.
- Enums: `MuscleGroup` (12), `ExerciseCategory` (4), `Equipment` (8).
- Seed: 15 System-Übungen mit englischem Namen und deutscher Übersetzung, ohne Varianten, Bilder oder Video.

### Altes Frontend (nur gelesen)

- Liste: Suche (500 ms Debounce), Filter-Sheet (je Gruppe Einfachauswahl, aber nur 8 von 12 Muskelgruppen, 6 von 8 Ausrüstungen, 3 von 4 Kategorien), „Nur Favoriten“, „Nur eigene“, Filter-Chips, „Mehr laden“. Karte: Name, zwei Muskelgruppen, Ausrüstung, Kategorie, Varianten-Anzahl, Stern.
- Detail: Favorit, Bearbeiten/Löschen bei `!isSystem` (auch für fremde eigene Übungen → 403), Typ „System-Übung“/„Eigene Übung (geforkt)“, Varianten-Tabs, Muskelgruppen, Ausrüstung, Kategorie, Pause, Beschreibung „Ausführung“, Video-Button, Muskel-Diagramm. FAB: „Variante“ (immer, Backend lehnt bei System-Übungen ab), „Eigene Kopie erstellen“ (nur System).
- Formular (Dialog): Name*, Beschreibung, Muskelgruppen (Mehrfach), Kategorie*, Ausrüstung, Video-URL, Pause in Sekunden. Keine Fehlermeldungen.
- Muskel-Diagramm: eigenes Inline-SVG (Vorder- und Rückseite, 12 Schlüssel), Intensität per Deckkraft, interaktiver Auswahlmodus, Legende; genutzt in Übungsdetail, Plan-Detail (Sätze je Muskel) und Statistik (Auswahl).
- Bilder werden nie angezeigt, es gibt keinen Upload. Keine Fehlerbehandlung.

### Ergebnis (Vorschlag, Entscheidungen im Register)

| Element | Vorschlag | Register |
|---|---|---|
| Liste, Suche, Filter, Favoriten, eigene Übungen, Detail, Muskel-Diagramm | bleibt, offline aus SQLite | – |
| Sichtbarkeit fremder eigener Übungen | fliegt raus: nur System + eigene (entschieden) | #1 |
| Varianten (`ExerciseVariant`, Übersetzung, Endpunkt, Tabs) | fliegt raus (entschieden) | #2 |
| Bilder (`ExerciseImage`) | fliegt raus (entschieden) | #3 |
| Video-URL | bleibt (entschieden) | #3 |
| Kopieren (`/fork`) | wird normales Create mit `forkedFromId` | #7 |
| Favorit (`POST`/`DELETE`) | wird idempotenter Zustand `PUT` | #8 |
| Liste/Detail-GET, Paging, `count` | fliegt raus, ersetzt durch Snapshot | #15 |
| Filter | wird erweitert: alle Enum-Werte | #11 |
| Löschen in Plänen verwendeter Übungen | `409 EXERCISE_IN_USE`, App zeigt „Nicht übertragen“ (entschieden) | #4 |
| Notizen, Ausführungs-Feedback | bleibt unverändert bis Etappe 5 | #14 |

## Codebase Grounding

### Integration Points

- App: `app/src/offline/migrations.js` (v1: `outbox`, `kv`), `outbox.js` (`enqueue`, `registerSender`, `listEntries`, `retryEntries`, `discardEntries`, `entityIdsWithOutbox`), `sync.js` (`registerPull`, `lastSyncedAt`), `database.js` (`queryRows`, `runStatements`). Router `app/src/router.js`: `/exercises` ist heute `placeholderPage.vue`. Module mit Sendern und Pulls werden aus `main.js` importiert (`app-guidance.md` §2). Frame in `appRoot.vue` (Status-Badges im Kopf).
- Kit: `UiAppPage`, `UiSearchBar` (mit Filter-Knopf und Zähler), `UiFilterChip`, `UiChoiceChip`, `UiSelectField` (Sheet, Mehrfachauswahl), `UiListGroup`/`UiListRow`, `UiCard`, `UiSheet`, `UiConfirmDialog`, `UiActionMenu`, `UiIconButton`, `UiStatusBadge`, `UiEmptyState`, `UiNoticeBanner`, Eingaben mit Commit-Events, `useFieldPatch`. Icons: `icons.tracker.exercise`, `icons.tracker.muscle`. **Fehlt:** Muskel-Diagramm.
- API: `srv/routes/exercises.js`, `srv/services/exercises.js`, `srv/server/input-validation.js` (kein `UUID`-Typ), `srv/server/api-errors.js`, `srv/constants/api-error-codes.js`, `srv/constants/exercise-options.js`, `srv/common/locale.js` (`getRequestLocale`).
- Persistenz: `prisma/schema.prisma` (Modelle oben), Seed `srv/data/seed/exercises.js`, `srv/data/data-generator.js` (löscht Varianten/Bilder beim Reset).
- Andere Verbraucher im Backend: `srv/services/plans.js` und `stats.js` lesen `exercise` mit Übersetzungen (unverändert); `workouts.js` nutzt Notizen und Feedback.
- Tests: `test/integration/exercises.js` (Liste, Detail, Create, Patch, Notizen, Fork, Varianten, Favorit, Delete), `test/provider/exercises.js` + `matchers/exercises.js`.

### Existing Patterns To Follow

- App-Domänen-Konvention: `crud-operations.md` „App Domain Convention“, `app-guidance.md` §6.
- Seiten: `UiAppPage`, Create per `UiSheet` mit Geräte-UUID, Autosave über Commit-Events (`vue-guidance.md`, `ui-kit/ai-instructions/saving.md`).
- Fehlervertrag und Codes: `api-errors.js`; App mappt Codes in `errors.<CODE>`.
- Tests: Integration + Provider + MSW-Fixtures aus dem lokalen Server; SQLite-Fake über `node:sqlite`.

### Relevant Constraints

- Felder als Spalten, keine JSON-Blobs (`app-guidance.md` §6) → Muskelgruppen als eigene Tabelle.
- Keine Server-Texte in der UI; de/en mit „Du“.
- Backend-Lint-Gate: `exercises.js` muss nach dieser Etappe ohne `max-lines`-Ausnahme auskommen (Ausnahme bis Etappe 3–5).
- Agenten führen kein `db:apply` gegen Entwicklung/Produktion aus.

### Initial Risk / Gap Signals

- Übersetzungen: System-Übungen sind heute nur in der Request-Sprache aufgelöst; ein Sprachwechsel offline braucht eine Regel (#6).
- Löschen offline einer Übung, die der Server wegen Plan-Verwendung ablehnt → Eintrag „Nicht übertragen“; der Nutzer muss das verstehen (#4, #13).
- Schema-Änderungen (Varianten, Bilder entfernen, `description` optional) brauchen `db:plan`/`db:apply` durch den Owner.

### UI Grounding

| ID | Seite / Zustand | Akteur | Viewport | Bausteine / Vorbild |
|---|---|---|---|---|
| UI-01 | `/exercises` Liste: gefüllt, Suche aktiv, Filter-Chips, leer (keine Treffer) | Nutzer | Phone, dunkel | `UiAppPage`, `UiSearchBar`, `UiFilterChip`, `UiListGroup`/`UiListRow` oder `UiCard`, `UiEmptyState`; alt: `pages/exercises/indexPage.vue` |
| UI-02 | Filter-Sheet | Nutzer | Phone | `UiSheet`, `UiChoiceChip`, `UiToggleInput` |
| UI-03 | `/exercises/:id` Detail System-Übung (nur lesen, Favorit, Kopieren) | Nutzer | Phone | `UiAppPage` + `actions`, `UiCard`, Muskel-Diagramm; alt: `detailPage.vue` |
| UI-04 | `/exercises/:id` Detail eigene Übung (Autosave-Felder, Löschen) | Nutzer | Phone | Kit-Eingaben, `UiSelectField`, `UiConfirmDialog` |
| UI-05 | Anlege-Sheet | Nutzer | Phone | `UiSheet`, `UiTextInput`, `UiSelectField` |
| UI-06 | Muskel-Diagramm (Kit) | – | Phone | neu im Kit; alt: `components/plans/muscleBodyDiagram.vue` |
| UI-07 | Nicht übertragene Einträge: Badge im Kopf, Sheet mit Liste und Aktionen | Nutzer | Phone | `UiStatusBadge`, `UiSheet`, `UiListRow`, `UiActionButton` |

## UI Design & Mockups

Entscheidung: `requested` (Owner 2026-12-07, Register #5). Mockups für UI-01, UI-03/04 (eine Einheit), UI-06 und UI-07, je zwei Varianten. UI-02 (Filter-Sheet) und UI-05 (Anlege-Sheet) setzen freigegebene Kit-Bausteine zusammen und kommen ohne eigenes Mockup aus.

Stilquelle: Kit-Playground (`npm run start:ui-kit`) und die freigegebenen Etappe-1-Mockups; es gibt keinen Ist-Zustand (neue Seiten, `/exercises` ist heute ein Platzhalter). Ablage: `.ai/features/etappe-3-uebungen/mockups/<id>/`.

Status aller Einheiten: `decided` (Owner 2026-12-07: UI-01 V1, UI-03 V2, UI-06 V1, UI-07 V2). Phone 402 px, dunkel, Owner/Nutzer angemeldet. Kein Ist-Zustand (neue Seiten).

### UI-01 Übungsliste (`/exercises`)

![Version 1](etappe-3-uebungen/mockups/ui-01-uebungsliste/version-1.png) ![Version 2](etappe-3-uebungen/mockups/ui-01-uebungsliste/version-2.png)

- [Version 1](etappe-3-uebungen/mockups/ui-01-uebungsliste/version-1.html): kompakte zweizeilige `UiListRow`s (Name; Muskelgruppen · Ausrüstung · Kategorie), Stern als eigener Knopf, Badge „Eigene“; Favoriten/Eigene als Filter-Chips; ca. 9 Übungen sichtbar.
- [Version 2](etappe-3-uebungen/mockups/ui-01-uebungsliste/version-2.html): `UiTabPill` Alle/Favoriten/Eigene mit Zählern, `UiCard` je Übung mit Muskel-Badges, Buchstaben-Abschnitte; ca. 3–4 Übungen sichtbar.
- Kit-Kandidaten: zweite Textzeile in `UiListRow` (V1), Stern-Icon, kompaktes Badge ohne Punkt.
- Entscheidung: Owner 2026-12-07: **Version 1** (`decided`)

### UI-03 Übungsdetail (`/exercises/:id`, System und eigene)

![Version 1](etappe-3-uebungen/mockups/ui-03-uebungsdetail/version-1.png) ![Version 2](etappe-3-uebungen/mockups/ui-03-uebungsdetail/version-2.png)

- [Version 1](etappe-3-uebungen/mockups/ui-03-uebungsdetail/version-1.html): gestapelte `UiCard`s (Muskelgruppen + Diagramm, Details, Ausführung, Video); System-Übung mit Hinweis „Nur lesen“ und großem Knopf „Eigene Kopie erstellen“; eigene Übung: Kit-Eingaben direkt in den Karten (Autosave).
- [Version 2](etappe-3-uebungen/mockups/ui-03-uebungsdetail/version-2.html): großes Muskel-Diagramm als Kopf, Werte als `UiListGroup`/`UiListRow` (iOS-Einstellungen); Kopieren als Kopf-Symbol; eigene Übung: Zeilen öffnen Sheets/Eingaben, Ausführung über „Bearbeiten“.
- Kit-Kandidaten: Icons Stern, Extern-Link, Kategorie.
- Entscheidung: Owner 2026-12-07: **Version 2** (`decided`)

### UI-06 Muskel-Diagramm (`UiMuscleMap`)

![Version 1](etappe-3-uebungen/mockups/ui-06-muskel-diagramm/version-1.png) ![Version 2](etappe-3-uebungen/mockups/ui-06-muskel-diagramm/version-2.png)

- [Version 1](etappe-3-uebungen/mockups/ui-06-muskel-diagramm/version-1.html): anatomische Silhouetten vorne/hinten nebeneinander, stufenlose Mint-Intensität mit Glow; Plan-Legende als Balkenliste, Statistik-Auswahl durch Tippen.
- [Version 2](etappe-3-uebungen/mockups/ui-06-muskel-diagramm/version-2.html): eine segmentierte Figur mit Umschalter Vorne/Hinten (`UiTabPill`), 4 feste Stufen ohne Glow, Legende als Chips (verdeckte Muskeln mit Wende-Symbol), Statistik-Auswahl zusätzlich über `UiChoiceChip`s.
- Entscheidung: Owner 2026-12-07: **Version 1** (`decided`)

### UI-07 Nicht übertragene Einträge

![Version 1](etappe-3-uebungen/mockups/ui-07-nicht-uebertragen/version-1.png) ![Version 2](etappe-3-uebungen/mockups/ui-07-nicht-uebertragen/version-2.png)

- [Version 1](etappe-3-uebungen/mockups/ui-07-nicht-uebertragen/version-1.html): `UiStatusBadge` „3 nicht übertragen“ im Frame-Kopf (wo heute „Offline“ steht), öffnet `UiSheet` mit `UiCard` je Eintrag (Datensatz, Aktion, Grund) und Knöpfen „Verwerfen“/„Erneut senden“, dazu „Alle erneut senden“; Seiten bleiben unverändert.
- [Version 2](etappe-3-uebungen/mockups/ui-07-nicht-uebertragen/version-2.html): `UiNoticeBanner` auf der Seite, Zähler am Menü-Knopf, betroffene Übungen mit Badge „Nicht übertragen“ markiert; eigene Seite „Nicht übertragen“ mit `UiListRow`s je Domäne und `UiActionMenu` je Eintrag.
- Kit-Kandidaten: Icons Erneut senden/Verwerfen; V2 zusätzlich Beschreibungszeile in `UiListRow`.
- Entscheidung: Owner 2026-12-07: **Version 2** (`decided`)

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Lösung / Annahme |
|---|---|---|---|---|---|
| 1 | Berechtigung / Datenmodell | Sieht ein Nutzer künftig nur System-Übungen und seine eigenen? Heute liefert die Liste ohne „Nur eigene“ die eigenen Übungen aller Nutzer. Vorschlag: Snapshot = System + eigene | blocking | answered | Owner 2026-12-07: ja, Snapshot = System + eigene |
| 2 | Datenmodell | Varianten entfernen? Sie sind reiner Text (Titel, Beschreibung, Ausrüstung), hängen nicht an Plänen oder Workouts, haben keine Seed-Daten und keine Bearbeiten-/Löschen-UI. Vorschlag: `ExerciseVariant`, `ExerciseVariantTranslation`, Endpunkt und Tabs entfernen | blocking | answered | Owner 2026-12-07: ja, Varianten ganz entfernen |
| 3 | Datenmodell | Bilder (`ExerciseImage`, nie angezeigt, kein Upload) entfernen und Video-URL behalten (öffnet im System-Browser)? | blocking | answered | Owner 2026-12-07: ja, Bilder raus, Video-URL bleibt |
| 4 | Datenmodell / API | Löschen einer eigenen Übung, die in einem Plan steckt: (a) Server lehnt mit `409 EXERCISE_IN_USE` ab, App zeigt „Nicht übertragen“ mit Erklärung; nach Etappe 4 verhindert die App das Löschen schon lokal; oder (b) Übung wird aus den Plänen mit entfernt (Cascade, Workout-Sätze dieser Plan-Übung gingen verloren). Vorschlag (a) | blocking | answered | Owner 2026-12-07: (a) `409 EXERCISE_IN_USE` |
| 5 | UI | Mockups vor dem Bauen? Vorschlag: ja für UI-01, UI-03/04, UI-06, UI-07 (je zwei Varianten) | non-blocking | answered | Owner 2026-12-07: ja, wie vorgeschlagen |
| 6 | i18n / Sync | Sprache der System-Übungen: Snapshot liefert Name und Beschreibung in der Nutzersprache aufgelöst; ein Sprachwechsel startet `syncNow()`; offline bleibt die alte Sprache bis zum nächsten Sync | non-blocking | assumed | wie beschrieben (Alternative: beide Sprachen als Spalten speichern) |
| 7 | API | Kopieren wird ein normales Create mit Geräte-UUID und `forkedFromId`; die App kopiert lokal und öffnet die Kopie; `POST /:id/fork` entfällt. Name der Kopie unverändert | non-blocking | assumed | wie beschrieben |
| 8 | API / Sync | Favorit: Outbox-Kind `exerciseFavoritePatch { isFavorite }` (Mehrfach-Tippen wird zusammengeführt), Endpunkt `PUT /api/exercises/:id/favorite { isFavorite }` → `200 { exerciseId, isFavorite }`, idempotent; Snapshot liefert `isFavorite`. `POST`/`DELETE /favorite` entfallen | non-blocking | assumed | wie beschrieben |
| 9 | UI / Speichern | Anlegen per Sheet mit Name und Kategorie (Pflicht), danach Detailseite; eigene Übungen werden direkt auf der Detailseite per Autosave bearbeitet (kein Bearbeiten-Dialog). `description` wird optional (Standard `''`) | non-blocking | assumed | wie beschrieben |
| 10 | Datenmodell App | SQLite v2: `exercises` (id, name, description, category, equipment, videoUrl, recommendedRestSeconds, isSystem, isFavorite, forkedFromId, createdById, updatedAt) und `exerciseMuscleGroups` (exerciseId, muscleGroup); Suche, Filter und Sortierung (Name, `Intl.Collator` der App-Sprache) lokal | non-blocking | assumed | wie beschrieben |
| 11 | UI | Filter mit allen Enum-Werten (12 Muskelgruppen, 8 Ausrüstungen, 4 Kategorien), Mehrfachauswahl je Gruppe (ODER in der Gruppe, UND zwischen Gruppen), „Nur Favoriten“, „Nur eigene“; Suche ohne Debounce auf der lokalen Tabelle; kein Paging | non-blocking | assumed | wie beschrieben |
| 12 | Kit | Muskel-Diagramm als Kit-Baustein `UiMuscleMap` (eigenes SVG, Vorder- und Rückseite, 12 Schlüssel, Werte je Muskel → Intensität, optional interaktiv mit Auswahl, Beschriftungen per Props) | non-blocking | assumed | wie beschrieben |
| 13 | Sync / UI | Nicht übertragene Einträge generisch: Badge „N nicht übertragen“ im Frame-Kopf öffnet ein Sheet mit allen `failed`-Einträgen (Text je `kind` und Name des Datensatzes über eine registrierte Beschreibung je Domäne, Fehlertext je Status), Aktionen „Erneut senden“ und „Verwerfen“ je Eintrag. Nach „Verwerfen“ stellt der nächste Pull den Serverstand wieder her | non-blocking | assumed | wie beschrieben |
| 14 | Scope | Notizen und Ausführungs-Feedback bleiben mit ihren Endpunkten unverändert bis Etappe 5; die Übungsseiten zeigen keine Notizen | non-blocking | assumed | wie beschrieben |
| 15 | API | Entfernt werden `GET /api/exercises` (Filter, Paging, `count`), `GET /api/exercises/:id`, `POST /:id/fork`, `POST|DELETE /:id/favorite` und (bei #2) `POST /:id/variants` samt Tests; es bleiben Snapshot, `POST`, `PATCH`, `DELETE`, `PUT /favorite` und die Notiz-Endpunkte | non-blocking | assumed | wie beschrieben |
| 16 | Berechtigung | System-Übungen sind für alle (auch Admins) nur lesbar; Bearbeiten und Löschen nur bei eigenen Übungen | non-blocking | assumed | wie heute |
| 17 | Validierung | Neuer Validierungstyp `UUID` für `id`; `forkedFromId` muss auf eine sichtbare Übung zeigen, sonst `422`; Create gemäß App Domain Convention (201 / 200 idempotent / 409 fremd) | non-blocking | assumed | wie beschrieben |
| 18 | Datenmigration | Schema-Änderungen (Varianten/Bilder weg, `description` mit Default) über `db:plan`; `db:apply` auf Entwicklung führt der Owner aus; Produktivdaten folgen in Etappe 7 | non-blocking | assumed | wie beschrieben |
| 19 | Projektstruktur | Domänen-Modul `app/src/exercises/` (Store: Lesen, Schreiben, Pull, Sender), Seiten in `app/src/pages/`, Domänen-Komponenten in `app/src/components/exercises/` | non-blocking | assumed | wie beschrieben |
| 20 | API / Sync | Der Sender für `exerciseDelete` wertet `404` als erledigt (Übung ist schon weg, z. B. nach verlorener Antwort) | non-blocking | assumed | wie beschrieben |
| 21 | UI / Kit | Detail V2 für eigene Übungen: Wertzeilen öffnen Sheets mit Kit-Eingaben; dafür neuer Kit-Baustein `UiFieldRow` und `UiSelectField appearance="row"`; Commit-Regeln der Eingaben bleiben | non-blocking | assumed | wie beschrieben |
| 22 | Sync / UI | Nicht übertragen V2: Seite `/unsent`, Banner auf der Übungsliste, Zähler an Menü-Knopf und Seitenmenü, Badge an betroffenen Übungen; Outbox speichert zusätzlich `errorCode` für den Fehlertext | non-blocking | assumed | wie beschrieben |
| 23 | Kit | Kit-Erweiterungen: `UiListRow` Beschreibungszeile und Badge-Slot, `UiStatusBadge dot`, `UiSideMenu` Zähler, Icons Stern, Kopieren, Extern, Erneut senden, Verwerfen, Kategorie | non-blocking | assumed | wie beschrieben |
| 24 | UI | Pause per `UiNumberPickerSheet` 0–600 s in 15-s-Schritten, Anzeige m:ss | non-blocking | assumed | wie beschrieben |

Als nicht relevant behandelt (Runde 1): Datum/Zeit (keine Datumsfelder in der UI der Übungen), Performance (Snapshot klein: 15 System-Übungen plus eigene; kein Paging nötig).

## Konzept-Gate

✅ Konzept validiert (2026-12-07): keine blocking-Frage offen, alle Aspekte geklärt oder als Annahme erfasst, Mockup-Richtung je Einheit entschieden. Scope ist damit festgelegt.

Aspekte: Datenmodell (#1–#4, #10, #18), API (#4, #7, #8, #15, #17, #20), UI/Speichern (#9, #11, #21, #24, Mockups), Mobile (Phone, Safe-Areas über Frame), Berechtigung (#1, #16), Validierung (#17), Leer-/Null-Zustände (Pause und Ausrüstung dürfen leer sein, `0` s ist ein gültiger Wert), Fehler und Texte (#13, #22, Codes → de/en), i18n (#6), Migration (#18), Tests (DoD), Performance N/A (Snapshot klein), Datum/Zeit N/A, Rückwärtskompatibilität N/A (Owner: keine; Plan-, Workout-, Statistik-Endpunkte bleiben unverändert).

## Technical Plan

### Feature Sizing

**Complex.** Schema-Änderung, neuer Vertrag, Backend + Kit + App, parallelisierbare Pakete. Ausführung nach `multi-agent-usage`.

### Zielbild (zero-tech-debt, Planung)

Die Übungen sind die erste Domäne, die vollständig über den Offline-Kern läuft: Server liefert einen Snapshot (System + eigene), alle Schreibvorgänge gehen über die Outbox mit vier Kinds, die Seiten lesen nur SQLite und bestehen nur aus Kit-Bausteinen.

Entfernungen (keine Verbraucher außer dem toten `frontend/`):
- Endpunkte `GET /api/exercises`, `GET /api/exercises/:id`, `POST /:id/fork`, `POST /:id/variants`, `POST|DELETE /:id/favorite` samt `buildExerciseWhere`/`buildExerciseQuery`, Tests und Provider-Matchern.
- Prisma-Modelle `ExerciseVariant`, `ExerciseVariantTranslation`, `ExerciseImage` (Seed, `data-generator.js`).
- `max-lines`-Ausnahme für `srv/services/exercises.js` in `.eslintrc.gate.js` (Datei wird deutlich kleiner).

Geteilte Regeln an einer Stelle:
- Antwortform eines Übungsdatensatzes: eine Funktion `toExerciseRecord(exercise, locale, userId)` im Service, genutzt von Snapshot, Create und Patch.
- Fehlercode `EXERCISE_IN_USE`: `srv/constants/api-error-codes.js`; Text in `app/src/i18n` unter `errors.EXERCISE_IN_USE`.
- Beschriftung von Outbox-Einträgen: Registry in `app/src/outbox/entryLabels.js`, jede Domäne registriert ihre Kinds.

### Contract

**Übungsdatensatz (`ExerciseRecord`)**
```
{ id, name, description, muscleGroups: MuscleGroup[], category, equipment|null, videoUrl|null,
  recommendedRestSeconds|null, isSystem, forkedFromId|null, createdById|null, isFavorite, updatedAt }
```
Name und Beschreibung von System-Übungen in der Request-Sprache (`getRequestLocale`), eigene Übungen unverändert.

**Endpunkte** (alle `authorize([USER_ROLES.USER])`, Header `X-App-Contract`)
- `GET /api/exercises/snapshot` → `200 ExerciseRecord[]`: `isSystem = true` oder `createdById = me`. Kein Paging, keine Filter.
- `POST /api/exercises` Body `{ id: UUID*, name*, category*, description, muscleGroups, equipment, videoUrl, recommendedRestSeconds, forkedFromId }`
  - neu → `201 ExerciseRecord`; gleiche `id` vom selben Nutzer → `200` gespeicherter Datensatz; `id` gehört anderem Nutzer oder System → `409 CONFLICT`; keine UUID → `422 fieldErrors.id`; `forkedFromId` zeigt nicht auf eine sichtbare Übung → `422 fieldErrors.forkedFromId = NOT_FOUND`.
  - `description` fehlt → `''`.
- `PATCH /api/exercises/:id` Teilfelder wie heute → `200 ExerciseRecord`; System/fremd → `403`; fehlt → `404`. `muscleGroups` ersetzt die Liste.
- `DELETE /api/exercises/:id` → `204`; in einem Plan verwendet → `409 EXERCISE_IN_USE`; System/fremd → `403`; fehlt → `404`.
- `PUT /api/exercises/:id/favorite` Body `{ isFavorite: BOOLEAN* }` → `200 { exerciseId, isFavorite }` (idempotent); Übung nicht sichtbar → `404`.
- Unverändert: Notiz-Endpunkte (Etappe 5).

**Validierung**: neuer Typ `UUID` in `srv/server/input-validation.js` (v4-Format, sonst `INVALID_TYPE`).

**Schema** (`prisma/schema.prisma`): `ExerciseVariant`, `ExerciseVariantTranslation`, `ExerciseImage` entfernen; `Exercise.description String @default("") @db.Text`. Ablauf: Agent `npm run db:init` und `npm run db:plan`, legt den Plan im Bericht vor; `db:apply` auf der Entwicklungs-DB führt der Owner aus. Tests nutzen `db:reset:test`.

**App: SQLite-Migration v2**
```
exercises (id TEXT PK, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL, equipment TEXT,
  videoUrl TEXT, recommendedRestSeconds INTEGER, isSystem INTEGER NOT NULL, isFavorite INTEGER NOT NULL,
  forkedFromId TEXT, createdById INTEGER, updatedAt TEXT NOT NULL)
exerciseMuscleGroups (exerciseId TEXT NOT NULL, muscleGroup TEXT NOT NULL, PRIMARY KEY (exerciseId, muscleGroup))
```

**App: Domänen-Modul `app/src/exercises/exerciseStore.js`**
- Lesen: `listExercises()` → alle Übungen mit `muscleGroups`, sortiert per `Intl.Collator` der App-Sprache; `getExercise(id)`; `failedExerciseIds()` (Entitäten mit `failed`-Eintrag).
- Filtern und Suchen in der Seite auf der geladenen Liste (Name enthält, Muskelgruppen/Ausrüstung/Kategorie: ODER in der Gruppe, UND zwischen Gruppen; Favoriten; Eigene).
- Schreiben (lokal zuerst, dann `enqueue`, Datensatz-Objekt direkt mutieren):
  - `createExercise(fields)` → UUID, Zeile + Muskelgruppen in einer Transaktion, Kind `exerciseCreate` mit vollem Body, gibt den Datensatz zurück.
  - `copyExercise(exercise)` → `createExercise` mit allen Feldern und `forkedFromId`.
  - `patchExercise(exercise, fields)` → Kind `exercisePatch`.
  - `deleteExercise(exercise)` → Zeilen löschen, Kind `exerciseDelete` mit `{ name }` (nur für die Beschriftung).
  - `setFavorite(exercise, isFavorite)` → Kind `exerciseFavoritePatch { isFavorite }`.
- Sender: `exerciseCreate` → `POST`; `exercisePatch` → `PATCH`; `exerciseDelete` → `DELETE` (`404` gilt als erledigt, die Übung ist ohnehin weg); `exerciseFavoritePatch` → `PUT /favorite`. Create/Patch speichern die Antwort in die Zeile.
- Pull `registerPull('exercises')`: Snapshot laden, Tabellen in einer Transaktion ersetzen, Zeilen von `entityIdsWithOutbox(['exerciseCreate', 'exercisePatch', 'exerciseDelete', 'exerciseFavoritePatch'])` unangetastet lassen (auch nicht wieder einfügen).
- Beschriftungen: `registerEntryLabel(kind, entry => ({ title, action }))` für die vier Kinds (Titel = Name aus der lokalen Zeile bzw. `payload.name`).
- Import aus `main.js`. Sprachwechsel im Profil ruft danach `syncNow()` (#6).

**App: nicht übertragene Einträge (`app/src/outbox/`)**
- `entryLabels.js`: `registerEntryLabel(kind, fn)`, `labelEntry(entry)`.
- `unsentEntries.js`: reaktiver Zähler `failedCount` (neu geladen nach jedem Sync-Lauf und nach `retryEntries`/`discardEntries`), `loadFailedEntries()`.
- Fehlertext je Eintrag aus `errorStatus` und Code-Zuordnung: `409` → „Die Übung wird in einem Trainingsplan verwendet.“ (`EXERCISE_IN_USE`) bzw. allgemein, `422` → „Die Eingaben wurden abgelehnt.“, `403` → „Dafür fehlt Dir die Berechtigung.“, `404` → „Der Eintrag existiert nicht mehr.“, `null` → „Die Änderung konnte nicht verarbeitet werden.“ Dafür speichert die Outbox zusätzlich `errorCode` (Spalte in Migration v2) aus `error.response.data.code`.

**Kit (neu oder erweitert)**
- `UiMuscleMap` (`tracker/`): Props **`labels`** (12 Schlüssel → Text), **`ariaLabel`**, `values` (Schlüssel → Zahl, Intensität = Wert/Max, stufenlos mit Glow), `selected`, `interactive`, `showLegend`, `legendUnitLabel`; Event `select(key)`; Vorder- und Rückansicht nebeneinander (Mockup UI-06 V1).
- `UiListRow`: Prop `description` (zweite Zeile), Slot `start` bleibt Icon; Badges im Slot `end`/neben dem Label per Slot `badge`.
- `UiStatusBadge`: Prop `dot` (Standard `true`) für kompakte Badges ohne Punkt („Eigene“, „Nicht übertragen“ mit Punkt).
- `UiFieldRow` (`surfaces/`): Listenzeile mit `icon`, **`label`**, `value`, Chevron; öffnet ein `UiSheet` (**`sheetTitle`**, **`closeLabel`**) mit Standard-Slot für eine Kit-Eingabe; ohne `editable` reine Anzeige.
- `UiSelectField`: Prop `appearance: 'field' | 'row'` (Zeilen-Auslöser mit `icon` für die Detailseite); Commit-Regeln unverändert.
- `UiSideMenu`: Item-Feld `count`.
- Icons: `actions.favorite` (`mdi-star`), `actions.favoriteOutline` (`mdi-star-outline`), `actions.copy` (`mdi-content-copy`), `actions.external` (`mdi-open-in-new`), `actions.retry` (`mdi-refresh`), `actions.discard` (`mdi-undo`), `tracker.category` (`mdi-shape-outline`), `tracker.equipment`, `tracker.rest` (vorhandene prüfen, sonst ergänzen). Gruppe nach `icons.md`.

### UI-Anforderungen (aus den Mockups)

- **UI-01 Liste – Version 1**: `UiAppPage` „Übungen“, Untertitel „N von M Übungen“, Aktion „+“ (Anlege-Sheet). `UiSearchBar` mit Filter-Zähler, aktive Filter als `UiFilterChip` (inkl. „Favoriten“, „Eigene“). Eine `UiListGroup` mit `UiListRow` je Übung: Name, Beschreibungszeile „Muskelgruppen · Ausrüstung · Kategorie“, Stern als eigener `UiIconButton` (öffnet die Zeile nicht), Badge „Eigene“ (ohne Punkt) und bei fehlgeschlagenem Eintrag Badge „Nicht übertragen“ (negativ). Leerzustand `UiEmptyState` (keine Übungen / keine Treffer mit „Filter zurücksetzen“).
- **UI-02 Filter-Sheet** (ohne Mockup): `UiSheet` mit `UiChoiceChip`-Gruppen Muskelgruppe (12), Ausrüstung (8), Kategorie (4), `UiToggleInput` „Nur Favoriten“, „Nur eigene Übungen“; wirkt sofort, „Zurücksetzen“ im Footer.
- **UI-03/04 Detail – Version 2**: Kopf Zurück, Stern, bei System-Übung Kopieren-Symbol, bei eigener Übung `UiActionMenu` (Löschen → `UiConfirmDialog`). Titel = Name, Untertitel „Kategorie · Ausrüstung“ bzw. „Kopie von …“. Karte mit `UiMuscleMap` (Kopf, Badge „System-Übung“/„Eigene Übung“, Legende). Gruppe „Details“/„Allgemein“ mit Zeilen: System nur Anzeige (Kategorie, Ausrüstung, Pause); eigene Übung `UiFieldRow`/`UiSelectField appearance="row"`: Name (Text, Commit Blur/Enter), Kategorie (Einfachauswahl, sofort), Muskelgruppen (Mehrfachauswahl, beim Schließen), Ausrüstung (sofort, „Keine“ möglich), Pause (`UiNumberPickerSheet`, 0–600 s in 15-s-Schritten, Commit bei „Fertig“, Anzeige m:ss), Video-URL (Text). Gruppe „Ausführung“ mit nummerierten Zeilen (Zeilen der Beschreibung), bei eigener Übung „Bearbeiten“ öffnet Sheet mit `UiTextInput autogrow`. Zeile „Video ansehen“ (extern) nur mit URL. Kopieren legt lokal an und öffnet die Kopie.
- **UI-05 Anlege-Sheet** (ohne Mockup): `UiSheet` „Übung anlegen“ mit Name und Kategorie (Pflicht, Kit-Validierung), Aktion „Anlegen“ → Detailseite der neuen Übung.
- **UI-06 Muskel-Diagramm – Version 1**: anatomische Silhouetten vorne/hinten nebeneinander, stufenlose Mint-Intensität mit Glow, Legende (Punkte; im Plan als Balkenliste – Etappe 4), interaktiver Auswahlmodus (Etappe 6).
- **UI-07 Nicht übertragen – Version 2**: Ist mindestens ein Eintrag `failed`: Zähler am Menü-Knopf (`UiIconButton count`), Eintrag „Nicht übertragen“ mit Zähler im Seitenmenü, `UiNoticeBanner` (negativ) „N Änderungen nicht übertragen“ mit „Anzeigen“ oben auf der Übungsliste (wiederverwendbare App-Komponente `unsentNotice.vue` für spätere Domänen-Seiten), betroffene Übungen in der Liste mit Badge „Nicht übertragen“. Seite `/unsent` „Nicht übertragen“ (Zurück, ohne Pille): Hinweis „Verwerfen stellt den Serverstand wieder her“, `UiListGroup` je Domäne mit `UiListRow` (Icon der Aktion, Titel, Beschreibung „Aktion“ + Grund), `UiActionMenu` „Erneut senden“ / „Verwerfen“ (negativ), unten „Alle erneut senden“. Leer: `UiEmptyState` „Alles übertragen“.

### Arbeitspakete

Alle Pakete lesen vorab `AGENTS.md`, `PROJECT-SPECIFIC.md` und diesen Plan.

#### WP1 – Backend
- Subagent A, Welle 1.
- Write-Scope: `srv/**`, `test/**`, `prisma/schema.prisma`, `.eslintrc.gate.js`.
- Inhalt: Contract „Endpunkte“, „Validierung“, „Schema“; `EXERCISE_IN_USE`; `toExerciseRecord`; Seed/Data-Generator ohne Varianten/Bilder; Entfernungen; Integrationstests (Snapshot-Sichtbarkeit inkl. fremder Übung, Übersetzung de/en, Create 201/200/409/422, Patch 403/404, Delete 204/409/403/404, Favorit idempotent/404, UUID-Validierung); Provider-Tests mit Matchern für Snapshot, Create, Patch, Favorit, Delete-Fehler; `npm run db:plan` und Plan im Bericht.
- Detail Instructions: `crud-operations.md`, `srv-tests-guidance.md`, `db-model-guidance.md`.
- Abnahme: `npm run test:ci`, `npm run test:provider`, `npm run lint` grün; `exercises.js` < 500 Zeilen, Ausnahme entfernt.

#### WP2 – Kit
- Subagent B, Welle 1.
- Write-Scope: `ui-kit/**`.
- Inhalt: `UiMuscleMap`, `UiListRow description`/`badge`, `UiStatusBadge dot`, `UiFieldRow`, `UiSelectField appearance`, `UiSideMenu count`, Icons; Specs, Playground-Abschnitte, `component-map.md`, `icons.md`, `index.md`.
- Vorlage: Mockups UI-06 V1 und UI-03 V2 (HTML in `.ai/features/etappe-3-uebungen/mockups/`).
- Abnahme: `npm run test:ui-kit` (Schwellen 95/90), `npm run lint`.

#### WP3 – App: Domäne Übungen und Outbox-Erweiterung
- Subagent C, Welle 2 (nach WP1; Fixtures vom lokalen Server).
- Write-Scope: `app/src/offline/**`, `app/src/exercises/**`, `app/src/outbox/**`, `app/src/main.js`, `app/tests/offline/**`, `app/tests/exercises/**`, `app/tests/outbox/**`, `app/tests/fixtures/**`, `app/tests/setup/handlers/**`.
- Inhalt: Migration v2 (Tabellen + `outbox.errorCode`), `outbox.js` speichert `errorCode`; Store, Sender, Pull, Labels; `entryLabels.js`, `unsentEntries.js`; MSW-Handler und Fixtures; Specs (Pull behält Outbox-Zeilen, Create/Patch/Delete/Favorit lokal + Outbox, Sender-Antworten, Delete-404 erledigt, Sortierung, Muskelgruppen ersetzen, `failedCount`).
- Abnahme: `npm run test:frontend` grün, Abdeckung `src/offline/**` ≥ 90 %.

#### WP4 – App: Seiten Übungen
- Subagent D, Welle 3 (nach WP2, WP3).
- Write-Scope: `app/src/pages/exercisesPage.vue`, `app/src/pages/exerciseDetailPage.vue`, `app/src/components/exercises/**`, `app/src/router.js`, `app/src/i18n/**` (Abschnitte `exercises`, `muscleGroups`, `equipment`, `categories`, `errors.EXERCISE_IN_USE`), `app/src/pages/profilePage.vue` (nur `syncNow` nach Sprachwechsel), `app/tests/pages/exercise*`, `app/tests/components/exercises/**`.
- Inhalt: UI-01, UI-02, UI-03/04, UI-05 nach „UI-Anforderungen“; Routen `/exercises`, `/exercises/:id`; Platzhalter für `exercises` entfällt.
- Detail Instructions: `vue-guidance.md`, `app-guidance.md`, `frontend-tests-guidance.md`, `ui-kit/ai-instructions/{index,component-map,saving,icons,design-tokens}.md`.
- Abnahme: Specs je Komponente (Erfolg, leer, Fehler), Lint grün.

#### WP5 – App: Nicht übertragen
- Subagent E, Welle 3 (nach WP2, WP3; parallel zu WP4, disjunkte Dateien).
- Write-Scope: `app/src/pages/unsentEntriesPage.vue`, `app/src/components/unsentNotice.vue`, `app/src/appRoot.vue`, `app/src/router.js` (nur Route `/unsent`; Absprache: WP4 ändert `router.js` zuerst, WP5 danach), `app/src/i18n/**` (Abschnitt `unsent`), `app/tests/pages/unsent*`, `app/tests/components/unsentNotice*`, `app/tests/appRoot*`.
- Inhalt: UI-07 nach „UI-Anforderungen“; `unsentNotice` wird in `exercisesPage.vue` durch WP4 eingebunden (Props: keine; liest `failedCount`).
- Abnahme: Specs (Zähler, Erneut senden, Verwerfen, Alle erneut senden, leer), Lint grün.

#### WP6 – Doku und Roadmap
- Subagent F, nach WP3–WP5.
- Write-Scope: `.ai/detail-instructions/app-guidance.md` (Domänen-Modul, Labels, nicht übertragen, `errorCode`), `.ai/detail-instructions/crud-operations.md` (Delete-404 in Sendern, `PUT`-Zustände wie Favorit), `docs/migration-roadmap.md`, dieser Plan (Umsetzungsstand).

#### Ablauf
1. Welle 1 parallel: WP1, WP2.
2. Welle 2: WP3.
3. Welle 3 parallel: WP4, WP5 (Router-Reihenfolge beachten).
4. WP6.
5. Verification Agent: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run build:mobile`; App im iOS-Simulator gegen den lokalen Server: Liste, Suche, Filter, Anlegen, Bearbeiten, Kopieren, Favorit, Löschen, offline ändern und wieder online, Löschen einer in einem Plan verwendeten Übung → „Nicht übertragen“ → Verwerfen.
6. Review Agent (Plan-Treue), PR Review (`pr-review-orchestrated`), Findings Validation, Fixes, Final Verification – wie Etappe 2.
7. Roadmap: Status Etappe 3 und neue Entscheidungen.

Voraussetzung für Schritt 5: Owner hat `npm run db:apply` auf der Entwicklungs-DB nach Prüfung des Plans aus WP1 ausgeführt (Needs Decision, falls offen).

### Applicable Guidance

`PROJECT-SPECIFIC.md`, `.ai/detail-instructions/{app-guidance,vue-guidance,crud-operations,frontend-tests-guidance,srv-tests-guidance,db-model-guidance}.md`, `ui-kit/ai-instructions/{index,component-map,saving,validation,icons,design-tokens}.md`.

## Definition of Done

- In-Scope → Pakete: Bestandsaufnahme → dieser Plan; Snapshot, Create idempotent, Favorit, Delete-Regel, Entfernungen, Schema → WP1; Muskel-Diagramm und Kit-Erweiterungen → WP2; Migration v2, Store, `registerPull`, `registerSender` → WP3; Seiten Liste/Detail/Anlegen/Filter → WP4; nicht übertragene Einträge → WP3 + WP5; Doku/Roadmap → WP6.
- UI: UI-01 V1, UI-03 V2, UI-06 V1, UI-07 V2 umgesetzt; UI-02 und UI-05 nach den Anforderungen oben.
- Annahmen #6–#24 im Register sind dem Owner vor der Freigabe gezeigt.
- Tests: Backend-Integration (WP1), Provider (Snapshot, Create, Patch, Favorit, Delete-Fehler), Kit-Specs (alle neuen/erweiterten Bausteine), App-Specs (Migration, Store, Sender, Pull, Seiten, nicht übertragen).
- Befehle: `npm run lint`, `npm run test:ci`, `npm run test:provider`, `npm run test:ui-kit`, `npm run test:frontend:coverage`, `npm run build:mobile`, Simulator-Durchlauf.
- Unverändert: Notiz-Endpunkte, Plan-, Workout- und Statistik-Endpunkte und ihr Verhalten, Produktions-Auth, `frontend/`-Quellen.

## Umsetzungsstand

- WP1 Backend: erledigt. Snapshot, idempotentes Create mit `UUID`-Validierung, Patch, Delete mit `409 EXERCISE_IN_USE`, `PUT /favorite`; Varianten, Bilder und alte Endpunkte entfernt, `max-lines`-Ausnahme für `exercises.js` entfällt; Integrations- und Provider-Tests.
- WP2 Kit: erledigt. `UiMuscleMap`, `UiFieldRow`, `UiListRow description`/`badge`, `UiStatusBadge dot`, `UiSelectField appearance="row"`, `UiSideMenu count`, Icons; Specs, Playground, Doku.
- WP3 App-Domäne: erledigt. Migration v2 (`exercises`, `exerciseMuscleGroups`, `outbox.errorCode`), `exerciseStore.js` mit Sendern, Pull und Labels, `entryLabels.js`, `unsentEntries.js`; Specs und Fixtures.
- WP4 Seiten Übungen: erledigt. Liste mit Suche, Filter-Sheet und Anlege-Sheet, Detail für System- und eigene Übungen mit Autosave, Kopieren, Favorit, Löschen.
- WP5 Nicht übertragen: erledigt. Seite `/unsent`, `unsentNotice.vue`, Zähler am Menü-Knopf und im Seitenmenü.
- WP6 Doku: erledigt. `app-guidance.md` (Domänen-Modul, Kinds, Labels, nicht übertragen, Migration v2), `crud-operations.md` (`UUID`, `PUT`-Zustände, Domänencode bei 409), `srv-tests-guidance.md`, Roadmap.
- Review-Fixes: Gruppen A–E umgesetzt (2026-12-07); F-29 entschieden: Interaktiv-Modus bleibt (Teil des freigegebenen Mockups UI-06 V1), F-6 behoben.

Abweichungen vom Plan:
- Backend: `409 CONFLICT` beim Create nur bei einer fremden UUID; System-Übungen haben keine UUID als `id`, eine solche `id` endet daher in `422 fieldErrors.id`.
- `UiMuscleMap legendUnitLabel` entfällt bis Etappe 4 (Balken-Legende im Plan).
- `UiListRow` zusätzlich mit `clickable` und `note`.
- Die Pause-Zeile der Detailseite ist eine `UiListRow` (öffnet `UiNumberPickerSheet`).
- Zurück-Knopf über den neuen `UiAppPage`-Slot `start`.
- Hervorhebung der Pille über `meta.section` der Route (z. B. `/exercises/:id` → Übungen).

## Findings (Review Etappe 3)

Basis: unkommittierter Stand auf `etappe-0` (2026-12-07), nur Etappe 3, rein lesend (`pr-review-orchestrated`: Backend, Offline/Domäne, App-UI, Kit, Target State). Keine Tests/Lint ausgeführt (liefen parallel). Keine Blocker. Backend-Contract, Sichtbarkeit, Idempotenz, Entfernungen, Pull-Schutz für Outbox-Entitäten, Create→Patch→Delete, Delete-404, Autosave-Commit-Zeitpunkte, Kit-Regeln (keine Rohfarben, kein App-CSS), Fehlertexte aus Codes und Du-Form geprüft und in Ordnung, soweit unten nicht anders vermerkt.

| ID | Kritikalität | Kategorie | Datei:Zeile | Beschreibung | Empfehlung |
|---|---|---|---|---|---|
| F-1 | high | Bugs | `app/src/pages/exerciseDetailPage.vue:159-162` | Watch auf `lastSyncedAt` ersetzt `exercise.value` durch ein frisches DB-Objekt. Jeder Commit startet über `enqueue` einen Sync; endet er, während ein Sheet offen ist, gehen ungespeicherte Eingaben verloren (Text) bzw. die gewählten Muskelgruppen springen zurück (`valueAtOpen`-Vergleich gegen neues Array). Kein Spec deckt den Reload ab. | Während dirty Feldern/offenem Sheet nicht ersetzen oder nur nicht-dirty Felder in place übernehmen und Löschung erkennen; Spec: offenes Sheet → `syncNow()` → Eingabe bleibt. |
| F-2 | medium | Bugs | `app/src/exercises/exerciseStore.js:130-139` | `storeResponse` schreibt die volle Create-/Patch-Antwort in die Zeile, auch wenn für die Entität noch spätere Outbox-Einträge warten. Offline angelegt + umbenannt + Favorit, dann Create ok und Patch 5xx: lokaler Name/Favorit fallen auf den Create-Stand zurück, der Pull lässt die Zeile so (device wins verletzt, bis zum Retry). Ungetestet. | Antwort nur speichern, wenn kein weiterer Outbox-Eintrag der Entität existiert (`WHERE NOT EXISTS (SELECT 1 FROM outbox WHERE entityId = ? AND id != ?)`), sonst höchstens `updatedAt`; Spec ergänzen. |
| F-3 | medium | Usability | `app/src/components/exercises/exerciseFields.vue:40-47,159-163`; `ui-kit/src/components/surfaces/uiFieldRow.vue:12-21` | `UiFieldRow` reicht kein `beforeClose` an `UiSheet` durch (saving.md verlangt `commitBeforeLeave` als `before-close`). Leerer Name: `setValue` setzt `''` lokal, Sheet schließt trotzdem, Titel leer, danach blockiert `onBeforeRouteLeave` jede Navigation ohne Hinweis (kein `onBlocked`). Löschen in diesem Zustand + späteres Korrigieren legt die Zeile per `INSERT OR REPLACE` neu an → Patch 404 → „Nicht übertragen“. Kein Spec für Dirty Guard beim Verlassen. | Kit: Prop `beforeClose` durchreichen (Spec: Sheet bleibt bei `false` offen); App: `:before-close="dirtyGuard.commitBeforeLeave"`, `onBlocked` mit Hinweis; Specs über Router-Navigation. |
| F-4 | medium | Usability | `app/src/pages/unsentEntriesPage.vue:126-129` | „Alle erneut senden“ leert die Liste sofort nach `retryFailedEntries`; der Leerzustand sagt „Der Server hat alle Deine Änderungen übernommen.“, auch offline oder bei erneuter Ablehnung. Spec `unsentEntriesPage.spec.js:118-128` schreibt das fest. | Liste erst nach Sync-Ende neu laden (`isSyncing`-Watch) oder neutralen Zwischenzustand zeigen; Spec anpassen. |
| F-5 | medium | Usability | `app/src/components/exercises/exerciseFields.vue:91-108`; `app/src/pages/exerciseDetailPage.vue:181` | Video-URL ohne Regel: `youtube.com/watch?v=x` wird gespeichert und von `window.open` relativ zum App-Ursprung aufgelöst (öffnet kein Video); beliebige Schemata (z. B. `javascript:`) möglich. | http/https-Regel als Kit-Regel über `useFieldPatch`-`rules`, bzw. beim Öffnen normalisieren. |
| F-6 | medium | Bugs (a11y) | `ui-kit/src/components/tracker/uiMuscleMap.vue:21` (mit :40, :126-133) | `<svg aria-hidden="true">` immer gesetzt; im Modus `interactive` liegen fokussierbare `role="button"`-Muskeln darin → per Tab erreichbar, aber für Screenreader unsichtbar (aria-hidden-focus). Spec prüft nur Attribute am `<g>`. | `aria-hidden` nur ohne `interactive`; Spec ergänzen (oder Modus bis Etappe 6 entfernen, s. F-29). |
| F-7 | medium | Code Smells | `prisma/schema.prisma:145-176`; `app/src/components/exercises/exerciseOptions.js:2-4`; `app/src/i18n/de.js`/`en.js` (muscleGroups, equipment, categories); `ui-kit/src/components/tracker/muscleMapShapes.js` | Enum-Listen in sechs Kopien ohne Paritätsprüfung; Provider-Matcher prüft nur `isString` (`test/provider/matchers/exercises.js:15-17`). Neuer Prisma-Wert → fehlt in Filter/Auswahl, roher i18n-Schlüssel, stumme Muskelkarte. | App-Spec: jeder Wert aus `exerciseOptions` hat de/en-Schlüssel und Muskel-Shape; Provider-Matcher gegen `srv/constants/exercise-options.js` prüfen. |
| F-8 | medium | Code Smells | `app/src/i18n/de.js:78,205`, `en.js:78,205`; `app/src/outbox/unsentEntries.js:17` | `EXERCISE_IN_USE`-Text doppelt (`unsent.reasons.*` und `errors.*`), `errors.EXERCISE_IN_USE` wird nirgends gelesen; jeder neue Domänencode braucht vier Pflegestellen (Konstante, `reasonCodes`, zwei i18n-Abschnitte). | `failureTextKey` nutzt `te('errors.<CODE>')` wie `api/errorText.js`; `reasonCodes` und `unsent.reasons.EXERCISE_IN_USE` streichen; `app-guidance.md:127` anpassen. |
| F-9 | medium | Tests | `app/tests/exercises/exerciseStore.spec.js:248-260` | Zentrale Invariante „Pull behält Outbox-Entitäten“ nur für `exerciseFavoritePatch` und `exerciseDelete` (pending, per 503) belegt; ungesendetes Create (nicht im Snapshot), Patch und `failed`-Einträge fehlen. | `it.each` über alle vier Kinds plus einen `failed`-Fall (z. B. 422). |
| F-10 | low | Tests | `app/tests/exercises/exerciseStore.spec.js:30-34`; `app/tests/setup/handlers/exercises.js:33` | Workaround `syncWithoutPull`: Snapshot antwortet 503, damit der Lauf abbricht; Sender-Antworten werden so nur in einem fehlgeschlagenen Lauf belegt, nie im realen Ablauf Flush → Pull. | Zustandsbehafteter MSW-Handler (In-Memory-Liste für POST/PATCH/DELETE/PUT und Snapshot), Specs mit normalem `syncNow()`. |
| F-11 | low | Bugs | `app/src/outbox/unsentEntries.js:27-31`; `app/src/offline/outbox.js:47` | Merge eines Patches in einen `failed`-Eintrag setzt ihn auf `pending`; offline läuft kein Sync, `failedCount` bleibt alt → Banner/Zähler „1 nicht übertragen“, `/unsent` leer. | `refreshFailedCount` auch nach `enqueue` (Outbox-Change-Hook). |
| F-12 | low | Bugs | `app/src/exercises/exerciseStore.js:157-163`, `:90-91`, `:113-114`, `:130-134` | Nicht atomar: `keep`-Abfrage und `runStatements` im Pull, lokales Schreiben und `enqueue`, Existenzcheck und Schreiben in `storeResponse`. Ein Commit im Fenster kann vom Snapshot überschrieben (Create: gelöscht) bzw. eine gelöschte Zeile kurz wieder eingefügt werden. | `NOT IN (SELECT entityId FROM outbox WHERE kind IN (...))` im selben Statement-Set; `storeResponse` als ein Statement mit `WHERE EXISTS`. |
| F-13 | low | Bugs | `srv/routes/exercises.js:7-26`; `srv/server/input-validation.js:165` | Validator lässt `null` für nicht-required Felder durch: `POST {…, description: null}` (seit `description` optional) und `PATCH {name: null}` laufen in Prisma NOT NULL → 500 statt 422. App sendet `''`, nicht betroffen. | Nicht-nullbare Felder an der Grenze ablehnen; Integrationstest `description: null` → 422. |
| F-14 | low | Bugs | `srv/services/exercises.js:65-90` | Create = `findUnique` + `create`; zwei parallele POSTs gleicher `id` (Client-Timeout 15 s + Outbox-Resend) → P2002 → 500 (Outbox heilt per Retry). | P2002 abfangen und 200 (eigener Datensatz) bzw. 409 liefern. |
| F-15 | low | Security | `srv/services/plans.js:383` (Bestand) mit `srv/services/exercises.js:156` | `addExercise` prüft nur Existenz, nicht Sichtbarkeit; mit bekannter UUID kann Nutzer B eine fremde Übung in seinen Plan legen und sieht Name/Beschreibung; neu durch Etappe 3: A kann sie dann wegen `409 EXERCISE_IN_USE` nicht mehr löschen. | In Etappe 4 `visibleWhere` in `addExercise`; bis dahin in der Roadmap als bekannte Lücke vermerken. |
| F-16 | low | Usability | `app/src/components/exercises/exerciseCreateSheet.vue:67-78`; `app/src/pages/exerciseDetailPage.vue:171-174` | Anlegen/Kopieren ohne Sperre: Doppeltipp erzeugt zwei UUIDs, zwei Datensätze, zwei Creates. | `loading`/`disable` am Knopf während des Speicherns. |
| F-17 | low | Code Style | `app/src/components/exercises/exerciseList.vue:59-61` | Komponente navigiert selbst (`useRouter().push`), entgegen `vue-guidance.md:99` („unaware of routing“). | `UiListRow :to` nutzen oder `open`-Event an die Seite. |
| F-18 | low | Bugs | `app/src/components/exercises/exerciseFields.vue:42` vs. `exerciseCreateSheet.vue:73` | Name wird beim Anlegen getrimmt, beim Bearbeiten nicht (Sortierung/Suche). | Beim Commit trimmen. |
| F-19 | low | Usability | `app/src/pages/exerciseDetailPage.vue:169,178` | Zurück/Löschen per `router.push('/exercises')` baut Historie Liste → Detail → Liste auf; Android-Zurück nach Löschen landet auf „Übung nicht gefunden“. | `router.replace` nach Löschen, `back`/`replace` für Zurück. |
| F-20 | low | Code Smells | `app/src/components/exercises/exerciseFields.vue:160`; `exerciseExecution.vue:74` | `code => t(\`errors.${code ?? 'generic'}\`)` doppelt, ohne `te`-Fallback wie `api/errorText.js`; Servercodes kommen hier nie an (Patch ist lokal). | `() => t('errors.generic')` oder gemeinsame Funktion neben `errorText.js`. |
| F-21 | low | Code Smells | `ui-kit/src/components/surfaces/uiFieldRow.vue:42-60` | Zwei Schließwege: `v-model:open` (Prop, gespiegeltes `sheetOpen`, `watch`) und Slot-Prop `close`; App nutzt nur `close`, `open` nur Playground/Spec. | `open`/`update:open`/`watch` entfernen, Playground und Spec auf den Slot umstellen. |
| F-22 | low | Bugs | `ui-kit/src/components/navigation/uiSelectField.vue:1-93` | Auch `appearance="field"` rendert jetzt zwei Root-Knoten; `class`/`style`/`aria-*` fallen nicht mehr durch (Vue-Warnung). Heute ohne Konsument (latent). | Im Modus `field` Sheet wieder im Frame oder `$attrs` gezielt binden. |
| F-23 | low | Code Smells | `ui-kit/src/components/navigation/uiSideMenu.vue:187-196` vs. `actions/uiIconButton.vue:75-83` | Zähler-CSS kopiert („Same counter as UiIconButton“) und schon abgewichen (Höhe, Padding, Schriftgröße). | Werte angleichen, gemeinsame Kit-Klasse. |
| F-24 | low | Usability (a11y) | `ui-kit/src/components/navigation/uiSelectField.vue:2-25`; `ui-kit/ai-instructions/component-map.md` | Row-Variante: Fehler ohne `aria-invalid`, `disable` ohne sichtbare Kennzeichnung/`aria-disabled`; Doku sagt `pending` nur bei multiple, Row zeigt es auch bei single. | `aria-invalid`, sichtbares `disable`, Doku korrigieren. |
| F-25 | low | Code Smells | `app/src/pages/unsentEntriesPage.vue:76-84`; `app/src/outbox/entryLabels.js:3-5` | Generische Seite leitet Icons per Kind-Suffix ab (`'FavoritePatch'` hart codiert, `find(...)[1]` wirft bei unbekanntem Suffix). | Labeler liefert `icon` mit; `actionIcons` in der Seite entfernen. |
| F-26 | low | Code Smells | `app/src/exercises/exerciseStore.js:22,76-83,96-104` | Feldliste dreifach (`createFields`, Defaults, `copyExercise`); neues Feld geht beim Kopieren still verloren. | `createPayload(exercise)` aus `createFields` ableiten und in `enqueue` und `copyExercise` nutzen. |
| F-27 | low | Code Smells | `app/src/exercises/exerciseStore.js:23`; `app/src/offline/outbox.js:31` | `placeholders`-Helper identisch doppelt; Store ist Referenz für Folgedomänen. | Einmal aus `offline/database.js` exportieren. |
| F-28 | low | Code Smells | `app/src/exercises/exerciseStore.js:167-173` | Labeler fragt die Outbox-Tabelle mit rohem SQL (`json_extract(payload…)`, `seq`) ab; Schema-Kopplung, die sich in Folgedomänen fortpflanzt. | Name über `listEntries()` bestimmen oder kleine Funktion in `offline/outbox.js`. |
| F-29 | low | Code Smells | `ui-kit/src/components/tracker/uiMuscleMap.vue:95-101,122-140` | Interaktiv-Modus (`selected`, `interactive`, `select`) ohne Verbraucher (erst Etappe 6), während `legendUnitLabel` bis zum Verbraucher verschoben wurde (#12 nur „assumed“). | Owner-Entscheidung; konsistent wäre Einführung mit dem Verbraucher. |
| F-30 | low | Code Smells | `AGENTS.md:70` vs. `.eslintrc.gate.js:34-35` | AGENTS.md nennt noch die entfernte `max-lines`-Ausnahme für `exercises.js`. | Zeile auf `workouts.js`/`plans.js` und Etappe 4–5 kürzen. |
| F-31 | low | Tests | `test/integration/exercises.js:197-235` | `isFavorite` je Nutzer ungetestet: nur admin setzt Favoriten; fiele der `userId`-Filter weg (`srv/services/exercises.js:20-23`), bliebe alles grün. | Als `standard` Snapshot laden und `isFavorite=false` für die von admin favorisierte Übung prüfen. |
| F-32 | low | Tests | `test/integration/exercises.js:86-89`; `test/provider/exercises.js:80-81` | `systemExercise`/`createdExerciseId` werden in einem `it` gesetzt und von späteren Blöcken genutzt (Reihenfolgekopplung, `.only` bricht); Provider-Setup (`POST /plans`, `/plans/:id/exercises`) ungeprüft. | Im `before` bestimmen; Setup-Status mit `expect(...).to.equal(201)` absichern. |
| F-33 | low | Tests | `app/tests/exercises/exerciseStore.spec.js:285-289`; `app/tests/offline/database.spec.js:22-33`; `ui-kit/tests/components/navigation/uiSideMenu.spec.js` | Test „labels a create with its name“ prüft `title` nicht; Migration v1 → v2 mit vorhandenen Outbox-Zeilen unbelegt; `count: 0` blendet Zähler aus – ungetestet. | `title` (nach `deleteExercise`, COALESCE-Pfad) prüfen; Spec mit `user_version = 1`; Fall `count: 0`. |

Residualrisiken: doppelte `muscleGroups` vom Server würden den PK von `exerciseMuscleGroups` verletzen und jeden Pull scheitern lassen (nur über Nicht-App-Clients); Notiz-Endpunkte prüfen nur Existenz, nicht Sichtbarkeit (Bestand, Etappe 5); `forkedFrom`-`onDelete` in der DB und `window.open` in Capacitor nicht verifiziert; `docs/modul-1-uebungen.md` beschreibt noch Varianten/Bilder/Fork. Review in einem Zyklus konvergiert (Gap-Check ohne neue High/Medium); Laufzeit (Tests, Lint, Coverage) nicht geprüft.

### Validierung

Basis: Code-Stand 2026-12-07, adversarial gegen den Code geprüft (rein lesend, ohne Tests). Maßstab: `AGENTS.md`, `.ai/detail-instructions/*`, `ui-kit/ai-instructions/*`. R-1 bis R-4 = Residualrisiken oben.

| ID | Status | Begründung (kurz) | Fix (konkret, minimal) | Gruppe |
|---|---|---|---|---|
| F-1 | valid | Bestätigt: `watch([() => props.id, lastSyncedAt])` ersetzt `exercise.value`; `setValue` hat die Eingabe nur am alten Objekt gesetzt, `bind()` liest danach den DB-Stand. Jeder Commit startet per `enqueue` einen Sync, dessen Ende ein gerade geöffnetes Sheet trifft (Text weg, Mehrfachauswahl springt zurück). | `lastSyncedAt` lädt nur neu, solange `exercise.value == null` (Deep Link vor dem ersten Pull); sonst bleibt das Objekt (Gerät gewinnt, die Seite lädt beim Öffnen ohnehin frisch, kein keep-alive). Spec: Sheet offen, Eingabe, `lastSyncedAt` ändern → Eingabe bleibt. | D |
| F-2 | valid | Bestätigt: `storeResponse` prüft nur die Existenz der Zeile; wartet ein weiterer Eintrag der Entität (offline Create + Patch/Favorit) oder wurde ein Patch während des Sendens gemergt, setzt die Antwort Name/Favorit zurück, der Pull lässt die Zeile so. `app-guidance.md:79` verlangt das Speichern der Antwort, daher Guard statt Entfernen. | `storeResponse(entry, record)` schreibt nur, wenn außer dem gesendeten Eintrag mit unveränderter `payload` kein Outbox-Eintrag der Entität existiert (`NOT EXISTS (SELECT 1 FROM outbox WHERE entityId = ? AND NOT (id = ? AND payload = ?))` in der Prüfabfrage); dasselbe für den Favoriten-Sender. Spec: Create ok + Patch 503 → lokaler Name bleibt. | C |
| F-3 | valid | Bestätigt: `UiFieldRow` hat kein `beforeClose`, Slot-`close` schließt bei `@commit` auch bei Regelfehler; leerer Name → Titel leer, Fehltext im geschlossenen Sheet, `onBeforeRouteLeave` blockiert still jede Navigation (auch nach Löschen). | Kit: Prop `beforeClose` an `UiSheet` durchreichen, Slot-`close` läuft über denselben Guard (Spec: bleibt bei `false` offen). App: `:before-close="dirtyGuard.commitBeforeLeave"` an den `UiFieldRow`s; Spec: leerer Name → Sheet bleibt offen. | B, D |
| F-4 | valid | Bestätigt: nach „Alle erneut senden“ sind die Einträge `pending`, die Seite zeigt sofort „Der Server hat alle Deine Änderungen übernommen.“ – offline falsch; `isSyncing`-Watch lädt danach korrekt nach. | Nur Text: Leerzustand neutral formulieren (de/en, z. B. „Nichts abgelehnt“ / „Hier erscheinen Änderungen, die der Server abgelehnt hat.“); Spec-Text anpassen. | D |
| F-5 | valid | Bestätigt: keine Regel, `window.open('youtube.com/…')` löst relativ zum App-Ursprung auf. `javascript:` betrifft nur eigene Daten (kein Fremd-Risiko), daher Usability. | Kit: `rules.url(message)` (http/https, leer erlaubt über `optional`) in `ui-kit/src/validation.js` + Spec + `validation.md`. App: Regel für `videoUrl` in `exerciseFields.vue`, Text de/en. | B, D |
| F-6 | valid | Bestätigt (`aria-hidden="true"` am `<svg>` mit fokussierbaren `role="button"`), aber nur im Modus `interactive`, der heute keinen Verbraucher hat. | Abhängig von F-29: bei Entfernen des Modus entfällt F-6; sonst `:aria-hidden="interactive ? undefined : 'true'"` + Spec. | B |
| F-7 | valid | Server-Seite ist schon eine Quelle (`exercise-options.js` aus Prisma-Enums); Lücke sind App-Kopien und der Matcher (`isString`). Abgestuft auf low. | Provider-Matcher prüft `category`/`equipment`/`muscleGroups` gegen `srv/constants/exercise-options.js`; ein App-Spec: jeder Wert aus `exerciseOptions.js` hat de/en-Schlüssel und Muskel-Shape. | A, D |
| F-8 | valid | Bestätigt: `errors.EXERCISE_IN_USE` (de/en) wird nirgends gelesen; der Grundtext kommt aus `unsent.reasons`. Umstellen auf `errors.*` würde 422/404-Texte ändern. | Nur `errors.EXERCISE_IN_USE` in `de.js`/`en.js` streichen; `reasonCodes` bleibt. | D |
| F-9 | valid | Bestätigt: Pull-Spec deckt nur Favorit und Delete (pending) ab; ungesendetes Create, Patch und `failed` fehlen. | `it.each` über die vier Kinds (503) plus ein `failed`-Fall (422) in `exerciseStore.spec.js`. | C |
| F-10 | rejected | Sender-Antworten sind belegt; ein zustandsbehafteter MSW-Server ist mehr Testinfrastruktur als Nutzen (Simplicity). | – | – |
| F-11 | valid | Bestätigt: Merge in einen `failed`-Eintrag setzt `pending`, offline läuft kein Sync, `failedCount` bleibt stehen (Banner/Zähler ≠ `/unsent`). | `onOutboxChange` hält mehrere Listener (Set); `unsentEntries.js` registriert `refreshFailedCount`, dadurch entfallen die manuellen Refreshes in `retryFailedEntries`/`discardFailedEntries`. Spec: failed + Patch offline → `failedCount` 0. | C |
| F-12 | rejected | Fenster liegt zwischen zwei SQLite-Aufrufen (ms); jede Lücke heilt mit dem nächsten Lauf, den das `enqueue` selbst auslöst. Atomare Statements würden den `registerPull`-Vertrag ändern. Der `storeResponse`-Teil ist durch F-2 abgedeckt. | – | – |
| F-13 | valid | Bestätigt: `validatePayloadField` lässt `null` für nicht-required Felder durch → `PATCH {name: null}`/`POST {description: null}` laufen in Prisma NOT NULL → 500 statt 422 (Systemgrenze). | Feld-Option `notNull: true` im Validator (`null` → `INVALID_TYPE`), gesetzt für `name`, `description`, `category`, `muscleGroups` in `srv/routes/exercises.js`; Integrationstests `PATCH name: null` und `POST description: null` → 422. | A |
| F-14 | rejected | Der Client sendet seriell; Parallelität nur bei > 15 s Serverlaufzeit, und die Outbox heilt per 5xx-Retry (dann 200 idempotent). Zusätzlicher Fehlerpfad lohnt nicht. | – | – |
| F-15 | valid | Bestandslücke in `plans.js` (Etappe 4); durch `EXERCISE_IN_USE` neu spürbar. Code-Fix gehört in Etappe 4. | Nur Doku: in `docs/migration-roadmap.md` bei Etappe 4 vermerken („`addExercise` prüft Sichtbarkeit über `visibleWhere`“). | E |
| F-16 | valid | Bestätigt: `create`/`copy` sind async ohne Sperre, Doppeltipp erzeugt zwei UUIDs. | `exerciseCreateSheet`: `saving`-Ref, `:loading="saving"` am `UiActionButton`; Detail-`copy`: gleiche Ref, zweiter Aufruf kehrt sofort zurück. | D |
| F-17 | valid | Bestätigt: `exerciseList.vue` nutzt `useRouter().push`, widerspricht `vue-guidance.md` („unaware of routing“); `UiListRow` hat `to`. | `:to="\`/exercises/${exercise.id}\`"` am `UiListRow`, `useRouter`/`open` entfernen; Spec anpassen. | D |
| F-18 | rejected | Kosmetisch; Trimmen im Patch bricht den Signaturvergleich in `useFieldPatch` (Feld bliebe dirty). Aufwand > Nutzen. | – | – |
| F-19 | valid | Bestätigt: `router.push('/exercises')` nach Löschen → Android-Zurück landet auf „Übung nicht gefunden“. | Löschen und Leerzustand: `router.replace('/exercises')`; Zurück-Knopf: `router.back()` (wie `/unsent`). Spec anpassen. | D |
| F-20 | valid | Bestätigt: Patch ist lokal, Fehler sind nur SQLite-Fehler; ein `error.code` (String) ergäbe einen rohen i18n-Schlüssel. | `errorText: () => t('errors.generic')` in `exerciseFields.vue` und `exerciseExecution.vue`. | D |
| F-21 | valid | Bestätigt: `open`/`update:open`/`watch` nur von Playground/Spec genutzt; App schließt über Slot-`close`. Zusammen mit F-3 umsetzen. | `open`-Prop, Emit und `watch` entfernen; Playground, Spec und `component-map.md` auf Slot-`close` umstellen. | B |
| F-22 | valid | Bestätigt: Regression aus Etappe 3 (Sheet lag vorher im `UiFieldFrame`), `field` hat jetzt zwei Wurzeln; heute ohne Attribut-Konsument, Fix aber zwei Zeilen. | `inheritAttrs: false` und `v-bind="$attrs"` an `ui-list-row` bzw. `ui-field-frame`. | B |
| F-23 | rejected | Seitenmenü-Zeile und Icon-Badge sind verschiedene Kontexte, abweichende Größen sind vertretbar; gemeinsame Klasse wäre neue Abstraktion. | – | – |
| F-24 | valid | Nur der Doku-Teil trifft: `component-map.md` nennt `-pending (multiple only)`, die Row zeigt den Spinner auch bei single. `disable` an der Row ohne Verbraucher, Fehler ist sichtbar (rote Zeile) → a11y-Teil rejected. | `component-map.md` korrigieren (`-pending` auch Row/single). | B |
| F-25 | valid | Bestätigt: generische Seite kennt `'FavoritePatch'` (domänenspezifisch). | Labeler liefert `icon` (`registerEntryLabel` → `{ domain, title, action, icon }`, in `exerciseStore.js` je Kind); `actionIcons`/`actionIcon` in `unsentEntriesPage.vue` entfernen, `:icon="entry.icon"`. | C, D |
| F-26 | valid | Bestätigt; `createExercise` überschreibt `id`, `isSystem`, `isFavorite`, `createdById`, `updatedAt` ohnehin. | `copyExercise = exercise => createExercise({ ...exercise, forkedFromId: exercise.id })`. | C |
| F-27 | valid | Bestätigt, identischer Helper in Store und Outbox. | `placeholders` aus `offline/database.js` exportieren und in beiden importieren. | C |
| F-28 | valid | Bestätigt: Labeler koppelt an Outbox-Schema (`json_extract`, `seq`); Store ist Vorlage für Folgedomänen. | Titel = Name der Zeile, sonst `payload.name` des letzten Eintrags der Entität aus `listEntries()`. | C |
| F-29 | needs owner | Interaktiv-Modus (`selected`, `interactive`, `select`) hat bis Etappe 6 keinen Verbraucher, war aber als Annahme #12 freigegeben; `legendUnitLabel` wurde bereits verschoben. | Empfehlung: entfernen (Spec, Playground, Doku), Einführung mit Etappe 6; erledigt F-6. | B |
| F-30 | valid | Bestätigt: `AGENTS.md:70` nennt noch `exercises.js`, `.eslintrc.gate.js` nicht mehr. | Satz auf `workouts.js` und `plans.js` „bis Etappe 4–5“ kürzen. | E |
| F-31 | valid | Bestätigt: nur admin setzt Favoriten; Wegfall des `userId`-Filters bliebe grün. | Snapshot als `standard` laden, `isFavorite = false` für die von admin favorisierte Übung prüfen. | A |
| F-32 | valid | Bestätigt (`systemExercise` im `it` gesetzt, Provider-Setup ungeprüft); billig. | `systemExercise` im `before` bestimmen; Provider-Setup mit `expect(plan.status).to.equal(201)` bzw. Plan-Übung absichern. | A |
| F-33 | valid | Nur Teil 1 lohnt: Test „labels a create with its name“ prüft den Titel nicht. Migration v1→v2 (noch keine ausgelieferte App, Etappe 7) und `count: 0` (triviales `v-if`) → rejected. | `title` im Create-Label-Test prüfen. | C |
| R-1 | valid | Doppelte `muscleGroups` (Enum-Array erlaubt Duplikate) würden jeden Pull des Nutzers dauerhaft scheitern lassen; Grenze ist der Server. | In `srv/services/exercises.js` Create/Patch `muscleGroups` deduplizieren (`[...new Set(...)]`); Integrationstest. | A |
| R-2 | rejected | Notiz-Endpunkte (Sichtbarkeit) sind Bestand, Etappe 5. | Hinweis für Etappe 5. | – |
| R-3 | rejected | `forkedFrom` optional → Prisma-Standard `SetNull`; System-Übungen werden nicht gelöscht, Kopieren gibt es nur für System-Übungen. `window.open` in Capacitor prüft der Simulator-Durchlauf. | – | – |
| R-4 | rejected | `docs/modul-1-uebungen.md` ist das historische Dokument des alten Frontends (Entscheidung Etappe 1). | – | – |

**Fix-Gruppen und Write-Scopes**
- **A Backend** (`srv/`, `test/`): F-7 (Matcher), F-13, F-31, F-32, R-1. Unabhängig.
- **B Kit** (`ui-kit/`): F-3 (Kit), F-5 (Regel), F-6 bzw. F-29, F-21, F-22, F-24. Unabhängig; F-6/F-29 nach Owner-Antwort.
- **C App-Domäne/Offline** (`app/src/exercises`, `app/src/outbox`, `app/src/offline`, `app/tests/exercises|outbox|offline`): F-2, F-9, F-11, F-25 (Labeler), F-26, F-27, F-28, F-33. Unabhängig.
- **D App-Seiten/Komponenten** (`app/src/pages`, `app/src/components`, `app/src/i18n`, `app/tests/pages|components`): F-1, F-3 (App), F-4, F-5 (App), F-7 (App-Spec), F-8, F-16, F-17, F-19, F-20, F-25 (Seite). **Braucht B** (F-3 `beforeClose`, F-5 `rules.url`) **und C** (F-25 `icon` im Label; F-11 ändert die Retry-/Discard-Helfer, die die Seite nutzt).
- **E Doku** (`AGENTS.md`, `docs/`, `.ai/detail-instructions`): F-30, F-15; nach C die Verträge in `app-guidance.md` nachziehen (F-2 Antwort nur ohne weitere Einträge, F-11 mehrere Outbox-Listener, F-25 `icon` im Label). **Nach C.**

**Needs owner**
- F-29: Soll der Interaktiv-Modus von `UiMuscleMap` (`selected`, `interactive`, `select`) bis zu seinem Verbraucher in Etappe 6 entfernt werden (Empfehlung: ja, erledigt F-6)?

## Simulator-Durchlauf (2026-12-07)

iPhone 18 Pro Simulator gegen den lokalen Server, Entwicklungs-DB nach `db:apply` (`db:plan`: aktuell), Standard User. Vite lief auf Port 9101, weil Docker-MinIO `*:9001` belegt und der Simulator `localhost:9001` über IPv6 dort landet.

| Prüfung | Ergebnis |
|---|---|
| Liste aus Snapshot (14 System-Übungen) | ok |
| Suche („row“ → 2 von 14) | ok |
| Filter (Rücken + Kabelzug → 4 von 15, Chips, Zähler 2) | ok |
| Favorit in Liste und Detail, Server `UserExerciseFavorite` | ok |
| Detail System-Übung (Diagramm, Badge, Kopieren) | ok |
| Kopieren → eigene Übung mit Geräte-UUID und `forkedFromId` | ok |
| Name ändern per Sheet, PATCH am Server | ok |
| Anlegen (Name + Kategorie) | ok |
| Löschen ohne Plan-Verwendung | ok |
| Löschen mit Plan-Verwendung → 409, Hinweis, Menü-Zähler, „Nicht übertragen“ mit Grund | ok |
| Verwerfen → Übung kommt mit dem nächsten Sync zurück, Zähler weg | ok |
| Offline/online | nicht geprüft: der Simulator nutzt das Netz des Macs; die Outbox-Wiederholung ist durch die Unit-Tests abgedeckt |

Testdaten (Plan, Kopie) sind wieder gelöscht; der Favorit auf „Close-grip cable row“ bleibt.

**Abweichungen zu den freigegebenen Mockups**
- **S-1 Kopfzeile:** Menü-Knopf und Seitenaktionen stehen in zwei Reihen (Liste: Menü, darunter „+“; Detail und „Nicht übertragen“: Menü, darunter Zurück und Aktionen). Mockups UI-01 V1 und UI-03 V2 zeigen eine Reihe; im Detail ersetzt Zurück den Menü-Knopf.
- **S-2 Favoriten-Stern:** gesetzter Stern ist weiß statt Akzentfarbe (Liste und Detail). `UiIconButton` hat keinen aktiven Zustand.
- **S-3 Überlaufmenü „…“ im Detail:** ohne Glas-Rahmen, der Stern daneben mit. `UiActionMenu` reicht keine `variant` an den Auslöser durch.
- **S-4 Hinweis „Nicht übertragen“:** der Link „Anzeigen“ ist im Banner eingerückt; englischer Text „One change … rejected them“ passt nicht zur Einzahl.

**Beobachtung (kein Mockup-Bezug):** Suche und Filter der Liste werden beim Zurückkommen aus dem Detail zurückgesetzt.

**Behoben (2026-12-07)**
- S-1: `UiAppPage` teleportiert `start` und `actions` in die Kopfzeile von `UiAppFrame` (Element-Refs per provide/inject); hat die Seite `start`, blendet der Rahmen sein `start` (Menü) aus. Ohne Rahmen (Playground, Specs) bleiben die Slots in der Seitenkopfzeile.
- S-2: `UiIconButton` hat `active` (Akzentfarbe); Liste und Detail setzen es für den Favoriten.
- S-3: `UiActionMenu` reicht `variant` an den Auslöser; Detail nutzt `glass`.
- S-4: Einrückung von „Anzeigen“ entspricht Mockup UI-07 V2, bleibt. Englische Beschreibung jetzt in Einzahl/Mehrzahl.
- Im Simulator geprüft: Liste (Menü und „+“ in einer Reihe, Akzent-Stern), Detail (Zurück statt Menü, Glas-„…“, Menü und Löschen).

