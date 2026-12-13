# App Init

The kit has no build step: the app compiles `ui-kit/src` itself (Vite with `@vitejs/plugin-vue` and `@quasar/vite-plugin`).

## Dependency

```json
"dependencies": {
  "@schwarzentracker/ui-kit": "file:../ui-kit"
}
```

Peer dependencies the app installs: `vue`, `quasar`, `@quasar/extras`. Components with `to` render a `router-link`, so the app also needs `vue-router` (optional peer).

Only for `@schwarzentracker/ui-kit/rich-text` (optional peers): `@tiptap/core`, `@tiptap/vue-3`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extensions`, `@tiptap/extension-table`, `dompurify`. Apps that never import `./rich-text` skip them.

## Boot

```js
import { createApp, ref } from 'vue'
import { Dark, Quasar } from 'quasar'
import iconSet from 'quasar/icon-set/mdi-v7'
import '@quasar/extras/mdi-v7/mdi-v7.css'
import 'quasar/dist/quasar.css'
import '@schwarzentracker/ui-kit/style.scss'
import { createUiKit } from '@schwarzentracker/ui-kit'

const locale = ref('de-DE') // 'de-DE' | 'en-US', kept in sync with i18n

createApp(App)
  .use(Quasar, { plugins: { Dark }, iconSet, config: { dark: true } })
  .use(createUiKit({ locale }))
  .mount('#app')
```

- `style.scss` once, after Quasar CSS: tokens, Jost font, base, glass.
- `iconSet: mdi-v7` is required, otherwise Quasar internals (calendar arrows) render as text.
- `config: { dark: true }`: dark is the default; light via `Dark.set(false)` ([design-tokens.md](./design-tokens.md)).
- `createUiKit({ locale })` provides number and date formatting (`useUiFormat`). It is the only global kit setting; all texts come through props.

## Tests

Kit specs use `ui-kit/tests/setup/mountWithQuasar.js`; app specs mount the same way (Quasar with `Dark` and `mdi-v7`, plus `createUiKit`):

```js
const { wrapper, locale } = mountWithQuasar(UiNumberInput, {
  props: { label: 'Gewicht', modelValue: 82.5 },
  locale: ref('en-US'), // default de-DE
  dark: true,           // default true
  attachTo: document.body // for sheets and dialogs
})
```

Select elements through `data-test` ([component-map.md](./component-map.md)). Test rules: `.ai/detail-instructions/frontend-tests-guidance.md`.
