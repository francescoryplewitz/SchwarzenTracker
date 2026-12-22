# UI-Kit-Feedback

Arbeitsliste für die Überarbeitung der Kit-Komponenten. Nur Komponenten, die die App wirklich nutzt. Pro Runde zeigt Claude jede Komponente im Playground (http://localhost:5213), der Owner sagt pro Punkt, was anders soll, Claude trägt es hier ein und setzt die Runde danach um.

Pro Komponente drei Fragen:

1. Brauchen wir sie, oder geht sie in einer anderen auf?
2. Welche Varianten fliegen raus?
3. Was soll anders aussehen oder sich anders verhalten?

## Vorab: nicht genutzt

Diese Komponenten nutzt die App nicht. Vorschlag: löschen (Komponente, Spec, Playground-Abschnitt, Doku).

- `UiDataTable`, `UiDataTableActions` (mit `UiDataTableCard`, `UiDataTableSort`, `defineColumns`)
- `UiCheckboxInput`, `UiNumberInput`, `UiDateInput`
- `UiValidationSummary`
- `UiRichTextField` (mit Toolbar, Link-Zeile, Tabellenmenü)

Entscheidung: gelöscht (2026-12-15), inklusive Tiptap und DOMPurify.

## Runde 1: Grundgerüst

| Komponente | Wo in der App | Feedback |
| --- | --- | --- |
| `UiAppFrame` / `UiAppPage` (Kopfzeile, Titel, Badges) | jede Seite | Zurück-Button gehört unten links neben die Nav-Pill, nicht in die Kopfzeile. |
| `UiNavPill` | untere Navigation | Stark abgerundet wie bei Apple (Kapsel), dafür mehr Radien als nur 10 zulassen. Zu groß: kleiner, soll elegant schweben. |
| `UiSideMenu` | Menü links | Karte in Karte (Glasgruppe im Glaspanel) sieht schlecht aus. Einträge direkt im Panel wie in der Svenja-App. Vorschau-Version gefällt (2026-12-17). X-Button entfernen, schließen per Wischen nach links (und Tippen daneben). |
| `UiToast` | Bestätigungen unten | Runde 4, Variante 4A: feste Kapsel wie das Menü, Ergebnis-Icon (Haken/Ausrufezeichen) im Farbkreis, Aktion als normaler Kit-Button (Pill). Umgesetzt 2026-12-17. |

Weitere Punkte aus Runde 1:

- `UiIconButton` mit Zähler: Die Zahl überdeckt das Icon, und die einfache Variante ohne Rahmen wirkt komisch. Variante `plain` streichen (betrifft Runde 3).
- Vorbild für die Grundelemente ist die Svenja-App (`/Users/rypl/Documents/Sanierung-worktrees/mobile_app/frontend`): andere Farben, aber die Basiselemente gefallen besser.

Entscheidungen 2026-12-17:

- Runde Icon-Buttons 44px, Zähler am Rand, Variante ohne Rahmen fällt weg.
- Radien: 10 für Eingabefelder, 26 für Karten, Listen und Panels, Kapsel bzw. Kreis für Buttons, Chips und Nav-Kapsel.
- Seitentitel bleibt 28px.
- Karten und Listen wie in der Vorschau (hauchdünne Kante, feine Trennlinien, Icons ohne Kästchen) gleich mit umsetzen.
- Nav-Kapsel mit Icons und kleinem Text (11px). Zurück-Button sitzt links in der Kapsel und verschwindet auf Seiten ohne Zurück.
- Umgesetzt im Kit am 2026-12-17 (Runde 1 inklusive ruhiger Karten und Listen).

## Runde 2: Listen

| Komponente | Wo in der App | Feedback |
| --- | --- | --- |
| `UiListGroup` | 21 Stellen, fast jede Seite | okay (Aussehen aus Runde 1) |
| `UiListRow` | 23 Stellen; 17 Varianten (Ton, Icon-Ton, Nummer, Beschreibung, Notiz, Wert, Chevron, ausgewählt, …) | 1d (Wert rechts / gedämpft) wirkt sinnlos. 1k (Mint- und rote Aktionszeile) streichen: Buttons gehören nie in Listen. 1i Ausgewählt als Mint-Haken am Ende. Rest okay. 1d ersetzt durch 1b: Werte stehen immer als zweite Zeile unter dem Titel, kein Wert rechts und kein gedämpfter Wert mehr (gilt auch für Wertzeile und Auswahlfeld). Alles umgesetzt 2026-12-17. |
| `UiFieldRow` | Übungs- und Plan-Felder | okay |
| `UiSortableList` | Plan sortieren | okay |

## Runde 3: Aktionen

| Komponente | Wo in der App | Feedback |
| --- | --- | --- |
| `UiActionButton` | 17 Stellen; Töne primary, secondary, negative, link; pill, block | Zu trist. Link (1d) entfällt. Stil „Leuchtrand“ (1b) gewählt: Kapsel, getönte Fläche, farbiger Rand, inneres Leuchten; Primär voll Mint. Neuer Warn-Ton (gelb) für kritische Aktionen. Umgesetzt 2026-12-17. |
| `UiIconButton` | 14 Stellen; Varianten plain, tint, outline, glass; Töne; Zähler | Nur noch Mint und Rahmen (Rahmen ist Standard, Glas wandert dorthin). Zähler bleibt. Status-Töne sauber/unsauber/abgebrochen in Mint-Form. Umgesetzt 2026-12-17. |
| `UiActionMenu` | Überlaufmenüs (Übung, Plan, Workout) | Sah billig aus. Auslöser als Rahmen-Button, Menü als feste Fläche, klappt aus dem Button auf, Icons rechts, Löschen abgetrennt. Umgesetzt 2026-12-17. |
| `UiConfirmDialog` | Löschen und Beenden | Gespielte Glasoptik sah billig aus. Variante 5b: Sheet von unten mit Griff, feste Fläche, leuchtendes Icon, Bestätigen über Abbrechen. Workout beenden mit offenen Sätzen nutzt den Warn-Ton. Umgesetzt 2026-12-17. |
| `UiFilterChip` / `UiChoiceChip` | Filter-Chips über Listen, Auswahl in Filter-Sheets | Filter-Chip (4b) entfällt, aktive Filter sind ausgewählte Auswahl-Chips (Kapsel, Mint mit Glow, ohne Haken). Umgesetzt 2026-12-17. |

## Runde 4: Status und Hinweise

| Komponente | Wo in der App | Feedback |
| --- | --- | --- |
| `UiStatusBadge` | 14 Stellen; 6 Töne, mit/ohne Punkt, mit Icon | Tags ohne Punkt (1b) entfallen, alles ist Status-Badge (1a): immer Punkt oder Icon, Kapsel. Gewinne, Rekorde und „läuft“ in Grün, Mint nur zum allgemeinen Hervorheben. Grau entfällt, System-Einträge bekommen kein Badge. Umgesetzt 2026-12-17. |
| `UiChoiceChip` / `UiFilterChip` | Filter, Workout starten, Verlauf | Schon in Runde 3 entschieden. |
| `UiNoticeBanner` | Offline, ungesendete Einträge, Hinweise | Variante 2B: ruhige Fläche, feine Tonkante links, großes Icon mittig. Keine Buttons im Banner, mit Ziel ist der ganze Banner ein Link mit Pfeil. Umgesetzt 2026-12-17. |
| `UiEmptyState` | 13 Stellen, leere Listen | Bleibt. |

## Runde 5: Sheets und Eingaben

| Komponente | Wo in der App | Feedback |
| --- | --- | --- |
| `UiSheet` | 10 Sheets (Filter, Anlegen, Notizen, Pause, Feedback, …) | Wischen bleibt. Kein X mehr (der Griff ist der Schließen-Knopf für Tastatur und Screenreader). Feste Fläche statt Glas im ganz dunklen Navy der Seite (auch der Bestätigungsdialog), schwebend mit feiner Kante. Umgesetzt 2026-12-17. |
| `UiSearchBar` | Übungen, Pläne, Übungsauswahl | Nach Vorbild der Sanierungs-App: Kapsel, Filter-Button innen hinter Trennlinie, Mint mit Zähler bei gesetzten Filtern. Auch die Suche im Auswahl-Sheet ist jetzt diese Leiste. Umgesetzt 2026-12-17. |
| `UiTextInput` | Namen, Notizen, Beschreibungen | Okay, bleibt. |
| `UiSelectField` | Muskelgruppen, Gerät, Statistik-Übung | Einzelauswahl als Feld (4a) entfällt, sie ist immer die Listenzeile (4c). Mehrfachauswahl mit Chips (4b) bleibt. Umgesetzt 2026-12-17. |
| `UiToggleInput` | Filter-Sheets | Runde Kapsel, Mint mit leichtem Glow. Umgesetzt 2026-12-17. |
| `UiNumberPickerSheet` | Gewicht, Wiederholungen, Pause, Ziele | Okay, wird durch das neue Sheet mit erneuert. |

## Grundsatz: keine Verläufe (2026-12-17)

- Hintergrund einfarbig und neutral (Navy 900 dunkel, helles Grau hell), keine Lichteffekte dahinter.
- Keine Farbverläufe im ganzen Kit: Glas, Menü, Toast, Dialog, Sheet, Icon-Buttons und hervorgehobene Karten sind eine flache Farbe. Glas behält nur Unschärfe, Haarlinie und Schatten.
- Kein Leuchten: Text-Buttons (Stil 1b aus Runde 3 ohne Schein und leuchtende Schrift), Mint-Icon-Buttons, Chips, Schalter, Dialog-Icon, Sortierliste und Muskelkarte sind flach mit feiner Kante.
- Umgesetzt 2026-12-17.

## Runde 6: Workout

| Komponente | Wo in der App | Feedback |
| --- | --- | --- |
| `UiWorkoutStatusCard` | Trainingsseite, laufendes Workout | Gehört nicht ins Kit: fachliche Karte, liegt jetzt in der App (`trainingActiveCard.vue`). Gestaltet wird sie mit der App. Umgesetzt 2026-12-17. |
| `UiDurationDisplay` | Workout-Kopf | Bleibt, ohne Satzanzahl darunter. Umgesetzt 2026-12-17. Abgelöst 2026-12-18: entfernt, die Laufzeit steht dauerhaft in `UiTimerBar`. |
| `UiSetRow` / `UiSetLegend` | Sätze im Workout und in der Zusammenfassung | Gehören nicht ins Kit, liegen jetzt in der App (`workoutSetRow.vue`; die Legende `workoutSetLegend.vue` ist mit der Workout-Führung vom 2026-12-21 entfallen). Neu im Kit sind ihre Bausteine: `UiValueButton` (Wertfeld als Kapsel, eingetragen oder vorbelegt, bewusst kein Badge, weil es eine Eingabe mit Tippfläche ist) und `UiCheckButton` (runder Haken, Mint). Umgesetzt 2026-12-17. |
| `UiRestTimer` / `UiTimerPill` | Pausen-Sheet und schwebende Pause | Nur noch eine Pausenanzeige: die schwebende Kapsel wie die Navigation, antippen klappt sie zum Panel mit Ring, −15 s, +15 s und Überspringen auf. Großer Countdown, Pausen-Sheet und `UiTimerPill` entfallen. Umgesetzt 2026-12-17. Abgelöst 2026-12-18: `UiRestTimer` ist in `UiTimerBar` aufgegangen (nächste Zeile). |
| `UiTimerBar` | Workout-Seite, schwebend unten | Neu (Feature Pausentimer, 2026-12-18), die einzige Timer-Anzeige: dauerhafte Kapsel mit Laufzeit und Workout-Pause; in der Pause volle Breite mit Ring, Bezeichnung und Countdown, aufgeklappt das Panel mit Ring, nächstem Satz, −15 s, +15 s, Überspringen und der Laufzeit. Umgesetzt im Worktree `pausentimer`, noch nicht committet. |

Grundsatz: Das Kit enthält nur allgemeine Bausteine. Fachliche Zusammensetzungen (Karten, Satzzeilen) gehören in die App und werden erst mit ihr gestaltet.

## Runde 7: Statistik und Karten

| Komponente | Wo in der App | Feedback |
| --- | --- | --- |
| `UiCard` | 9 Stellen; accent, highlight | Bleibt als schlichte Grundfläche wie die Listengruppe (Titel, Badge, Meta, Inhalt, Fußzeile). `accent` und `highlight` entfallen. Umgesetzt 2026-12-17. |
| `UiStatTile` / `UiStatGrid` | Statistik, Workout-Zusammenfassung | Anzeige, gehört in die App (`app/src/components/display/`). Umgesetzt 2026-12-17. |
| `UiTabPill` | Statistik-Reiter | Ein Element, Zähler optional. Rund wie eine Pille statt eckig. Umgesetzt 2026-12-17. |
| `UiBarChart` / `UiLineChart` | Statistik | Anzeige, gehört in die App (`app/src/components/display/`). Umgesetzt 2026-12-17. |
| `UiMuscleMap` | Übungsdetail, Plan, Statistik | Anzeige, gehört in die App (`app/src/components/display/`). Umgesetzt 2026-12-17. |

Grundsatz: Das Kit definiert Standard-Grundelemente und ihre Funktionsweise (Eingabe, Speichern), damit alles einheitlich funktioniert. Anzeigen und fachliche Ansichten gehören in die App.

## Nachtrag: Seitenkopf (Simulator, 2026-12-17)

| Komponente | Feedback |
| --- | --- |
| `UiAppFrame` / `UiAppPage` / `UiPageHeader` | Eigene Zeile nur für den Menü-Knopf ist Platzverschwendung. Nach Apple-Vorbild: großer Titel links, Aktionen rechts in derselben Zeile; beim Scrollen kleiner Titel in einer Glasleiste. Kein Menü- und kein Profil-Knopf: Wisch vom linken Rand öffnet auf Hauptseiten das Seitenmenü, auf Unterseiten geht er zurück. Umgesetzt 2026-12-17. |

## Nachtrag: Review Kit-Nutzung (2026-12-17)

Review der App gegen das Kit, alle Punkte umgesetzt:

- Neu im Kit: `UiInlineGroup` (Zeile aus Chips oder Buttons mit optionaler Überschrift), `UiProgressBar`, `UiIcon`, `UiValueButton static` (Anzeige ohne Tippfläche, für die Legende) und die Abstandsklassen `.ui-mt-small`, `.ui-mt-large`, `.ui-mb-small`, `.ui-mb-large`. Der Badge-Slot von `UiCard` ordnet seine Inhalte selbst in einer Zeile an.
- App: Karte des laufenden Workouts baut auf `UiCard`, die Satz-Legende zeigt den echten `UiValueButton`, Chip-Zeilen sind `UiInlineGroup`, keine Quasar-Hilfsklassen und kein direktes `q-icon` mehr.
- Kit-Komponenten nutzen für Radius, Abstand und Farbe nur noch Tokens (Sheet und Dialog Radius 26 statt 32, ein gemeinsamer Schatten für schwebende Flächen). Ausnahmen sind reine Geometrie (z. B. Einzug der Auswahl-Linse in Kapseln) und stehen in `ui-kit/ai-instructions/design-tokens.md`.
- `--ui-on-tone` entfernt, `chartMath.js` im Kit heißt `ringMath.js`.
