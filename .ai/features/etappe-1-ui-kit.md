# Etappe 1 – UI Kit

Status: Umgesetzt, PR-Review Runde 1 behoben, Schlussprüfung grün (2026-12-05). Committet auf Branch `etappe-0` (alle Etappen in einem PR).
Quelle: `docs/migration-roadmap.md`, Abschnitt „1 UI Kit“.

## Scope

### Feature Goal

Ein eigenes, wiederverwendbares UI-Kit-Paket für die neue Mobile-App (Capacitor, Etappe 2), nach VELO-Methodik aufgebaut und im Liquid-Glass-Look nach Svenja gestaltet, mit eigenen Farben und eigener Schrift.

### User Outcome

- Owner: gibt vor jeder Umsetzung eine visuelle Übersicht aller Elemente frei und entscheidet dabei Erscheinungsbild (dunkel/hell/beides) und Primärfarbe.
- Entwickler/Agenten: bauen ab Etappe 2 jede Seite nur aus Kit-Bausteinen, mit festem Autosave-Muster (Commit-Events, Feld-PATCH), Icon-Map und Doku.

### In Scope (provisional)

- Visuelle Übersicht aller geplanten Elemente als Freigabe-Grundlage (vor jedem Code).
- Eigenes Paket (Ort und Einbindung siehe Grounding) mit Tokens, globalem SCSS, Glass-Regeln.
- Commit-Event-Muster und Feld-PATCH-Helfer.
- Icon-Map (neu, für den Tracker).
- Bausteine:
  - aus VELO: Eingaben, Aktionen, Badges, Hinweise, Leerzustand, Dialoge
  - nach Svenja: Touch-Zeile, Listen-Gruppe, Karte, Panel, Bottom-Sheet, Tab-Pille, Suchleiste, Auswahl als Sheet
  - neu: Zahlen- und Gewichtsauswahl, Timer-Anzeige, Diagramm
- Beschriftungen ausschließlich über Props (DE/EN).
- Komponententests und Playground.
- Agenten-Doku: Kit-Regeln, Saving-Guide, Anpassung `AGENTS.md`, `PROJECT-SPECIFIC.md` (Verweis auf `start-welcome.vue` ersetzen, R-12), `color-schema.md`, `icon-map.md`, `vue-guidance.md`.

### Out of Scope (provisional)

- App-Gerüst, Capacitor, Frame, untere Navigation als Seitenstruktur, Offline-Kern, i18n-Setup (Etappe 2).
- Fachliche Seiten (Etappe 3–6).
- Änderungen am alten `frontend/` (nur Nachschlagewerk).
- Backend.

### Assumed Constraints

- Vue 3 + Quasar, Vitest + Testing Library.
- Smartphone zuerst, Safe-Areas über das spätere App-Frame.
- Keine BRALE-Schriften und -Farben, keine VELO-Datentabelle, kein Rich-Text/Tiptap.

### Expected UI Impact

Ja – neues Kit, Playground und visuelle Übersicht. Keine bestehende Seite ändert sich.

## Codebase Grounding

### Ist-Stand SchwarzenTracker

- Kein Kit vorhanden. Altes `frontend/` (Quasar 2, Vue 3, vue-i18n, Vitest) ist eingefroren und dient nur als Nachschlagewerk.
- Fachliche Vorbilder im alten Frontend:
  - `frontend/src/components/workouts/weightPickerOverlay.vue`: Doppelrad kg plus Nachkomma, Direkteingabe, eigenes Overlay-Sheet
  - `frontend/src/components/workouts/numberPickerOverlay.vue`: Zahlenrad
  - `frontend/src/components/workouts/workoutRestTimer.vue`: Pausentimer
  - `frontend/src/components/progress/trendChart.vue`: Liniendiagramm als eigenes SVG mit Achsen, Legende und Auswahl, ohne Chart-Bibliothek
  - `frontend/src/components/plans/muscleBodyDiagram.vue`: Muskel-Körperdiagramm (fachlich)
- Veraltete Doku, die das Kit ersetzen muss:
  - `PROJECT-SPECIFIC.md` verweist auf `start-welcome.vue` (R-12)
  - `.ai/detail-instructions/color-schema.md` (BRALE-Farben)
  - `.ai/detail-instructions/icon-map.md` (Personen-/Firmen-Icons)
  - `vue-guidance.md`, Abschnitt „Dark Theme Pages“
- Lint: Root-`npm run lint` umfasst `lint:backend` und `lint:frontend`. Die CI führt den Frontend-Job bis Etappe 2 nicht blockierend aus.

### VELO (`/Users/rypl/Documents/VELO/business-ui/`): Methodik

- **Paket:** `@base/business-ui`, ohne Build (roher `.vue`/`.js`/`.scss`-Quelltext). Die App bindet es über `file:../business-ui` plus Vite-Alias, `dedupe` und `optimizeDeps.exclude` ein.
- **Tokens:**
  - nur CSS-Variablen `--business-*` auf `:root`
  - Markenfarben über `--q-primary`
  - Varianten über `color-mix`
  - CSS-Klassen im BEM-Stil mit Präfix `business-`
  - `style.scss` wird einmal global importiert
- **Commit-Muster:** Eingaben senden `update:modelValue` und `commit` ohne Nutzlast. Text- und Zahlenfelder committen bei Blur oder Enter, und zwar nur nach einer Bearbeitung mit gültigem Wert. Auswahlfelder und Schalter committen sofort.
- **Feld-PATCH:** `useBusinessFieldPatch({ model, patch, serverOwnedFields, errorCodeMessages, rules, … })`
  - liefert `bind(field)` für `v-bind` an die Eingabe sowie `bindGroup`, `commitField` und `syncFromServer`
  - überspringt unveränderte Werte
  - verwirft veraltete Antworten
  - bildet `fieldErrors`-Codes auf Texte ab
  - dazu kommt `useBusinessDirtyGuard`
- **Icons:** `src/constants/icons.js` als verschachteltes Objekt (Gruppen `action`, `status`, `navigation`, `data`, …). Rohe Icon-Namen sind verboten.
- **Playground:** eigene Quasar-App unter `business-ui/playground/`, eine große Seite mit Tab-Abschnitten.
- **Tests:** liegen in der App (`frontend/tests/components/business*.spec.js`, `mountWithQuasar`). Der Kit-Quelltext zählt nicht zur Abdeckung.
- **Agenten-Doku:** `business-ui/ai-instructions/` mit `index`, `component-map`, `forms`, `saving`, `backend-save-contract`, `validation`, `loading`, `layout-grid`, `icons` und `init`. Regel: Das Kit wird bei Feature-Arbeit nicht erweitert; Bedarf wird als „UI-Kit-Kandidat“ vorgeschlagen.
- **Texte:** alles über Props, die Defaults sind fest auf Deutsch. Das passt nicht zu unserer Zweisprachigkeit.

### Svenja Mobile (`/Users/rypl/Documents/Sanierung-worktrees/mobile_app/`): Look und Mobile-Bausteine

- **Glass-Tokens** in `frontend/src/css/components/_uiKit.scss`:
  - CSS-Variablen `--ui-*` auf `body`, aufgebaut über `color-mix` auf Basis von surface, text und primary
  - `.ui-glass` (flach) und `.ui-glass--liquid` (schwebend, Verlauf, Highlight-Kante, Schatten)
  - Blur 18px mit `saturate` 1.6 im hellen Modus, 1.2 im dunklen Modus (`body--dark`)
  - Fallback nur über `prefers-reduced-transparency`
- **Glass-Regel:** Glas nur auf schwebenden oder rahmenden Flächen (Pillen, Panels, Frame-Buttons). Listen, Gruppen und Formulare bleiben deckend.
- **Skalen:**
  - Radien: 8, 10, 14, 18, 24, 28 und Pill
  - Schrift (rem, Basis 14px): 11 bis 28
  - Touch-Ziele mindestens 44px, Zeilen 52px
  - keine Abstands-Tokens, das Kit muss sie ergänzen
- **Bausteine** in `frontend/src/components/common/ui/`:
  - `listRow`, `listGroup` (card/plain), `listCard`
  - `glassPanel` (links, rechts oder unten als Bottom-Sheet, mit Swipe-to-close)
  - `searchBar` (plain/glass), `selectMenu` und `selectField` (auf Touch-Geräten Sheet, sonst Menü)
  - `tabSelector` (pill, underline, glass, chips), `viewSwitch`
  - `iconButton`, `actionButton`, `confirmDialog`, `pageHeader` (large)
  - `themedChip`, `filterChip`, `stateBadge`, `noticeBanner`, `themedPlaceholder`
- **Untere Navigation:** kein eigener Baustein, sondern `tabSelector variant="glass"` im `bottom-bar`-Slot von `appPage` (`frontend/mobile/src/components/appFrame/appPage.vue`).
- **Tests:** Vitest, jsdom, `@vue/test-utils` und Testing Library mit `mountWithQuasar`. Kein Playground.
- **Zu ersetzen:** BRALE-Schriften, `--brale-*`-Farben und `listCard` mit fest eingetragener Schrift. Einige deutsche Texte sind fest im Code (`searchBar`, `selectMenu`, `confirmDialog`).

### UI Grounding (Entscheidungseinheiten für die visuelle Übersicht)

| ID | Einheit | Inhalt | Viewport |
|---|---|---|---|
| UI-01 | foundations | Farben (hell/dunkel), Schrift, Radien, Abstände, Glas flach/liquid | Smartphone 390px |
| UI-02 | inputs-actions | Text-, Zahlen- und Datumsfeld, Auswahl als Sheet, Checkbox, Toggle, Buttons, Icon-Button, Chips, Badges, Hinweis, Leerzustand | Smartphone |
| UI-03 | lists-surfaces | Touch-Zeile, Listen-Gruppe, Karte, Panel, Bottom-Sheet, Dialog, Tab-Pille, Suchleiste, Seitenkopf, Glas-Pille unten | Smartphone |
| UI-04 | tracker-widgets | Zahlen- und Gewichtsauswahl, Timer-Anzeige, Diagramm | Smartphone |

Es gibt keinen Ist-Zustand, alle Elemente sind neu.

## UI Design & Mockups

Choice: requested – laut Roadmap und Owner-Vorgabe (Memory „UI design preview first“) muss vor der Umsetzung eine visuelle Übersicht aller Elemente freigegeben werden. Je Einheit UI-01 bis UI-04 entstehen zwei Varianten unter `.ai/features/etappe-1-ui-kit/mockups/<id>/`.

Damit die Varianten über alle Einheiten zusammenpassen, gelten für alle vier dieselben zwei Design-Richtungen:

- **Version 1 „Mint / Inter“**
  - Primärfarbe #00C79A, abgeleitet vom bisherigen Akzent #00FFC2; Schrift Inter
  - Dunkler Hintergrund #05101A, abgeleitet von der bisherigen Basis #040D16
  - Ruhig und technisch
- **Version 2 „Ember / Manrope“**
  - Primärfarbe #FF6A3D, Schrift Manrope
  - Warm und energisch, kräftigere Überschriften

Jede Version zeigt den hellen und den dunklen Modus.

**Owner-Entscheidung 2026-12-05: Version 1, mit dem Corporate Design umgesetzt.** Quelle ist `/Users/rypl/Documents/landingpage/brand/` (`colors/README.md`, `colors.css`, `fonts/Jost[wght].ttf`). Die Leseerlaubnis steht in `AGENTS.md`.

- **Farben:** Navy 900 #040D16, Navy 800 #0E1B2A, Slate 500 #5B6B7D, Slate 300 #8FA0B3, Paper #F4F6F8, White, Signal Mint #00FFC2 (nur auf dunklem Grund), Mint 600 #00A884 (Grafik auf hellem Grund), Deep Mint #007A62 (Text auf hellem Grund).
- **Standardmodus:** dunkel, hell wird ebenfalls unterstützt.
  - Dunkel: Hintergrund Navy 900, Fläche Navy 800
  - Hell: Hintergrund White, Fläche Paper
- **Primär-Button:** im dunklen Modus Mint mit Navy-Text, im hellen Modus Navy mit weißem Text.
- **Regeln:**
  - Mint ist Signal, keine Flächenfarbe (etwa 5–10 % der Fläche).
  - Keine Verläufe zwischen Markenfarben.
  - Grautöne nur Slate, Navy statt Schwarz.
  - Statusfarben sind eigene App-Farben.
- **Schrift:** Jost (OFL). App-Gewichte: großer Titel 300, Überschriften und Labels 400, Text 400, Zahlen und Buttons 500. Die Website nutzt 200/300; für kleine Bildschirme ist das zu dünn.
- **Radien:** Karte 14, Button und Feld 10 (Marke), sonst wie oben.

Version 1 wird in allen vier Einheiten an Ort und Stelle angepasst. Version 2 bleibt als verworfene Alternative liegen.

| ID | Status | Gewählte Richtung |
|---|---|---|
| UI-01 foundations | decided | Version 1 + Corporate Design (Owner 2026-12-05: „Passt“) |
| UI-02 inputs-actions | decided | Version 1 + Corporate Design (Owner 2026-12-05: „Passt“) |
| UI-03 lists-surfaces | decided | Version 1 + Corporate Design (Owner 2026-12-05: „Passt“) |
| UI-04 tracker-widgets | decided | Version 1 + Corporate Design (Owner 2026-12-05: „Passt“) |

Es gibt keinen Ist-Zustand (alle Seiten sind neu). Die Bilder wurden in Desktop-Chrome gerendert, die Telefonrahmen sind nachgebaut.

### UI-01 foundations

Inhalt: Farben, Typo-Skala, Radien, Abstände, Glas flach und flüssig.

- Version 1: Mint, Inter, kühle Töne, Abschnittsüberschriften grau. ![v1](etappe-1-ui-kit/mockups/UI-01-foundations/version-1.png) [HTML](etappe-1-ui-kit/mockups/UI-01-foundations/version-1.html)
- Version 2: Ember, Manrope 800, warme Töne, Abschnittsüberschriften orange. ![v2](etappe-1-ui-kit/mockups/UI-01-foundations/version-2.png) [HTML](etappe-1-ui-kit/mockups/UI-01-foundations/version-2.html)

### UI-02 inputs-actions

- Version 1:
  - gefüllte, flache Felder (48px, Label oben)
  - zurückhaltende Buttons (Radius 14, Sekundär und Negativ getönt)
  - Badges als Pill mit Punkt

  ![v1](etappe-1-ui-kit/mockups/UI-02-inputs-actions/version-1.png) [HTML](etappe-1-ui-kit/mockups/UI-02-inputs-actions/version-1.html)
- Version 2:
  - Felder mit Kontur und Label in der Kerbe (54px)
  - Pill-Buttons (56px) mit farbigem Schatten, „Löschen“ rot gefüllt
  - Badges vollflächig in Großbuchstaben
  - Hinweise mit farbigem Streifen links

  ![v2](etappe-1-ui-kit/mockups/UI-02-inputs-actions/version-2.png) [HTML](etappe-1-ui-kit/mockups/UI-02-inputs-actions/version-2.html)

### UI-03 lists-surfaces

- Version 1:
  - Listen inset-gruppiert mit Haarlinien
  - Karte mit Akzentstreifen links
  - aktive Tabs und Navigation weich getönt
  - Sheet mit Haken rechts, Dialog zentriert mit Buttons nebeneinander

  ![v1](etappe-1-ui-kit/mockups/UI-03-lists-surfaces/version-1.png) [HTML](etappe-1-ui-kit/mockups/UI-03-lists-surfaces/version-1.html)
- Version 2:
  - jede Zeile eine eigene Karte mit Elevation
  - aktive Zustände gefüllt (Tab und Navigation mit Label)
  - Sheet mit Radio-Karten
  - Dialog linksbündig mit gestapelten Pills

  ![v2](etappe-1-ui-kit/mockups/UI-03-lists-surfaces/version-2.png) [HTML](etappe-1-ui-kit/mockups/UI-03-lists-surfaces/version-2.html)

### UI-04 tracker-widgets

- Version 1:
  - Timer mit Ring
  - Rad im iOS-Stil mit Auswahlband, „Fertig“ als Textbutton
  - feine Linien, e1RM gestrichelt
  - schmale Balken

  ![v1](etappe-1-ui-kit/mockups/UI-04-tracker-widgets/version-1.png) [HTML](etappe-1-ui-kit/mockups/UI-04-tracker-widgets/version-1.html)
- Version 2:
  - linearer Timer-Balken
  - breites Rad mit gefüllter Auswahl-Pille und Schnell-Buttons ±2,5 bzw. ±1
  - Verlaufsfläche unter der Linie
  - Werte im Balken

  ![v2](etappe-1-ui-kit/mockups/UI-04-tracker-widgets/version-2.png) [HTML](etappe-1-ui-kit/mockups/UI-04-tracker-widgets/version-2.html)

Offene Designfrage aus UI-04: Der Timer liegt über der Abdunkelung des Pickers und bleibt während der Eingabe sichtbar.

## Open Questions Register

| # | Aspekt | Frage | Schwere | Status | Auflösung / Annahme |
|---|---|---|---|---|---|
| 1 | Architektur | Wo liegt das Kit und wie wird es eingebunden? | blocking | answered | Owner 2026-12-05: `ui-kit/` im Root als eigenes Paket ohne Build (wie VELO), mit eigenem `package.json`, eigenen Vitest-Tests, eigenem Lint und Playground. Die App aus Etappe 2 bindet es per `file:` und Alias ein. |
| 2 | Design | Design-Vorgaben für die Übersicht (Primärfarbe, Schrift, hell/dunkel)? | blocking | answered | Owner 2026-12-05: keine Vorgaben. Die Übersicht macht Vorschläge: zwei Varianten je Einheit, jeweils hell und dunkel, mit unterschiedlicher Primärfarbe und freier Schrift. |
| 3 | Diagramm | Umfang des Diagramm-Bausteins? | blocking | answered | Owner 2026-12-05: generisches Linien- und Balkendiagramm als eigenes SVG ohne Bibliothek. Das Muskel-Diagramm bleibt fachlich (Etappe 3/4). |
| 4 | i18n | Texte und Defaults | non-blocking | assumed | Annahme: keine Text-Defaults im Kit; alle sichtbaren und ARIA-Texte sind Pflicht-Props. Validierungsregeln verlangen die Meldung als Argument. Fehlercode-Texte liegen in der App (Etappe 2). |
| 5 | Speichern / Offline | Feld-PATCH bei Offline-Betrieb | non-blocking | assumed | Annahme: Der Helfer bekommt die `patch`-Funktion injiziert und kennt weder API noch Store. Etappe 2 übergibt den Schreibweg über die Outbox. |
| 6 | Bausteinliste | Welche VELO-Bausteine werden übernommen? | non-blocking | assumed | Annahme: Text, Zahl, Datum, Checkbox, Toggle, Aktion, Icon-Button, Aktionsmenü, Status-Badge, Filter-Chip, Hinweis, Validierungsübersicht, Leerzustand, Bestätigungs- und Formulardialog (auf dem Handy als Sheet), Seitenkopf. Nicht übernommen: Datentabelle, Rich-Text, CheckList, MetricChip, DetailPanel (ersetzt durch Panel/Sheet). |
| 7 | Tracker-Widgets | Verhalten der Zahlen- und Gewichtsauswahl | non-blocking | assumed | Annahme: Rad im Bottom-Sheet plus Direkteingabe wie im Altbestand. Props `min`, `max`, `step`, `decimals` und Einheiten-Label; Commit beim Schließen. |
| 8 | Tracker-Widgets | Timer | non-blocking | assumed | Annahme: reine Anzeige (Ring mit Restzeit) und Steuer-Events; Zeitlogik liegt in der Domäne (Etappe 5). |
| 9 | Icons | Icon-Map | non-blocking | assumed | Annahme: `ui-kit/src/constants/icons.js` nach VELO-Gruppen mit mdi-v7 ersetzt `icon-map.md`. |
| 10 | Schrift / Lizenz | Schriftdateien | non-blocking | assumed | Jost aus dem Corporate Design. Annahme: Die Schrift (OFL) wird als Datei ins Kit gelegt, nicht als npm-Paket, damit `license:check` unberührt bleibt. |
| 11 | Tests | Abdeckung | non-blocking | assumed | Annahme: Specs im Kit (`ui-kit/tests/`) mit eigener v8-Abdeckung; Ziel 95 % wie bei VELO, aber auf den Kit-Quelltext angewendet. |
| 12 | CI / Lint | Einbindung | non-blocking | assumed | Annahme: Root-`lint` und Pipeline erhalten einen blockierenden Kit-Job (Lint und Tests). |
| 13 | Doku | Agenten-Doku | non-blocking | assumed | Annahme: `ui-kit/ai-instructions/` nach VELO. `AGENTS.md`, `PROJECT-SPECIFIC.md`, `vue-guidance.md`, `color-schema.md` und `icon-map.md` werden auf das Kit umgestellt. |
| 15 | Design | Wahl je Einheit UI-01 bis UI-04, Standardmodus (hell/dunkel/beides), Timer über Picker-Abdunkelung | blocking | answered | Owner 2026-12-05: Version 1 im Corporate Design für alle Einheiten („Passt“). Dunkel ist Standard, hell wird unterstützt (Corporate Design). Der Timer bleibt über der Abdunkelung des Pickers sichtbar, so wie in den freigegebenen Mockups. |
| 16 | i18n | Zahl- und Datumsformat DE/EN | non-blocking | assumed | Das Kit-Plugin `createUiKit({ locale })` stellt das Format zentral bereit, damit es nicht über Props durchgereicht werden muss. Ob die App dem System folgt oder fest dunkel startet, entscheidet Etappe 2. |
| 14 | Mobile | Safe-Areas | non-blocking | assumed | Annahme: Sheets und Panels berücksichtigen `env(safe-area-inset-*)`. Frame und Seiten-Wrapper folgen in Etappe 2. |

Nicht relevant (N/A): Datenmodell und Persistenz, Backend-Rechte, Datenmigration und Abwärtskompatibilität. Etappe 1 enthält keinen Backend- und keinen Schema-Anteil.

## Technical Plan

### Feature Sizing

**Complex.** Etappe 1 legt ein neues Paket an. Dazu gehören:

- etwa 30 Komponenten mit Tests, Playground, CI-Job und Doku
- ein neuer Vertrag: die Komponenten-API und der Feld-PATCH-Helfer
- mehrere parallelisierbare Pakete

Umgesetzt wird nach dem Skill `multi-agent-usage`.

### Zielbild (zero-tech-debt)

Unter `ui-kit/` liegt ein eigenständiges Vue-3/Quasar-Paket ohne Build-Schritt. Es enthält Corporate-Design-Tokens, Liquid-Glass-Regeln, alle Bausteine aus den freigegebenen Mockups (Version 1), einen Feld-PATCH-Helfer, Icons, einen Playground und Agenten-Doku. Die App aus Etappe 2 baut ausschließlich daraus.

Owner-Entscheidung 2026-12-05: VELO-Datentabelle, Rich-Text-Editor (Tiptap), Seitenmenü und Dirty-Guard kommen mit ins Kit, damit sie für spätere Features schon bereitstehen. Das hebt die Zeile „Nicht übernehmen“ der Roadmap für Datentabelle und Rich-Text auf.

Für diese vier Teile gibt es keine eigenen Mockups. Sie werden mit den freigegebenen Tokens gestaltet (Version 1 im Corporate Design) und im Playground gezeigt.

Weiter nicht übernommen, weil es keinen Verbraucher gibt:

- aus VELO: `serverOwnedFields`, `bindGroup`, Grid-Konstanten, Router-Link-Direktive, Loading-Helfer
- aus Svenja: die Menü-Variante der Auswahl (die App ist nur mobil, die Auswahl öffnet immer als Sheet)

### Applicable Guidance (Pflicht-Lesestapel je Paket)

- Immer: `AGENTS.md`, `PROJECT-SPECIFIC.md`, dieser Plan inklusive Abschnitt „UI Design & Mockups“ und die Mockup-Datei `version-1.html` der eigenen Einheit
- Komponenten: `.ai/detail-instructions/vue-guidance.md`, Abschnitte 3 bis 6
  - Composition API mit `defineComponent` + `setup`
  - mehrteilige Namen
  - keine `eslint-disable`-Kommentare
- Tests: `.ai/detail-instructions/frontend-tests-guidance.md`
  - echte Nutzerinteraktion statt `wrapper.vm`
  - Quasar wird nicht gestubbt
  - Teleport-Inhalte mit `attachTo: document.body` mounten
  - eine Spec pro Komponente
  - kein API-, Fixture- und Provider-Teil, das Kit ruft keine API
- Icons und Farben: der neue `ui-kit/src/constants/icons.js` und die Tokens aus WP0. Die alten Dateien `icon-map.md` und `color-schema.md` gelten nicht für das Kit und werden in WP7 ersetzt.

### Contract

#### Paket

- **Ort und Name:** `ui-kit/`, `package.json`-Name `@schwarzentracker/ui-kit`, `private`, `type: module`, `main: src/index.js`, kein Build
- **Abhängigkeiten:**
  - peerDeps: `vue`, `quasar`, `@quasar/extras`
  - devDeps: `vite`, `@vitejs/plugin-vue`, `@quasar/vite-plugin`, `sass-embedded`, `vitest`, `@vitest/coverage-v8`, `jsdom`, `@vue/test-utils`, `eslint`, `eslint-plugin-vue`, `globals`
- **Exports:** `.` (Komponenten, Composables, Plugin), `./style.scss`, `./icons`, `./validation`, `./rich-text`
  - `./rich-text` ist ein eigener Einstieg, damit Tiptap nur geladen wird, wenn es gebraucht wird.
  - Tiptap und `dompurify` sind optionale peerDeps (`peerDependenciesMeta`).
  - Lizenzen: MIT bzw. MPL-2.0/Apache-2.0, beide in der Allowlist.
- **Plugin:** `createUiKit({ locale })` mit `locale` als `Ref<'de-DE'|'en-US'>`. Es stellt Zahl- und Datumsformat für alle Bausteine bereit (`useUiFormat()`). Sonst gibt es keine globalen Einstellungen.
- **Barrel-Regel:** WP0 legt `src/index.js` mit sechs leeren Gruppen-Barrels an, außerdem den leeren Einstieg `src/richText/index.js`. Danach ändert kein Paket mehr `src/index.js`, jedes Paket trägt nur in sein eigenes Gruppen-Barrel ein.
- **Skripte im Kit:** `dev` (Playground), `test` (Vitest mit Abdeckung), `lint`
- **Skripte im Root:**
  - `install:all` installiert zusätzlich `ui-kit`
  - `start:ui-kit` startet den Playground
  - `test:ui-kit` führt die Kit-Tests aus
  - `lint` umfasst `lint:ui-kit`
- **Ordner:**
  ```
  ui-kit/
    package.json  eslint.config.js  vitest.config.js  index.html  vite.config.js
    ai-instructions/
    playground/  main.js  playgroundApp.vue  sections/<gruppe>.vue   (Abschnitte per import.meta.glob, kein zentrales Register)
    src/index.js
    src/plugin.js  src/composables/  src/validation.js  src/constants/icons.js
    src/css/  index.scss _tokens.scss _glass.scss _typography.scss _base.scss  fonts/Jost[wght].ttf  fonts/OFL.txt
    src/components/<gruppe>/  ui<Name>.vue  index.js   (Gruppen-Barrel, gehört dem jeweiligen Paket)
    tests/setup/mountWithQuasar.js  tests/components/<gruppe>/ui<Name>.spec.js  tests/unit/*.spec.js
  ```
- **Gruppen:** `inputs`, `actions`, `surfaces`, `navigation`, `tracker`, `data`, dazu `richText` (nur über `./rich-text`)
- **Namen:** Dateien `uiXxx.vue`, Export `UiXxx`, im Template `<ui-xxx>`, CSS-Klassen BEM mit Präfix `ui-`.

#### Tokens

Die Tokens sind CSS-Variablen `--ui-*` auf `body`, Dunkel ist Standard.

- `body.body--dark` und `body` ohne Klasse: Dunkel
- `body.body--light`: Hell
- Quasar `$primary` wird pro Modus über `--q-primary` gesetzt: Signal Mint im dunklen, Mint 600 im hellen Modus.

| Gruppe | Tokens |
|---|---|
| Marke | `--ui-navy-900/800`, `--ui-slate-500/300`, `--ui-paper`, `--ui-white`, `--ui-mint-signal/600/deep` |
| Rollen | `--ui-bg`, `--ui-surface`, `--ui-surface-raised`, `--ui-text`, `--ui-text-muted`, `--ui-line`, `--ui-accent` (Grafik), `--ui-accent-text`, `--ui-accent-soft`, `--ui-primary-bg`, `--ui-primary-on` |
| Status | `--ui-positive`, `--ui-warning`, `--ui-negative`, `--ui-info`, jeweils mit `-soft` (Werte aus UI-01 Version 1) |
| Glas | `--ui-glass-surface`, `--ui-glass-blur`, `--ui-glass-highlight`, `--ui-glass-edge`, `--ui-glass-shadow` sowie die Klassen `.ui-glass` und `.ui-glass--liquid` mit Fallback `prefers-reduced-transparency` |
| Form | Radius `--ui-radius-sm` 8, `-button` 10, `-card` 14, `-menu` 18, `-sheet` 24, `-panel` 28, `-pill`; Abstand `--ui-space-1..7` (4/8/12/16/20/24/32) |
| Schrift | Jost, Größen `--ui-font-11..28`, Gewichte 300 (großer Titel), 400 (Text und Labels), 500 (Zahlen und Buttons); `tabular-nums` für Zahlen; Eyebrow mit .18em Sperrung |
| Touch | Mindestgröße 44px, Zeilenhöhe 52px; Safe-Areas über `env(safe-area-inset-*)` in Sheet, Dialog und Nav-Pille |

Regeln für die Doku:

- Mint ist ein Signal und nimmt höchstens 5–10 % der Fläche ein.
- Signal Mint steht nie auf hellem Grund.
- Keine Verläufe zwischen Markenfarben; die Glas-Verläufe nutzen nur die Deckkraft der Fläche.
- Graustufen nur in Slate, Navy statt Schwarz.

#### Gemeinsame Komponentenregeln

- **Texte:** Alle sichtbaren und ARIA-Texte sind Pflicht-Props ohne Default, z. B. `label`, `closeLabel`, `confirmLabel`, `emptyText`.
- **Eingaben:**
  - emittieren `update:modelValue` und `commit` ohne Nutzlast
  - Text-, Zahl- und Datumsfeld committen bei Blur oder Enter, nur nach einer Änderung und gültigen Regeln
  - Checkbox, Toggle, Auswahl und Picker („Fertig“) committen sofort
  - bei `disable` keine Events
- **Selektoren:** jedes interaktive Element trägt `data-test`. Der Präfix kommt aus dem Prop `testId`, wo mehrere Instanzen üblich sind.
- **Icons:** immer aus `icons.<gruppe>.<name>`, nie rohe Namen.

#### Komponenten-API

| Gruppe | Komponente | Props (Auszug) | Events / Slots |
|---|---|---|---|
| inputs | `UiTextInput` | `modelValue`, `label`, `placeholder`, `rules`, `errorMessage`, `pending`, `disable`, `autogrow` | `update:modelValue`, `commit` |
| inputs | `UiNumberInput` | wie oben plus `unitLabel`, `decimals`, `min`, `max`; zeigt im Locale-Format (82,5 / 82.5), emittiert `number\|null` | wie oben |
| inputs | `UiDateInput` | `modelValue` (ISO-Datum), `label`, `pickerTitle`, `doneLabel`, `closeLabel`; zeigt im Locale-Format, Kalender im `UiSheet` | wie oben |
| inputs | `UiCheckboxInput` | `modelValue`, `label`, `description` | `update:modelValue`, `commit` |
| inputs | `UiToggleInput` | `modelValue`, `label`, `description` | `update:modelValue`, `commit` |
| inputs | `useFieldPatch` | `({ model, patch, rules?, errorText })`; `patch(payload)` liefert ein Promise, `errorText(code)` liefert Text | liefert `bind(field)` (für `v-bind` an die Eingabe inklusive `onCommit`, `pending`, `errorMessage`), `commitField(field)`, `stateFor(field)`. Unveränderte Werte werden übersprungen, veraltete Antworten verworfen, `fieldErrors`-Codes über `errorText` abgebildet. Der Helper kennt weder API noch Store. |
| inputs | `validation.js` | `rules.required(msg)`, `minLength(n,msg)`, `maxLength(n,msg)`, `number(msg)`, `min(n,msg)`, `max(n,msg)`; die Meldung ist immer Pflicht | – |
| actions | `UiActionButton` | `label`, `icon`, `tone` (`primary\|secondary\|negative\|link`), `loading`, `disable`, `to`, `block` | `click` |
| actions | `UiIconButton` | `label` (ARIA, Pflicht), `icon`, `variant` (`plain\|tint\|outline\|glass`), `count` | `click` |
| actions | `UiActionMenu` | `label`, `actions: [{ key, label, icon, tone }]` | `select(key)` |
| actions | `UiStatusBadge` | `label`, `tone` (`positive\|warning\|negative\|info\|neutral`) | – |
| actions | `UiFilterChip` | `label`, `removeLabel` | `remove` |
| actions | `UiChoiceChip` | `label`, `selected` | `update:selected` |
| actions | `UiNoticeBanner` | `title`, `description`, `tone` (`info\|warning\|negative`) | Slot default |
| actions | `UiValidationSummary` | `title`, `messages: string[]` | – |
| actions | `UiEmptyState` | `title`, `description`, `icon` | Slot `action` |
| surfaces | `UiSheet` | `modelValue`, `title`, `subtitle`, `closeLabel`; Liquid-Glass-Bottom-Sheet mit Griff, Swipe-to-close und Safe-Area | `update:modelValue`, Slots `default`, `footer` |
| surfaces | `UiConfirmDialog` | `modelValue`, `title`, `message`, `confirmLabel`, `cancelLabel`, `tone` (`negative\|primary`), `icon` | `update:modelValue`, `confirm` |
| surfaces | `UiCard` | `title`, `accent` (Streifen links), `to` | Slots `default`, `meta`, `footer`, `badge` |
| surfaces | `UiListGroup` | `caption` | Slot default |
| surfaces | `UiListRow` | `label`, `icon`, `value`, `chevron`, `selected`, `to`, `tone` (`default\|negative`) | `click` |
| surfaces | `UiPageHeader` | `title`, `subtitle`, `eyebrow` | Slots `start`, `end` (Glas-Buttons) |
| navigation | `UiSearchBar` | `modelValue`, `placeholder`, `filterLabel`, `filterCount` | `update:modelValue`, `filter` |
| navigation | `UiTabPill` | `modelValue`, `items: [{ value, label, count }]` | `update:modelValue` |
| navigation | `UiNavPill` | `items: [{ value, label, icon, to }]`, `modelValue` | `update:modelValue`; die Positionierung macht das Frame in Etappe 2 |
| navigation | `UiSelectField` | `modelValue`, `label`, `options: [{ value, label, meta }]`, `multiple`, `searchable`, `sheetTitle`, `searchPlaceholder`, `emptyText`, `closeLabel`, `removeLabel`, `addLabel`; öffnet `UiSheet`, bei `multiple` Chips | `update:modelValue`, `commit` |
| inputs | `useDirtyGuard` | `({ fieldPatch, onBlocked? })` | liefert `commitBeforeLeave()` als `Promise<boolean>`: committet offene Felder und meldet `false`, wenn noch Fehler offen sind. Einsatz in `onBeforeRouteLeave` oder `UiSheet :before-close` |
| navigation | `UiSideMenu` | `modelValue`, `title`, `closeLabel`, `items: [{ value, label, icon, to }]`; Liquid-Glass-Panel von links, Swipe-to-close, Safe-Area (das Öffnen per Randwisch macht das Frame in Etappe 2) | `update:modelValue`, `select(value)`, Slots `header`, `footer` |
| data | `UiDataTable` | `rows`, `columns` (Helfer `defineColumns`), `rowKey`, `sortBy`, `emptyTitle`, `emptyDescription`, `loading`; unter 600px Karten (`UiDataTableCard`), darüber Tabelle; `load-more` per IntersectionObserver | `update:sortBy`, `row-click`, `load-more`, Slots `cell-<name>`, `actions` |
| data | `UiDataTableSort` | Sortierung als Sheet auf dem Handy | intern |
| richText | `UiRichTextField` | `modelValue` (HTML), `label`, `placeholder`, `toolbarLabels` (Objekt mit allen Button-Labels, Pflicht), `disable`; Tiptap mit Starter-Kit, Link, Platzhalter und Tabelle; Toolbar, Link-Zeile und Tabellenmenü als Unterkomponenten | `update:modelValue`, `commit` bei Blur |
| richText | `vSanitizedHtml` | Direktive zur sicheren Anzeige von gespeichertem HTML (`dompurify`) | – |
| tracker | `UiWheel` | `modelValue`, `values: Array<number\|string>`, `label` (z. B. „kg“); Touch- und Rad-Scroll, Auswahlband | `update:modelValue` |
| tracker | `UiNumberPickerSheet` | `modelValue` (number), `title`, `unitLabel`, `min`, `max`, `step`; bei `step < 1` ganzzahliges Rad plus Nachkomma-Rad, sonst ein Rad; Direkteingabe per Tipp auf die Anzeige (`directInputHint`), `doneLabel`, `closeLabel`, `hint` | `update:modelValue`, `commit` bei „Fertig“ |
| tracker | `UiRestTimer` | `remainingSeconds`, `totalSeconds`, `running`, `label`, `totalLabel`, `minusLabel`, `plusLabel`, `skipLabel`, `pauseLabel`, `resumeLabel`; reine Anzeige (Ring) | `pause`, `resume`, `adjust(delta)`, `skip` |
| tracker | `UiTimerPill` | `remainingSeconds`, `totalSeconds`, `label` | `click` |
| tracker | `UiLineChart` | `series: [{ key, label, points: [{ x, y }], style: 'solid'\|'dashed' }]`, `xLabels`, `yUnit`, `valueFormatter`, `selectedIndex`, `emptyText`; eigenes SVG | `update:selectedIndex` |
| tracker | `UiBarChart` | `bars: [{ key, label, value }]`, `highlightKey`, `goal`, `goalLabel`, `emptyText`; eigenes SVG | – |

Timer-Overlay: Wer `UiNumberPickerSheet` öffnet, kann den Timer über der Abdunkelung sichtbar lassen. Das Sheet dunkelt nur ab, ohne fremde Inhalte zu verdecken. Die Platzierung übernimmt Etappe 5 über `z-index`; im Playground wird sie gezeigt.

### Arbeitspakete

Für alle Pakete gilt:

- Sie schreiben nur in ihre Write-Scopes.
- Jedes Paket liefert seine Komponenten, sein Gruppen-Barrel, seine Specs und seinen Playground-Abschnitt `playground/sections/<gruppe>.vue`.
- Es gelten der Pflicht-Lesestapel von oben, der Contract und die Mockups `version-1.*` der genannten Einheit.

| WP | Subagent | Ziel | Write-Scope | Modus / Start | Abnahme |
|---|---|---|---|---|---|
| WP0 Fundament | impl-foundation | Paketgerüst, Tokens, Glas, Schrift (Jost-Datei aus `landingpage/brand/fonts/` kopieren), `icons.js`, `plugin.js` mit `useUiFormat`, `index.js` mit Re-Exports der fünf Gruppen-Barrels (leer angelegt), `mountWithQuasar`, Vitest- und ESLint-Konfiguration, Playground-Gerüst mit Hell/Dunkel- und DE/EN-Umschalter plus Abschnitt „Grundlagen“ (UI-01), Root-Skripte, CI-Job | `ui-kit/**` außer `src/components/**` und `playground/sections/` außer `foundations.vue`; `package.json` (Root, nur Skripte); `.github/workflows/pull-request-qa.yaml` | sequenziell, startet nach Freigabe | `npm run lint:ui-kit` und `npm run test:ui-kit` grün (Unit-Tests für `useUiFormat`); `npm run start:ui-kit` zeigt UI-01 wie im Mockup |
| WP1 Eingaben | impl-inputs | `UiTextInput`, `UiNumberInput`, `UiDateInput`, `UiCheckboxInput`, `UiToggleInput`, `useFieldPatch`, `useDirtyGuard`, `validation.js` (UI-02) | `src/components/inputs/**`, `src/composables/useFieldPatch.js`, `src/composables/useDirtyGuard.js`, `tests/unit/dirtyGuard.spec.js`, `src/validation.js`, `tests/components/inputs/**`, `tests/unit/fieldPatch.spec.js`, `tests/unit/validation.spec.js`, `playground/sections/inputs.vue` | parallel mit WP2, startet nach WP0 | Specs je Baustein: Commit-Regeln (Blur/Enter nur nach Änderung, sofort bei Checkbox/Toggle, keine Events bei `disable`), Locale-Format DE/EN, Fehlertext. Field-Patch: nur das geänderte Feld, unverändert übersprungen, veraltete Antwort verworfen, `fieldErrors` abgebildet. `UiDateInput` nutzt vorerst `q-dialog position=bottom`; die Umstellung auf `UiSheet` folgt in WP4. |
| WP2 Aktionen und Rückmeldung | impl-actions | `UiActionButton`, `UiIconButton`, `UiActionMenu`, `UiStatusBadge`, `UiFilterChip`, `UiChoiceChip`, `UiNoticeBanner`, `UiValidationSummary`, `UiEmptyState` (UI-02) | `src/components/actions/**`, `tests/components/actions/**`, `playground/sections/actions.vue` | parallel mit WP1, startet nach WP0 | Specs: Töne, Lade- und Sperrzustand, ARIA-Label, Menüauswahl, Chip-Events; Primär-Button-Regel je Modus (Klasse/Token) |
| WP3 Flächen und Listen | impl-surfaces | `UiSheet`, `UiConfirmDialog`, `UiCard`, `UiListGroup`, `UiListRow`, `UiPageHeader` (UI-03) | `src/components/surfaces/**`, `tests/components/surfaces/**`, `playground/sections/surfaces.vue` | parallel mit WP5, startet nach WP2 (nutzt `UiIconButton`, `UiActionButton`) | Specs: Öffnen und Schließen, Swipe-to-close (Touch-Events), Bestätigen und Abbrechen, Zeile mit `selected`/`to`/`tone`; Safe-Area-Paddings vorhanden |
| WP4 Navigation und Auswahl | impl-navigation | `UiSearchBar`, `UiTabPill`, `UiNavPill`, `UiSideMenu`, `UiSelectField`; `UiDateInput` auf `UiSheet` umstellen (UI-02, UI-03) | `src/components/navigation/**`, `tests/components/navigation/**`, `playground/sections/navigation.vue`, zusätzlich `src/components/inputs/uiDateInput.vue` und seine Spec | parallel mit WP6, startet nach WP1 und WP3 | Specs: Suche, Filter-Count, Tab-Wechsel, Nav aktiv, Seitenmenü öffnen/schließen/auswählen, Select einfach und mehrfach mit Suche, leer und Commit |
| WP5 Timer und Diagramme | impl-charts | `UiRestTimer`, `UiTimerPill`, `UiLineChart`, `UiBarChart` (UI-04) | `src/components/tracker/uiRestTimer.vue`, `uiTimerPill.vue`, `uiLineChart.vue`, `uiBarChart.vue`, deren Specs, `playground/sections/trackerCharts.vue` | parallel mit WP3, startet nach WP2 | Specs: Restzeit-Anzeige mm:ss, Events, Ringfortschritt; Diagramm mit Achsen, Auswahl und Tooltip, leerer Zustand, gestrichelte Serie, Ziellinie und Highlight |
| WP6 Picker | impl-pickers | `UiWheel`, `UiNumberPickerSheet` (UI-04) | `src/components/tracker/uiWheel.vue`, `uiNumberPickerSheet.vue`, deren Specs, `playground/sections/trackerPickers.vue` | parallel mit WP4, startet nach WP3 | Specs: Rad per Touch und Wheel, Doppelrad bei `step < 1`, Direkteingabe mit Komma und Punkt, Grenzen min/max, Commit bei „Fertig“, kein Commit beim Schließen ohne „Fertig“ |
| WP9 Datentabelle | impl-data | `UiDataTable`, `UiDataTableCard`, `UiDataTableSort`, `UiDataTableActions`, `defineColumns` nach VELO, im Corporate Design | `src/components/data/**`, `tests/components/data/**`, `playground/sections/data.vue` | parallel mit WP4 und WP6, startet nach WP2 und WP3 | Specs: Karten unter 600px, Tabelle darüber, Sortierung, Leerzustand, `row-click`, `load-more` |
| WP10 Rich Text | impl-richtext | `UiRichTextField` mit Toolbar, Link-Zeile und Tabellenmenü, Editor-Helfer, `vSanitizedHtml`; Tiptap- und `dompurify`-Abhängigkeiten im Kit | `src/richText/**`, `tests/components/richText/**`, `tests/unit/sanitizedHtml.spec.js`, `playground/sections/richText.vue`, `ui-kit/package.json` (nur die Abhängigkeitsblöcke) | parallel mit WP3 und WP5, startet nach WP1 und WP2 | Specs: Formatieren per Toolbar, Link setzen und entfernen, Tabelle einfügen, Commit bei Blur, `disable`, Sanitizer entfernt Skripte und Event-Handler |
| WP7 Doku | impl-docs | `ui-kit/ai-instructions/` (`index`, `component-map`, `saving`, `validation`, `design-tokens` mit Corporate-Design-Regeln, `icons`, `init`). `AGENTS.md`: Kit-Pflicht und Kit-Kandidaten-Regel, Autosave-Abschnitt auf `useFieldPatch`. `PROJECT-SPECIFIC.md`: R-12. `vue-guidance.md`: Dark-Theme-Abschnitt und Autosave-Beispiel. `.ai/detail-instructions/color-schema.md` und `icon-map.md` verweisen aufs Kit. `frontend-tests-guidance.md`: Kit-Specs. Roadmap: Status und Entscheidungen. | die genannten Doku-Dateien und `ui-kit/ai-instructions/**` | sequenziell, startet nach WP4, WP5, WP6, WP9 und WP10 | Doku deckt jede exportierte Komponente ab; keine Verweise auf `start-welcome.vue` oder BRALE-Farben mehr |

Reihenfolge:

1. WP0
2. WP1 und WP2 parallel
3. WP3, WP5 und WP10 parallel
4. WP4, WP6 und WP9 parallel
5. WP7

Danach folgt die Qualitätskette.

### Umsetzungsstand

**WP0 ✅ (2026-12-05)**

- Lint und Tests grün, Abdeckung 100 %.
- Zusätze zum Contract:
  - Tokens `--ui-line-strong`, `--ui-on-tone` und `--ui-glass-tint`
  - Schrift-Tokens `--ui-font-family`, `--ui-font-11..28` (17 = 17,5px) und `--ui-weight-light/regular/medium`
  - `--ui-touch-min`, `--ui-row-height`
  - Hilfsklassen `.ui-eyebrow` und `.ui-num`
- **Test-Helfer:** `mountWithQuasar(component, { locale = ref('de-DE'), dark = true, global, ...mountOptions })` liefert `{ wrapper, locale }`. Das Aufräumen übernimmt `tests/setup/vitestSetup.js` automatisch.
- **Playground-Abschnitte:**
  - Konvention: `playground/sections/<datei>.vue` mit mehrteiligem `name` und Option `title`, ohne eigene Hauptüberschrift.
  - Hilfskomponenten gehören in `playground/<gruppe>/`, nicht nach `sections/`.
  - Der Locale-Ref wird per `inject(uiLocaleKey)` aus `src/plugin.js` geholt.
- **Icon-Gruppen:**
  - `action`: add, edit, delete, copy, share, more, close, play, pause, skip, tap
  - `navigation`: back, chevronLeft/Right/Down/Up, menu, training, plans, history, statistics, calendar, profile, profileOutline
  - `status`: positive, warning, warningOutline, negative, error, info, infoOutline, finished
  - `data`: trend, list, target, duration
  - `form`: search, filter, check, checkboxMark, date, dropdown
  - `tracker`: workout, exercise, muscle, cable
  - Parallel laufende Pakete ändern `src/constants/icons.js` nicht. Fehlende Icons melden sie im Bericht, der Koordinator ergänzt sie zwischen den Wellen.
- **Root:** `standard.ignore` enthält `**/ui-kit/**`, sonst würde `lint:backend` das Kit linten. Neue Versionen: vite 8, vitest 5, eslint 10, quasar 2.36, @quasar/extras 2.1.

**WP2 ✅**

- Alle neun Aktionsbausteine fertig, Abdeckung 100 %.
- `UiActionMenu` und `UiFilterChip` haben ein `testId` als Präfix.
- `UiActionMenu` reicht `variant` als Attribut an den Trigger-`UiIconButton` durch.

**WP1 ✅**

- Alle fünf Eingaben fertig, dazu `useFieldPatch`, `useDirtyGuard` und `validation.js`. Abdeckung 100 %.
- `uiFieldFrame.vue` ist ein interner Rahmen und steht nicht im Barrel.
- `useFieldPatch` liefert zusätzlich `dirty`, `pending`, `hasErrors`, `errorMessages` und `commitDirtyFields()`. `bind()` gibt `rules` nur aus, wenn Regeln gesetzt sind.
- `onBlocked(errorMessages)` bekommt die Meldungen als Array.
- Zahlenfeld:
  - `update:modelValue` kommt erst beim Commit.
  - Gerundet wird auf `decimals`, begrenzt auf `min`/`max`.
  - Formatiert wird ohne Tausenderpunkt, damit „1.250“ nicht als 1,25 zurückgelesen wird.
- Datumsfeld: gespeichert wird nur über „Fertig“, die Woche beginnt immer am Montag.
- Koordinator-Fix: Quasar nutzt `iconSet: mdi-v7` in Playground und `mountWithQuasar`, sonst erscheinen die Kalenderpfeile als Text.

**WP5 ✅**

- Timer, Timer-Pille, Linien- und Balkendiagramm fertig, dazu der Rechenhelfer `chartMath.js`. Abdeckung 100 %.
- `points[].x` ist der Index in `xLabels`. `yUnit` erscheint nur im Tooltip.
- Offener Punkt für die Review: Beim Button „Überspringen“ steht das Icon links, im Mockup rechts. Grund: `UiActionButton` kann kein Icon auf der rechten Seite.

**WP3 ✅**

- Sheet, Dialog, Karte, Listen-Gruppe, Listen-Zeile und Seitenkopf fertig.
- Abdeckung 100 % für Zeilen, Statements und Funktionen, 98,4 % für Branches.
- `UiListRow` hat zusätzlich einen Slot `end` vor dem Chevron. `UiSheet` hat `beforeClose`.
- Offene Punkte für die Review:
  - Der negative Bestätigen-Button ist die weiche Variante, im Mockup ist er flächig rot.
  - `vue-router` ist im Kit nicht als peerDep eingetragen, obwohl `to` einen `router-link` rendert.

**WP6 ✅**

- `UiWheel` und `UiNumberPickerSheet` fertig, dazu der Helfer `pickerValues.js`. Abdeckung 100 %.
- Schrittregel: Bei `step < 1` gibt es ein Ganzzahl-Rad und ein Nachkomma-Rad. `step` muss 1 teilen, der Validator `isValidStep` prüft das.
- Offener Punkt für die Review: „Fertig“ sitzt als breiter Button unten im Sheet, im Mockup oben rechts. Grund: `UiSheet` hat keinen Slot für Aktionen im Kopf.

**WP9 ✅**

- `UiDataTable`, `UiDataTableActions` und `defineColumns` fertig. Karte und Sort-Sheet bleiben intern. Abdeckung 100 % (Branches 98,5 %).
- Die Sortierung ist gesteuert: Die Tabelle emittiert nur `update:sortBy`, der Aufrufer sortiert. Neue Spalte = aufsteigend, erneuter Klick dreht die Richtung.
- Karten unter 600px Containerbreite (ResizeObserver), sonst `<table>` statt `q-table` (keine Quasar-Standardtexte). `load-more` nach Svenja-Muster.
- `row-click` ist als Prop `onRowClick` deklariert, damit Zeilen nur mit Zuhörer klickbar wirken. Zeilenaktionen laufen über den Slot `actions`.
- Koordinator: Icons `data.sort`, `data.sortAscending`, `data.sortDescending` ergänzt und statt der Chevron-Platzhalter eingesetzt.

**WP10 ✅**

- `UiRichTextField` (Tiptap 3: StarterKit mit Link, TableKit, Placeholder) und `vSanitizedHtml` (eigene DOMPurify-Instanz) fertig. Abdeckung 100 %.
- `toolbarLabels` ist ein Pflichtobjekt mit 17 Schlüsseln. Ein leeres Dokument wird als `''` emittiert; `commit` kommt bei Blur nach einer Änderung.
- Tiptap- und DOMPurify-Pakete sind optionale peerDeps (Lizenzen MIT bzw. MPL-2.0 OR Apache-2.0).
- Koordinator: Icon-Gruppe `richText` in `icons.js` übernommen, Brückendatei `richTextIcons.js` gelöscht.

**WP4 ✅**

- `UiSearchBar`, `UiTabPill`, `UiNavPill`, `UiSideMenu` und `UiSelectField` fertig; `UiDateInput` öffnet den Kalender jetzt im `UiSheet`. Abdeckung 100 %, im Browser bei 420px hell und dunkel geprüft.
- `UiDateInput` hat ein neues Pflicht-Prop `closeLabel` für den Schließen-Button des Sheets. Koordinator: in beiden Playground-Stellen nachgetragen.
- `UiSelectField`: `sheetTitle`, `closeLabel`, `emptyText` Pflicht; `searchPlaceholder`, `removeLabel`, `addLabel` nur mit `searchable` bzw. `multiple`.
- `UiSideMenu`: Klick sendet `select(value)`, dann `update:modelValue(false)`; Wischen nach links schließt ab 80px.

**Sichtprüfung Koordinator (420px, dunkel und hell)**

- Aktionen, Datentabelle (Kartenansicht), Navigation und Rich Text entsprechen den Mockups; keine Vue-Warnungen in der Konsole.
- Offener Punkt für die Review: Im Rich-Text-Inhalt erscheinen Fett und Überschrift mit Gewicht 600–700. Das Corporate Design nutzt in der App 300/400/500.

**WP7 ✅**

- `ui-kit/ai-instructions/` (`index`, `component-map`, `saving`, `validation`, `design-tokens`, `icons`, `init`) angelegt, aus dem Quellcode abgeleitet.
- `AGENTS.md`, `PROJECT-SPECIFIC.md` (R-12), `vue-guidance.md` (Theme, Kit First, Autosave-Beispiel), `color-schema.md`, `icon-map.md`, `frontend-tests-guidance.md` und Roadmap angepasst. `npm run lint` grün.
- Bewusst nicht geändert: `docs/modul-1-uebungen.md` nennt noch `start-welcome.vue`; das ist das historische Modul-Dokument des alten Frontends.

### PR-Review-Befunde (Runde 1, 2026-12-05)

Orchestrierte Review mit fünf Prüfern (Eingaben, Flächen/Navigation, Tracker/Daten, Rich Text, Paket/Tokens/Doku). Alle Prüfer konvergiert, Lint und 333 Tests grün. Mittlere Befunde vom Koordinator am Code bestätigt. Keine Sicherheitslücke (XSS in Anzeige und Link-Eingabe abgefangen).

Mittel:

- R-01 `useFieldPatch.js:72`: Dirty-Guard wartet nicht auf ein laufendes Speichern; ein Fehler danach geht verloren. → Promise je Feld merken und zurückgeben.
- R-02 `uiNumberInput.vue:95`: Zahlen-Entwurf ist für `useFieldPatch` unsichtbar (Wisch-Schließen verliert den Wert, Regel-Fehler blockiert den Guard nicht).
- R-03 `uiSelectField.vue:44`: Tipp auf den Pfeil öffnet das Sheet nicht.
- R-04 `uiSelectField.vue:74`: Auswahlzustand für Screenreader unsichtbar.
- R-05 `chartMath.js:37`, `useUiFormat.js:25`: Bruchteil-Sekunden zeigen `1:23.4000…`, `remaining > total` verzerrt den Ring. → `Math.ceil`, Verhältnis auf [0, 1] begrenzen.
- R-06 `uiWheel.vue:5`: Rad ohne zugänglichen Namen.
- R-07 `_tokens.scss:104`: Helle Status-Töne unter WCAG AA (3,2–4,3 : 1).
- R-08 `useRichTextEditor.js:93`: Link ohne Schema wird relativ gespeichert. → `https://` voranstellen.
- R-09 `uiSheet.vue` / `uiSideMenu.vue`: Wisch-Logik doppelt. → interner `useSwipeToClose`.

Niedrig:

- R-10 Regel-Fehler während laufendem Speichern löscht `pending`.
- R-11 Schalter/Checkbox: Beschreibung nicht vorgelesen; Felder ohne `aria-invalid`/`aria-describedby`.
- R-12 Kein DOM-Test, der Kit-Eingaben mit `useFieldPatch.bind` verbindet.
- R-13 Bestätigungsdialog: negativer Button weich statt flächig rot (Mockup).
- R-14 `vue-router` fehlt als optionale peerDep.
- R-15 Tippflächen unter 44px (Auswahl „Hinzufügen“, Tabs, Link-URL-Feld).
- R-16 Kein Test für das Veto über Hintergrund/Escape im Sheet.
- R-17 Link übernehmen schließt still, wenn nichts gesetzt wird.
- R-18 Rich Text: Fett 700, Überschriften 1–6 erlaubt. → Gewicht 500, nur H3.
- R-19 Rich-Text-Label nicht mit dem Editor verbunden.
- R-20 Rich Text serialisiert pro Tastendruck doppelt.
- R-21 „Überspringen“-Icon links statt rechts (Mockup). → `iconRight` in `UiActionButton`.
- R-22 „Fertig“ im Zahlen-Sheet unten statt oben rechts (Mockup). → Kopf-Slot in `UiSheet`.
- R-23 Diagramme ohne `role="img"` und Namen.
- R-24 Doppelrad teilt negative Werte falsch. → `min >= 0` dokumentieren.
- R-25 `load-more`-Vertrag nicht dokumentiert.
- R-26 `aria-sort="descending"` ungetestet.
- R-27 `UiSelectField` und `UiRichTextField` haben kein `pending`, obwohl `bind` es liefert.
- R-28 `AGENTS.md`: Commit-Regeln und Testbefehle passen nicht zum Kit.
- R-29 `vue-guidance.md`: alte Desktop-/Roh-Quasar-Muster; Glas-Liste in `design-tokens.md` unvollständig.
- R-30 Scrim-CSS dreifach. → Token `--ui-scrim`.
- R-31 Ungenutzte Icons `form.checkboxMark`, `navigation.chevronDown`.

Fix-Planung (disjunkte Write-Scopes):

- Fix A Eingaben: R-01, R-02, R-10, R-11, R-12.
- Fix B Flächen/Navigation/Tokens: R-03, R-04, R-07, R-09, R-13, R-15 (Auswahl, Tabs), R-16, R-27 (Select), R-30, dazu der Kopf-Slot für R-22.
- Fix C Tracker/Daten: R-05, R-06, R-23, R-26, dazu `iconRight` für R-21.
- Fix D Rich Text: R-08, R-15 (Link-Feld), R-17, R-18, R-19, R-20, R-27 (Rich Text).
- Koordinator: R-14, R-31, danach R-22 im Zahlen-Sheet, Doku-Nachzug R-24, R-25, R-28, R-29 und neue Props.

**Fix-Stand (Runde 1)**

- Alle Befunde R-01 bis R-31 umgesetzt (Fix A–D und Koordinator). R-26 war schon abgedeckt, ein Umschalt-Test kam dazu.
- Bewusste Restpunkte:
  - Zahlenfeld: Steht nicht parsebarer Text im Feld und gibt es eine `number`-Regel, speichert der Guard den letzten parsebaren Wert statt zu blockieren.
  - `UiNumberPickerSheet` verlangt `integerLabel`/`fractionLabel` auch bei ganzzahligem `step` (keine Textstandards im Kit).
  - `UiSheet` verlangt `closeLabel` auch, wenn `header-actions` den Schließen-Button ersetzt.
  - Im dunklen Modus ist der Text des roten Bestätigen-Buttons Navy (`--ui-on-tone`), im Mockup weiß.
- Verifikation: `npm run lint:ui-kit` grün, `npm run test:ui-kit` 44 Dateien, 369 Tests, Abdeckung 100/99,81/100/100. Playground bei 420px geprüft: „Fertig“ oben rechts im Zahlen-Sheet, keine Vue-Warnungen nach frischem Laden.

**Restpunkte nach Doku-Nachzug (bewusst offen, niedrig)**

- `UiSelectField` und `UiRichTextField` reichen das `aria` des Feldrahmens (`aria-invalid`/`aria-describedby`) nicht ans Steuerelement weiter.
- `useFieldPatch.bind` liefert `rules`; Select und Rich Text haben keine `rules`-Prop, das Attribut fällt aufs Wurzelelement durch.
- „Fertig“ steht im Datums-Sheet unten (Mockup UI-02), im Zahlen-Sheet oben rechts (Mockup UI-04).
- Chip entfernen bei Mehrfachauswahl committet sofort (in `saving.md` als Ausnahme dokumentiert).
- Schlussprüfung: `npm run lint` (Repo-Root) grün, `npm run test:ui-kit` 369 Tests grün.

### Verifikation und Review (Pflichtkette)

| Schritt | Agent | Inhalt |
|---|---|---|
| Verification | verify-agent | `npm run lint`, `npm run test:ui-kit` mit Abdeckung; der Playground startet; Screenshot je Abschnitt hell und dunkel mit `capture.mjs`, verglichen mit den Mockups `version-1.png`. Backend und altes Frontend bleiben unberührt (`git diff --stat`). |
| Review | review-agent | Plan-Treue: Contract, Corporate-Design-Regeln, Commit-Regeln, keine Text-Defaults, keine Abhängigkeit von API oder Store |
| PR Review | pr-review-agent | Skill `pr-review-orchestrated`; Findings mit ID, Schwere, Datei und Empfehlung kommen in diesen Plan (Abschnitt „Findings“) |
| Findings Validation | validation-agent | frischer Kontext, jedes Finding als `valid`, `rejected` oder `needs regrouping` |
| Fix Planning und Fix Agents | fix-planner, fix-agents | nur validierte Findings, Write-Scopes getrennt |
| Final Verification | final-verify-agent | Lint und Tests erneut; jedes Finding ist behoben oder bewusst verworfen |

### Testbefehle

- `npm run lint`: Backend-Gate, altes Frontend und neu `lint:ui-kit`
- `npm run test:ui-kit`: Vitest im Kit mit v8-Abdeckung. Schwelle 95 % für Statements, Lines und Functions, 90 % für Branches, gemessen auf `ui-kit/src/**`.
- Für gezielte Läufe `.only` setzen und danach wieder entfernen (`AGENTS.md`).

### Commit-Umfang

- Committet werden der Plan und die Mockups `version-1.*` als Design-Referenz.
- Die verworfenen `version-2.*` werden vor dem Commit gelöscht (Owner hat den Vorschlag mit „Der Rest passt“ freigegeben).

## Definition of Done

- **Abdeckung des Scopes:**
  - Visuelle Übersicht: erledigt und freigegeben (UI-01 bis UI-04)
  - Paket, Tokens, Glas, Schrift, Icons, Plugin, Playground, CI: WP0
  - Eingaben und Feld-PATCH: WP1
  - VELO-Bausteine (Aktionen, Badges, Hinweise, Leerzustand): WP2
  - Dialoge, Karte, Listen und Sheet: WP3
  - Tab-Pille, Suche, Auswahl als Sheet und Glas-Pille unten: WP4
  - Timer und Diagramm (Linie und Balken): WP5
  - Zahlen- und Gewichtsauswahl: WP6
  - Datentabelle: WP9
  - Rich-Text: WP10
  - Seitenmenü: WP4
  - Dirty-Guard: WP1
  - Agenten-Doku: WP7
- Jede Komponente entspricht dem Mockup `version-1` ihrer Einheit, und zwar im dunklen und im hellen Modus.
- Keine Komponente enthält einen festen Text. DE und EN laufen über Props und `createUiKit({ locale })`.
- Commit-Regeln, Mint-Regel, Navy statt Schwarz und `prefers-reduced-transparency` sind in Tests bzw. in der Review geprüft.
- Getestet wird mit `npm run test:ui-kit` (Komponenten- und Unit-Specs) und `npm run lint`. Backend und Provider sind nicht betroffen, deshalb laufen `test:ci` und `test:provider` nicht.
- Die angenommenen Punkte 4 bis 14 und 16 im Register wurden dem Owner vor der Freigabe gezeigt.
- Unverändert bleiben `srv/`, `prisma/`, `test/` und das alte `frontend/`.
- Die Roadmap ist aktualisiert: Status Etappe 1 und neue Entscheidungen.

## Needs Decision

–
