# Icons

Use only the kit registry `src/constants/icons.js` (Material Design Icons v7).

```js
import { icons } from '@schwarzentracker/ui-kit'
```

## Groups

| Group | Use | Names |
| --- | --- | --- |
| `icons.action` | Buttons, menus | add, remove (minus, one less), edit, delete, copy, favorite, favoriteOutline, external, retry, discard, share, more, close, play, pause, skip, tap, reorder (drag handle), undo, view, camera |
| `icons.navigation` | Header, nav pill, side menu, chevrons | back, chevronLeft/Right/Up, menu, logout, language, training, plans, history, statistics, calendar, profile, profileOutline |
| `icons.status` | Badges, banners, confirm dialogs | positive, warning, warningOutline, negative, error, exclamation, info, infoOutline, finished |
| `icons.data` | Tables, empty states, metrics | trend, list, target, duration, sort, sortAscending, sortDescending, note, description |
| `icons.form` | Inputs, search, filter | search, filter, check, date, dropdown |
| `icons.tracker` | Training domain | workout, exercise, muscle, cable, category, equipment, rest, sets, reps, weight, day, feedbackClean (thumb up), feedbackIssue (thumb down), record (trophy), finish (flag, finishing a workout) |

## Rules

- Pass `icons.<group>.<name>`, never raw names like `'mdi-plus'` in app or component code.
- A new icon is added only in `icons.js` (right group, semantic name, `mdi-` value), never inline.
- Name by meaning (`delete`), not by shape (`trashCan`).
