# Design Tokens and Corporate Design

Sources: `src/css/_tokens.scss`, `_glass.scss`, `_typography.scss`. Tokens are CSS variables `--ui-*` on `body`. Use tokens in app CSS, never hex values or Quasar color classes like `grey-8`.

## Modes

- Dark is the default: plain `body` and `body.body--dark`. Light: `body.body--light`, switched only through Quasar `Dark.set(false)`.
- Role tokens change per mode; components use roles, not brand tokens.
- `--q-primary` follows the mode: Signal Mint dark, Mint 600 light.

## Tokens

| Group | Tokens |
| --- | --- |
| Brand | `--ui-navy-900` #040D16, `--ui-navy-800` #0E1B2A, `--ui-slate-500` #5B6B7D, `--ui-slate-300` #8FA0B3, `--ui-paper` #F4F6F8, `--ui-white`, `--ui-mint-signal` #00FFC2, `--ui-mint-600` #00A884, `--ui-mint-deep` #007A62 |
| Roles | `--ui-bg`, `--ui-surface`, `--ui-surface-raised`, `--ui-text`, `--ui-text-muted`, `--ui-line`, `--ui-line-strong`, `--ui-accent` (graphics), `--ui-accent-text`, `--ui-accent-soft`, `--ui-primary-bg`, `--ui-primary-on`, `--ui-on-tone` |
| Status (app colors, not brand) | `--ui-positive`, `--ui-warning`, `--ui-negative`, `--ui-info`, each with `-soft`; light tones reach at least 4.5:1 on `-soft` and Paper |
| Scrim | `--ui-scrim` behind sheets, dialogs and the side menu: Navy 900 at 62 % (dark) / 32 % (light) |
| Glass | `--ui-glass-surface`, `--ui-glass-tint`, `--ui-glass-blur`, `--ui-glass-highlight`, `--ui-glass-edge`, `--ui-glass-shadow` |
| Radius | `--ui-radius-sm` 8, `-button` 10, `-card` 14, `-menu` 18, `-sheet` 24, `-panel` 28, `-pill` |
| Space | `--ui-space-1..7` = 4/8/12/16/20/24/32 |
| Type | `--ui-font-family` (Jost), `--ui-font-11/12/13/14/15/16/17/20/28` (17 = 17.5px), `--ui-weight-light/regular/medium` |
| Touch | `--ui-touch-min` 44px, `--ui-row-height` 52px |

| Mode | Background | Surface | Text | Primary button |
| --- | --- | --- | --- | --- |
| Dark | Navy 900 | Navy 800 | White / Slate 300 | Mint with Navy text |
| Light | White | Paper | Navy 900 / Slate 500 | Navy with white text |

Helper classes: `.ui-eyebrow` (11px, uppercase, .18em tracking, muted), `.ui-num` (weight 500, `tabular-nums`), `.ui-glass`, `.ui-glass--liquid`.

## Corporate Design Rules

- Brand colors are Navy, Slate and Mint.
- Mint is a signal, not a surface color: at most 5–10 % of a screen.
- Signal Mint (`--ui-mint-signal`) only on dark backgrounds. On light backgrounds use Mint 600 for graphics and Deep Mint for text; `--ui-accent` and `--ui-accent-text` already switch per mode.
- No gradients between brand colors. Glass gradients only vary the opacity of one surface color.
- Grays only from Slate; Navy instead of black.
- Jost weights: large title 300, headings, labels and text 400, numbers and buttons 500. No 200 or bold.
- Radii: card 14, button and field 10; sheets, menus and panels as in the table.
- Touch targets at least 44px; safe areas through `env(safe-area-inset-*)` (sheet, dialog, `UiAppFrame` for top and bottom, `UiAppPage` for left and right; each edge has exactly one owner).

## Glass

- Glass only on floating or framing surfaces: nav pill, tab pill, search bar, sheets, side menu, action menu, confirm dialog, rest timer, timer pill, toast, header buttons (`UiIconButton variant="glass"`). Lists, groups, cards and forms stay opaque.
- `.ui-glass`: flat glass for bars. `.ui-glass--liquid`: floating glass with highlight, edge and shadow.
- `prefers-reduced-transparency: reduce` replaces glass with `--ui-surface` and no blur. Do not override this fallback.
