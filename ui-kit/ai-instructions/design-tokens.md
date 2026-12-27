# Design Tokens and Corporate Design

Sources: `src/css/_tokens.scss`, `_glass.scss`, `_typography.scss`. Tokens are CSS variables `--ui-*` on `body`. Use tokens in app CSS, never hex values or Quasar color classes like `grey-8`.

## Modes

- Dark is the default: plain `body` and `body.body--dark`. Light: `body.body--light`, switched only through Quasar `Dark.set(false)`.
- Role tokens change per mode; components use roles, not brand tokens.
- `--q-primary` is Mint in both modes.

## Tokens

The kit is deliberately small: three base colours plus one mint, three radii, two spacings, two font sizes (plus the nav label), two weights. Do not add tokens or raw values; shades come only from transparency (`color-mix` with `transparent` or with Navy/White).

Component styles use only these tokens for radius, spacing and colour: no literal `border-radius` (except `50%` circles), no `gap`, `padding` or `margin` other than `0`, `--ui-space-small` and `--ui-space-large`, no hex or `rgb()` colours. Floating elements take their shadow from `--ui-glass-shadow`. The few exceptions are geometry, not rhythm: the 2–5px inset of a selection lens or button inside a capsule and the grab handle offset of the sheet.

| Group | Tokens |
| --- | --- |
| Brand | `--ui-navy-900` #040D16, `--ui-slate-500` #5B6B7D, `--ui-white`, `--ui-mint` #00A884 |
| Roles | `--ui-bg`, `--ui-surface`, `--ui-text`, `--ui-text-muted`, `--ui-line`, `--ui-line-strong`, `--ui-accent` (graphics), `--ui-accent-text`, `--ui-accent-soft`, `--ui-primary-bg`, `--ui-primary-on` |
| Status (app colors, not brand) | `--ui-positive`, `--ui-warning`, `--ui-negative`, `--ui-info`, each with `-soft`; light tones reach at least 4.5:1 on `-soft` and white |
| Scrim | `--ui-scrim` behind sheets, dialogs and the side menu: Navy 900 at 62 % (dark) / 32 % (light) |
| Glass | `--ui-glass-fill` (one flat colour), `--ui-glass-blur`, `--ui-glass-edge` (hairline), `--ui-glass-shadow`; `--ui-lens` marks the selected item on glass (active tab, current menu entry) |
| Group | `--ui-group` (calm surface of cards, groups, tiles), `--ui-group-edge` (hairline edge), `--ui-divider` (hairline between rows) |
| Radius | `--ui-radius` 10 for fields and small controls, `--ui-radius-large` 26 for cards, groups and panels (also sheets, the confirm dialog and the action menu), `--ui-radius-round` for capsules and circles (buttons, chips, nav capsule, toast, counters) |
| Space | `--ui-space-small` 8 between neighbouring elements, `--ui-space-large` 16 for visual distance (page edges, card padding, between blocks) |
| Type | `--ui-font-family` (Jost), `--ui-font-text` 15 (all text: labels, secondary lines, buttons, sheet and dialog titles; secondary text differs only by `--ui-text-muted`), `--ui-font-title` 28 (page titles, large numbers), `--ui-font-label` 11 (only labels under the nav capsule icons and counters); `--ui-weight-regular` 400, `--ui-weight-medium` 500 |
| Touch | `--ui-touch-min` 44px, `--ui-row-height` 52px |

| Mode | Background | Surface | Text | Primary button |
| --- | --- | --- | --- | --- |
| Dark | Navy 900, flat | Group White 5.5 %, floating glass (fallback White 6 % on Navy) | White / White 64 % | Mint glass with Navy text |
| Light | Slate 7 % on White, flat | Group White 75 %, floating glass (fallback White) | Navy 900 / Slate 500 | Mint glass with Navy text |

Helper classes: `.ui-eyebrow` (15px, weight 500, muted, no uppercase), `.ui-num` (weight 500, `tabular-nums`), `.ui-glass`, `.ui-group`, and the spacing classes `.ui-mt-small`, `.ui-mt-large`, `.ui-mb-small`, `.ui-mb-large` (see component-map.md).

## Corporate Design Rules

- Brand colors are Navy, Slate and Mint.
- Mint is a signal, not a surface color: at most 5–10 % of a screen.
- One mint for both modes. Mint text on white reaches only 3:1, so `--ui-accent-text` is Navy in light mode; muted text in dark mode is white at 64 % because Slate 500 on Navy reaches only 3.5:1.
- No gradients between brand colors. Glass gradients only vary the opacity of one surface color.
- Grays only from Slate 500 and transparency; Navy instead of black.
- Jost weights: 400 for text and titles, 500 for emphasis, numbers, buttons and sheet/dialog titles. Nothing else.
- Three radii (10, 26, round), nothing in between. Letter spacing and uppercase are not used.
- Touch targets at least 44px; safe areas through `env(safe-area-inset-*)` (sheet, dialog, `UiAppFrame` for top and bottom, `UiAppPage` for left and right; each edge has exactly one owner).

## Glass and Groups

- Floating elements use the one liquid glass recipe `.ui-glass` (one flat fill, blur behind, hairline edge, soft shadow): nav capsule, tab pill, search bar, side menu, rest timer, timer pill. Sheets, menus, the toast and the confirm dialog use a solid raised surface instead (no fake glass). Nothing glows: `UiActionButton` is a tinted fill with a colored edge (primary solid mint), `UiIconButton` is a thin rim (`outline`) or flat mint (`tint`), chips and the switch are flat mint. Do not build other glass variants.
- Content in the page flow is calm, not glass: `.ui-group` (`UiCard`, `UiListGroup`, `UiNoticeBanner` tinted by its tone, `UiEmptyState`, `UiSortableList`) with radius 26, a hairline edge and hairline dividers. Never put a group inside glass or glass inside a group (no card in card).
- Icons in rows stand free and muted, without a square behind them.
- Highlighted containers get a mint (or warning) edge, never a coloured stripe.
- The page background is the flat `--ui-bg`. No gradients anywhere in the kit: no colour gradients, no ambient light, no light top edges. Surfaces are one flat colour. Components and pages never paint their own page background. The only exception is the start page of the app (`startPage.vue`): its image glows and fades into the background (Owner 2026-12-23).
- `prefers-reduced-transparency: reduce` replaces glass and groups with `--ui-surface`, no blur. Do not override this fallback.
