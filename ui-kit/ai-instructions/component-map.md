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
| `UiSelectField` | Single or multi select, always opens a sheet | **`label`**, **`options`** `[{ value, label, meta? }]`, **`sheetTitle`**, **`closeLabel`**, **`emptyText`**, `multiple`, `searchable`, `searchPlaceholder` (with `searchable`), `removeLabel`/`addLabel` (with `multiple`), `pending`; sheet list is a `listbox` with `option` rows (`aria-selected`) | Single: on selection; multiple: once when the sheet closes, removing a chip commits immediately | `ui-select-field`, `-arrow`, `-search`, `-options`, `-add`, `-pending` (multiple only), `-empty`, `-option-<value>`, `-option-<value>-check` |
| `UiRichTextField` (`./rich-text`) | HTML text (Tiptap: bold, italic, heading H3 only, lists, link, table); editor labelled by `aria-labelledby` | **`label`**, **`toolbarLabels`** (see below), `placeholder`, `pending` | Blur after a change; empty document emits `''` | `ui-rich-text-field`, `-content`, `-<toolbarKey>`, `-link-url`, `-link-apply`, `-unlink`, `-pending` |

Links: an address without scheme gets `https://`; a rejected address (e.g. `javascript:`) keeps the link row open; without a selection the address is inserted as linked text.

`toolbarLabels` needs all 17 keys: `toolbar`, `bold`, `italic`, `heading`, `bulletList`, `orderedList`, `link`, `unlink`, `linkUrl`, `linkApply`, `table`, `tableMenu`, `addRow`, `addColumn`, `deleteRow`, `deleteColumn`, `deleteTable`.

## Composables, Helpers, Directives

| Export | Use |
| --- | --- |
| `useFieldPatch`, `useDirtyGuard` | Field save and leave guard, see [saving.md](./saving.md) |
| `rules`, `validate` (`./validation`) | See [validation.md](./validation.md) |
| `useUiFormat()` | `formatNumber(value, { decimals })`, `parseNumber(text)`, `formatDate(iso)`, `formatDuration(seconds)` (m:ss, rounded up to whole seconds) in the locale from `createUiKit` |
| `createUiKit({ locale })` | Plugin, see [init.md](./init.md) |
| `icons` | See [icons.md](./icons.md) |
| `defineColumns(columns)` | Column definitions for `UiDataTable` |
| `vSanitizedHtml` (`./rich-text`) | `v-sanitized-html="html"` renders stored HTML through DOMPurify (headings: `h3` only). Never use `v-html` for user HTML |

## Actions and Feedback

| Component | Use | Props (required **bold**) | Events / Slots | `data-test` |
| --- | --- | --- | --- | --- |
| `UiActionButton` | Every text action | **`label`**, `icon`, `iconRight`, `tone` (`primary\|secondary\|negative\|link`), `loading`, `disable`, `to`, `block` | `click` | `ui-action-button` |
| `UiIconButton` | Icon-only action | **`label`** (ARIA), **`icon`**, `variant` (`plain\|tint\|outline\|glass`), `count` | `click` | `ui-icon-button`, `-count` |
| `UiActionMenu` | Overflow menu | **`label`**, **`actions`** `[{ key, label, icon, tone? }]`, `testId` | `select(key)` | `ui-action-menu-trigger`, `-item-<key>` |
| `UiStatusBadge` | Status display | **`label`**, `tone` (`positive\|warning\|negative\|info\|neutral`) | – | `ui-status-badge` |
| `UiFilterChip` | Active filter | **`label`**, **`removeLabel`**, `testId` | `remove` | `ui-filter-chip`, `-remove` |
| `UiChoiceChip` | Selectable chip | **`label`**, `selected` | `update:selected` | `ui-choice-chip` |
| `UiNoticeBanner` | Hint or warning | **`title`**, `description`, `tone` (`info\|warning\|negative`) | slot default | `ui-notice-banner` |
| `UiValidationSummary` | List of open errors | **`title`**, **`messages`** `string[]` | – | `ui-validation-summary-message` |
| `UiEmptyState` | No data / no results | **`title`**, **`icon`**, `description` | slot `action` | `ui-empty-state` |

## Surfaces and Lists

| Component | Use | Props (required **bold**) | Events / Slots | `data-test` |
| --- | --- | --- | --- | --- |
| `UiPageHeader` | Page title | **`title`**, `subtitle`, `eyebrow` | slots `start`, `end` (glass icon buttons) | `ui-page-header`, `-title`, `-start`, `-end` |
| `UiCard` | Content card | **`title`**, `accent`, `to` | slots default, `meta`, `badge`, `footer` | `ui-card`, `-title`, `-meta`, `-footer` |
| `UiListGroup` | Grouped list | `caption` | slot default | `ui-list-group`, `-caption` |
| `UiListRow` | Touch row | **`label`**, `icon`, `value`, `chevron`, `selected`, `to`, `tone` (`default\|negative`) | `click`, slot `end` | `ui-list-row`, `-label`, `-value`, `-chevron` |
| `UiSheet` | Liquid-glass bottom sheet, swipe to close, safe area | **`title`**, **`closeLabel`**, `subtitle`, `beforeClose` (returns `false` to stay open) | `v-model`, slots default, `footer`, `header-actions` (top right, replaces the close button) | `ui-sheet`, `-close`, `-header-actions`, `-body`, `-footer` |
| `UiConfirmDialog` | Confirmation, especially delete | **`title`**, **`message`**, **`confirmLabel`**, **`cancelLabel`**, **`icon`**, `tone` (`negative\|primary`) | `v-model`, `confirm` | `ui-confirm-dialog`, `-confirm`, `-cancel` |

## Navigation

| Component | Use | Props (required **bold**) | Events / Slots | `data-test` |
| --- | --- | --- | --- | --- |
| `UiSearchBar` | Search with filter button | **`placeholder`**, **`filterLabel`**, `filterCount` | `v-model`, `filter` | `ui-search-bar`, `-input`, `-filter` |
| `UiTabPill` | Segmented local tabs | **`items`** `[{ value, label, count? }]` | `v-model` | `ui-tab-pill-<value>`, `-<value>-count` |
| `UiNavPill` | Bottom glass navigation (positioned by the app frame) | **`items`** `[{ value, label, icon, to? }]` | `v-model` | `ui-nav-pill-<value>` |
| `UiSideMenu` | Glass panel from the left, swipe left to close | **`title`**, **`closeLabel`**, **`items`** `[{ value, label, icon, to? }]` | `v-model`, `select(value)` then closes; slots `header`, `footer` | `ui-side-menu`, `-close` |

## Tracker

| Component | Use | Props (required **bold**) | Events | `data-test` |
| --- | --- | --- | --- | --- |
| `UiWheel` | Scroll wheel for values | **`modelValue`**, **`values`**, **`ariaLabel`**, `label`, `formatter` | `update:modelValue` | `ui-wheel`, `-row`, `-label` |
| `UiNumberPickerSheet` | Weight/reps picker; `step < 1` adds a decimal wheel (`step` must divide 1, only for `min >= 0`); "done" sits top right in the header | **`modelValue`**, **`title`**, **`unitLabel`**, **`min`**, **`max`**, **`step`**, **`doneLabel`**, **`closeLabel`**, **`directInputHint`**, **`integerLabel`**, **`fractionLabel`** (wheel names, used only with `step < 1` but always required), `hint`, `open` | `update:modelValue`, `update:open` (`v-model:open`), `commit` only on "done" | `ui-number-picker-sheet-display`, `-input`, `-done` |
| `UiRestTimer` | Rest timer ring (display only, timing lives in the app); `remainingSeconds` shows rounded up to whole seconds, ring clamped to [0, 1] | **`remainingSeconds`**, **`totalSeconds`**, **`running`**, **`label`**, **`totalLabel`**, **`minusLabel`**, **`plusLabel`**, **`skipLabel`**, **`pauseLabel`**, **`resumeLabel`** | `pause`, `resume`, `adjust(delta)`, `skip` | `ui-rest-timer`, `-toggle`, `-minus`, `-plus`, `-skip` |
| `UiTimerPill` | Compact running timer; rounding and ring as `UiRestTimer` | **`remainingSeconds`**, **`totalSeconds`**, **`label`** | `click` | `ui-timer-pill` |
| `UiLineChart` | Trend chart (own SVG) | **`series`** `[{ key, label, points: [{ x, y }], style: 'solid'\|'dashed' }]` (`x` = index in `xLabels`), **`xLabels`**, **`yUnit`** (tooltip only), **`valueFormatter`**, **`emptyText`**, **`ariaLabel`** (SVG `role="img"`), `selectedIndex` | `update:selectedIndex` | `ui-line-chart`, `-svg`, `-tooltip`, `-empty` |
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
