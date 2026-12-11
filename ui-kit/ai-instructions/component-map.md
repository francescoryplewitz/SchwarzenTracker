# Component Map

Required texts are props without default; the app passes them (DE/EN). Column `data-test` shows the default prefix; where a `testId` prop exists, pass your own prefix when the component appears more than once.

## Inputs

All inputs: `v-model`, emit `commit` without payload, accept `errorMessage`, `pending`, `disable` and emit nothing while disabled. Wire them with `fieldPatch.bind(field)` ([saving.md](./saving.md)).

Accessibility: text, number, date, checkbox and toggle set `aria-invalid` and `aria-describedby` (error line) while an error shows; checkbox and toggle also describe themselves by `description`. Fields with a label above the control (text, number, date, select, rich text) render it with id `<inputId>-label`.

| Component | Use | Props (required **bold**) | Commit | `data-test` |
| --- | --- | --- | --- | --- |
| `UiTextInput` | Text, textarea with `autogrow` | **`label`**, `placeholder`, `rules`, `autogrow` | Blur or Enter after a change and valid rules; with `autogrow` blur only | `ui-text-input`, `-error` |
| `UiNumberInput` | Number in locale format (82,5 / 82.5), emits `number\|null` | **`label`**, `placeholder`, `unitLabel`, `decimals`, `min`, `max`, `rules` | `update:modelValue` while typing, only for parsable text: parsed, rounded to `decimals`, clamped to `min`/`max`. `commit` on blur or Enter after an edit and with valid rules | `ui-number-input`, `-unit`, `-error` |
| `UiDateInput` | ISO date, calendar in `UiSheet`, week starts Monday | **`label`**, **`pickerTitle`**, **`doneLabel`**, **`closeLabel`**, `placeholder`, `rules` | Only on "done" (sheet footer) | `ui-date-input`, `-done`, `-error` |
| `UiCheckboxInput` | Boolean with optional description | **`label`**, `description` | Immediately | `ui-checkbox-input`, `-error` |
| `UiToggleInput` | Prominent boolean switch | **`label`**, `description` | Immediately | `ui-toggle-input`, `-error` |
| `UiSelectField` | Single or multi select, always opens a sheet. `appearance="row"` renders it as list row for `UiListGroup` (`icon`, label left, chosen labels comma-separated right, chevron; error as red second line, spinner while pending; no chips) | **`label`**, **`options`** `[{ value, label, meta? }]`, **`sheetTitle`**, **`closeLabel`**, **`emptyText`**, `multiple`, `searchable`, `searchPlaceholder` (with `searchable`), `removeLabel`/`addLabel` (with `multiple` as field), `pending`, `appearance` (`field\|row`), `icon` (row); sheet list is a `listbox` with `option` rows (`aria-selected`) | Single: on selection; multiple: once when the sheet closes, removing a chip commits immediately | `ui-select-field` (row: plus `-label`, `-value`, `-description`, `-chevron`), `-arrow`, `-search`, `-options`, `-add`, `-pending` (field: multiple only; row: also single), `-empty`, `-option-<value>`, `-option-<value>-check` |
| `UiRichTextField` (`./rich-text`) | HTML text (Tiptap: bold, italic, heading H3 only, lists, link, table); editor labelled by `aria-labelledby` | **`label`**, **`toolbarLabels`** (see below), `placeholder`, `pending` | Blur after a change; empty document emits `''` | `ui-rich-text-field`, `-content`, `-<toolbarKey>`, `-link-url`, `-link-apply`, `-unlink`, `-pending` |

Links: an address without scheme gets `https://`; a rejected address (e.g. `javascript:`) keeps the link row open; without a selection the address is inserted as linked text.

`toolbarLabels` needs all 17 keys: `toolbar`, `bold`, `italic`, `heading`, `bulletList`, `orderedList`, `link`, `unlink`, `linkUrl`, `linkApply`, `table`, `tableMenu`, `addRow`, `addColumn`, `deleteRow`, `deleteColumn`, `deleteTable`.

## Composables, Helpers, Directives

| Export | Use |
| --- | --- |
| `useFieldPatch`, `useDirtyGuard` | Field save and leave guard, see [saving.md](./saving.md) |
| `rules`, `validate` (`./validation`) | See [validation.md](./validation.md) |
| `useUiToast()` | `show({ message, actionLabel?, onAction?, icon?, timeout? })` shows one toast (a new one replaces it), closes after `timeout` ms (default 5000) or after the action ran; `hide()`. Rendered by `UiToast` |
| `useUiFormat()` | `formatNumber(value, { decimals })`, `parseNumber(text)`, `formatDate(iso)`, `formatDuration(seconds)` (m:ss, rounded up to whole seconds) in the locale from `createUiKit` |
| `createUiKit({ locale })` | Plugin, see [init.md](./init.md) |
| `icons` | See [icons.md](./icons.md) |
| `defineColumns(columns)` | Column definitions for `UiDataTable` |
| `vSanitizedHtml` (`./rich-text`) | `v-sanitized-html="html"` renders stored HTML through DOMPurify (headings: `h3` only). Never use `v-html` for user HTML |

## Actions and Feedback

| Component | Use | Props (required **bold**) | Events / Slots | `data-test` |
| --- | --- | --- | --- | --- |
| `UiActionButton` | Every text action; `pill` for a text action in the header row next to glass icon buttons (e.g. "Fertig" in a sort mode) | **`label`**, `icon`, `iconRight`, `tone` (`primary\|secondary\|negative\|link`), `loading`, `disable`, `to`, `block`, `pill` | `click` | `ui-action-button` |
| `UiIconButton` | Icon-only action | **`label`** (ARIA), **`icon`**, `variant` (`plain\|tint\|outline\|glass`), `count`, `active` (accent color for a toggled on state, e.g. set favorite star) | `click` | `ui-icon-button`, `-count` |
| `UiActionMenu` | Overflow menu | **`label`**, **`actions`** `[{ key, label, icon, tone? }]`, `variant` (trigger, as `UiIconButton`), `testId` | `select(key)` | `ui-action-menu-trigger`, `-item-<key>` |
| `UiStatusBadge` | Status display; `dot=false` for compact tags like "Eigene" | **`label`**, `tone` (`positive\|warning\|negative\|info\|neutral`), `dot` (default `true`) | – | `ui-status-badge` |
| `UiFilterChip` | Active filter | **`label`**, **`removeLabel`**, `testId` | `remove` | `ui-filter-chip`, `-remove` |
| `UiChoiceChip` | Selectable chip | **`label`**, `selected` | `update:selected` | `ui-choice-chip` |
| `UiNoticeBanner` | Hint or warning | **`title`**, `description`, `tone` (`info\|warning\|negative`) | slot default | `ui-notice-banner` |
| `UiValidationSummary` | List of open errors | **`title`**, **`messages`** `string[]` | – | `ui-validation-summary-message` |
| `UiEmptyState` | No data / no results | **`title`**, **`icon`**, `description` | slot `action` | `ui-empty-state` |
| `UiToast` | Short confirmation at the bottom with at most one action (e.g. "Bankdrücken auf Platz 2 · Rückgängig"), glass, polite live region, safe area bottom; above the nav pill when the frame has a `bottom` slot. Place it **once** inside `UiAppFrame` (default slot, next to the router view) and show toasts with `useUiToast()`; texts come with each `show` call | – | – | `ui-toast-region`, `ui-toast`, `-message`, `-icon`, `-action` |

## Surfaces and Lists

| Component | Use | Props (required **bold**) | Events / Slots | `data-test` |
| --- | --- | --- | --- | --- |
| `UiAppFrame` | App shell: fixed header row (no bar, controls float; safe area top/left/right) as 3-column grid; `UiAppPage` teleports its `start`/`actions` into this row and while a page has `start` the frame hides its own `start` (back replaces menu), page area below, fixed bottom slot (safe area bottom) for `UiNavPill`. Owns the top and bottom safe areas: page top padding always includes the top safe area and matches the header (smaller with all header slots empty), page bottom padding always includes the bottom safe area plus room for the pill when `bottom` is used | `testId` | slots `start`, `center` (e.g. `UiStatusBadge`), `end`, default (page), `bottom` | `ui-app-frame`, `-header`, `-start`, `-center`, `-end`, `-page`, `-bottom` |
| `UiAppPage` | Page wrapper inside `UiAppFrame`: `UiPageHeader` title, left/right padding with safe areas, plain bottom spacing (no top or bottom safe area, the frame owns them) | **`title`**, `subtitle`, `testId` | slots default, `start` (e.g. glass back button), `actions`; inside `UiAppFrame` both go into the frame header row (`start` replaces the frame start), standalone into the page header bar | `ui-app-page`, `-header`, `-header-title`, `-header-subtitle`, `-header-start`, `-header-end` |
| `UiPageHeader` | Page title | **`title`**, `subtitle`, `eyebrow` | slots `start`, `end` (glass icon buttons) | `ui-page-header`, `-title`, `-start`, `-end` |
| `UiCard` | Content card | **`title`**, `accent`, `to` | slots default, `meta`, `badge`, `footer` | `ui-card`, `-title`, `-meta`, `-footer` |
| `UiListGroup` | Grouped list | `caption` | slot default | `ui-list-group`, `-caption` |
| `UiListRow` | Touch row; `description` is a muted second line cut off with an ellipsis, with `wrap` it wraps over several lines instead (e.g. a plan description); `note` is a wrapping line in the negative tone below it (e.g. why an entry failed); `number` shows a position in the icon field instead of `icon`; `valueMuted` dims the value further (a default that applies while no own value is set); `clickable=false` for display-only rows (no button, no focus, no `click`) | **`label`**, `icon`, `number`, `description`, `wrap`, `note`, `value`, `valueMuted`, `chevron`, `selected`, `clickable` (default `true`), `to`, `tone` (`default\|accent\|negative`; `accent` for a call-to-action row like "Übung hinzufügen": text and icon in the accent colour) | `click`, slots `badge` (next to the label, e.g. `UiStatusBadge`), `end` (e.g. star `UiIconButton` with `@click.stop`) | `ui-list-row`, `-number`, `-label`, `-description`, `-note`, `-value`, `-chevron` |
| `UiSortableList` | Reorder a list by dragging the handle on the right of each row (touch and mouse, the handle drags at once, no long press) or with arrow up/down on the focused handle. The lifted row follows the finger with accent glow and shadow, the other rows make room, a dashed placeholder marks the drop position. Own surface like `UiListGroup` (do not wrap it in one); fill the slot with a display-only `UiListRow` (`number`, `clickable=false`). The list never changes `items`: reorder your data in `reorder` | **`items`** (each with unique `id`), **`handleLabel`** (ARIA of every handle), `caption`, `testId` | `reorder(ids, { id, index })` after every drop that changes the order (new id order, moved row with its new index); slot default `{ item, index }` | `ui-sortable-list`, `-caption`, `-item-<id>`, `-handle-<id>`, `-placeholder` |
| `UiFieldRow` | Value row of a detail page in `UiListGroup`. Display only by default (no chevron, not clickable); with `editable` a tap opens a `UiSheet` with the default slot (one kit input). Close after a commit through the slot prop `close`; it runs `beforeClose` like the close button and the swipe. `muted` dims the value (e.g. "Standard · 1:30"); `description` adds a second line below the label, with `wrap` it wraps (e.g. label "Beschreibung", the text as `description`, no `value`) | **`label`**, `icon`, `description`, `wrap`, `value`, `muted`, `editable`, `sheetTitle`/`closeLabel` (**required** with `editable`), `beforeClose` (returns `false` to stay open, e.g. `commitBeforeLeave`) | slot default `{ close }` | `ui-field-row`, `-label`, `-description`, `-value`, `-chevron`, `-sheet`, `-sheet-close` |
| `UiSheet` | Liquid-glass bottom sheet, swipe to close, safe area | **`title`**, **`closeLabel`**, `subtitle`, `beforeClose` (returns `false` to stay open) | `v-model`, slots default, `footer`, `header-actions` (top right, replaces the close button) | `ui-sheet`, `-close`, `-header-actions`, `-body`, `-footer` |
| `UiConfirmDialog` | Confirmation, especially delete | **`title`**, **`message`**, **`confirmLabel`**, **`cancelLabel`**, **`icon`**, `tone` (`negative\|primary`) | `v-model`, `confirm` | `ui-confirm-dialog`, `-confirm`, `-cancel` |

## Navigation

| Component | Use | Props (required **bold**) | Events / Slots | `data-test` |
| --- | --- | --- | --- | --- |
| `UiSearchBar` | Search, with a filter button only when `filterLabel` is set | **`placeholder`**, `filterLabel` (without it no filter button), `filterCount` | `v-model`, `filter` | `ui-search-bar`, `-input`, `-filter` |
| `UiTabPill` | Segmented local tabs | **`items`** `[{ value, label, count? }]` | `v-model` | `ui-tab-pill-<value>`, `-<value>-count` |
| `UiNavPill` | Bottom glass navigation (place it in the `bottom` slot of `UiAppFrame`) | **`items`** `[{ value, label, icon, to? }]` | `v-model` | `ui-nav-pill-<value>` |
| `UiSideMenu` | Glass panel from the left, swipe left to close; `count` shows a counter like `UiIconButton count` (hidden at 0) | **`title`**, **`closeLabel`**, **`items`** `[{ value, label, icon, to?, count? }]` | `v-model`, `select(value)` then closes; slots `header`, `footer` | `ui-side-menu`, `-close`, `-<value>-count` |

## Tracker

| Component | Use | Props (required **bold**) | Events | `data-test` |
| --- | --- | --- | --- | --- |
| `UiWheel` | Scroll wheel for values | **`modelValue`**, **`values`**, **`ariaLabel`**, `label`, `formatter` | `update:modelValue` | `ui-wheel`, `-row`, `-label` |
| `UiNumberPickerSheet` | Weight/reps picker; `step < 1` adds a decimal wheel (`step` must divide 1, only for `min >= 0`); "done" sits top right in the header. `emptyLabel` adds a footer action that commits `null` (e.g. "Kein Ziel", "Standard"); with `modelValue` `null` the wheels start at `emptyStart` (default `min`, e.g. the default rest) and "done" without moving a wheel or typing a value only closes (no `update:modelValue`, no `commit`). `range` shows two coupled wheels for `modelValue` `[min, max]` (min never above max: turning min above max pulls max along and the other way round; only `step >= 1`, no direct input, no `emptyLabel`) | **`modelValue`** (`number`, `[min, max]` with `range`, `null` with `emptyLabel`), **`title`**, **`unitLabel`**, **`min`**, **`max`**, **`step`**, **`doneLabel`**, **`closeLabel`**, **`directInputHint`**, **`integerLabel`**, **`fractionLabel`** (wheel names, used only with `step < 1` but always required), `hint`, `open`, `emptyLabel`, `emptyStart`, `range`, `minLabel`/`maxLabel` (wheel names and headings) and `rangeSeparator` (text between the wheels, e.g. "bis"), all three **required** with `range` | `update:modelValue`, `update:open` (`v-model:open`), `commit` only on "done" (not on an untouched `null`) or the empty action | `ui-number-picker-sheet-display`, `-input`, `-done`, `-empty`, `-wheel`, `-integer`, `-fraction`, `-min`, `-max` |
| `UiRestTimer` | Rest timer ring (display only, timing lives in the app); `remainingSeconds` shows rounded up to whole seconds, ring clamped to [0, 1] | **`remainingSeconds`**, **`totalSeconds`**, **`running`**, **`label`**, **`totalLabel`**, **`minusLabel`**, **`plusLabel`**, **`skipLabel`**, **`pauseLabel`**, **`resumeLabel`** | `pause`, `resume`, `adjust(delta)`, `skip` | `ui-rest-timer`, `-toggle`, `-minus`, `-plus`, `-skip` |
| `UiTimerPill` | Compact running timer; rounding and ring as `UiRestTimer` | **`remainingSeconds`**, **`totalSeconds`**, **`label`** | `click` | `ui-timer-pill` |
| `UiLineChart` | Trend chart (own SVG) | **`series`** `[{ key, label, points: [{ x, y }], style: 'solid'\|'dashed' }]` (`x` = index in `xLabels`), **`xLabels`**, **`yUnit`** (tooltip only), **`valueFormatter`**, **`emptyText`**, **`ariaLabel`** (SVG `role="img"`), `selectedIndex` | `update:selectedIndex` | `ui-line-chart`, `-svg`, `-tooltip`, `-empty` |
| `UiMuscleMap` | Body map (own SVG), front and back side by side. Keys `CHEST`, `BACK`, `SHOULDERS`, `BICEPS`, `TRICEPS`, `FOREARMS`, `ABS`, `OBLIQUES`, `QUADS`, `HAMSTRINGS`, `GLUTES`, `CALVES`. Intensity = value / largest value, continuous mint with glow; 0 or missing is dimmed. Not interactive: one `role="img"`; interactive: muscles are buttons (`aria-label`, `aria-pressed`, Enter/Space), the back copy of shoulders, forearms and calves is no second tab stop | **`labels`** (key → text), **`ariaLabel`**, **`frontLabel`**, **`backLabel`**, `values` (key → number), `selected`, `interactive`, `showLegend`, `legend` (`dots`: names of the active muscles; `bars`: name, bar relative to the largest value and the value, e.g. sets per muscle group, title and bars only when a value is above 0; both largest value first), `legendTitle` (eyebrow above the bars), `legendUnitLabel` (unit after each bar value, read out only), `untrainedLabel` (line "<label>: <muscles without value>" in `labels` order), `testId`; with `legend="bars"` pass `legendTitle`, `legendUnitLabel` and `untrainedLabel` | `select(key)` (only with `interactive`) | `ui-muscle-map`, `-figures`, `-front`, `-back`, `-<front\|back>-<KEY>`, `-legend`, `-legend-<KEY>`, `-legend-<KEY>-bar`, `-legend-title`, `-untrained` |
| `UiBarChart` | Weekly bars with goal line | **`bars`** `[{ key, label, value }]`, **`emptyText`**, **`ariaLabel`** (SVG `role="img"`), `highlightKey`, `goal`, `goalLabel` | – | `ui-bar-chart`, `-svg`, `-bar-<key>`, `-goal`, `-empty` |

## Data

| Component | Use | Props (required **bold**) | Events / Slots | `data-test` |
| --- | --- | --- | --- | --- |
| `UiDataTable` | Lists with columns: cards below 600px container width, table above | **`rows`**, **`columns`** (`defineColumns`), **`emptyTitle`**, `emptyDescription`, `rowKey` (`id`), `sortBy` `{ name, descending }`, `loading`; with sortable columns `sortLabel`, `sortSheetTitle`, `closeLabel`; with slot `actions` `actionsLabel` | `update:sortBy` (caller sorts), `row-click(row)`, `load-more`; slots `cell-<name>` `{ row, column, value }`, `actions` `{ row }` | `ui-data-table`, `-row-<key>`, `-card-<key>`, `-sort-<name>`, `-sort-button` |
| `UiDataTableActions` | Row actions inside slot `actions` | **`row`**, **`label`**, **`actions`** (as `UiActionMenu`) | `select(key, row)` | `ui-data-table-actions-trigger`, `-item-<key>` |

`load-more` fires while the list end is visible and `loading` is false, again after each finished load. Toggle `loading` around every fetch; after the last page stop handling `load-more` (otherwise it loops or stalls).

Column shape: `{ name, label, field?, format?(value, row), sortable?, align?, primary?, secondary? }`. `field` defaults to `name` and may be a function; `primary`/`secondary` are title and subtitle of the mobile card.

## Missing Building Block

If no component fits, follow the kit candidate rule in [index.md](./index.md): build it in `ui-kit/src/components/<group>/` with spec and playground section, then use it.
