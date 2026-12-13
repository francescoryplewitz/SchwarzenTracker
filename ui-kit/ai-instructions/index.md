# UI Kit Agent Index

`ui-kit/` (`@schwarzentracker/ui-kit`) is the only source of building blocks for the new mobile app. Pages compose kit components; they do not create local base buttons, inputs, lists, sheets, dialogs or generic CSS.

## Reading List

1. [component-map.md](./component-map.md): which component for which need, props, events, slots, required texts.
2. [saving.md](./saving.md): commit events, `useFieldPatch`, `useDirtyGuard`.
3. [validation.md](./validation.md): `rules`, `validate`, 422 `fieldErrors`.
4. [design-tokens.md](./design-tokens.md): tokens and corporate design rules.
5. [icons.md](./icons.md): icon registry.
6. [init.md](./init.md): wiring the kit into an app and into tests.

## Imports

```js
import { UiTextInput, UiActionButton, useFieldPatch, icons } from '@schwarzentracker/ui-kit'
import { rules } from '@schwarzentracker/ui-kit/validation'
import { UiRichTextField, vSanitizedHtml } from '@schwarzentracker/ui-kit/rich-text'
```

## Rules

- Every visible and ARIA text is a required prop without default. Pass German or English text from the app (i18n), never rely on kit defaults.
- Inputs emit `update:modelValue` and `commit`; save through `useFieldPatch` ([saving.md](./saving.md)).
- Icons only from `icons.<group>.<name>` ([icons.md](./icons.md)).
- Colors only through `--ui-*` tokens ([design-tokens.md](./design-tokens.md)); no hex values in app code.
- Select tests through `data-test`; components that appear several times take a `testId` prefix.
- Kit candidate rule: UI that recurs (or obviously will) is built in the kit first, with spec and playground section, then used in the app. Do not build a local generic variant in a page.
- Every app screen is `UiAppFrame` (once, in the app root) around `UiAppPage` (per page); do not add own fixed headers, bottom bars or safe-area padding. Short confirmations go through `useUiToast()` and the one `UiToast` in the frame.
- The playground (`npm run start:ui-kit`) is reference and demo only; never mount it in the app.
