import { createApp, ref } from 'vue'
import { Dark, Quasar } from 'quasar'
import iconSet from 'quasar/icon-set/mdi-v7'
import '@quasar/extras/mdi-v7/mdi-v7.css'
import 'quasar/dist/quasar.css'
import '../src/style.scss'
import { createUiKit } from '../src/index.js'
import PlaygroundApp from './playgroundApp.vue'

const locale = ref('de-DE')

createApp(PlaygroundApp)
  .use(Quasar, { plugins: { Dark }, iconSet, config: { dark: true } })
  .use(createUiKit({ locale }))
  .mount('#app')
