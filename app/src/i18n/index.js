import { ref } from 'vue'
import { createI18n } from 'vue-i18n'
import de from './de.js'
import en from './en.js'

const kitLocales = { de: 'de-DE', en: 'en-US' }

export const locales = Object.keys(kitLocales)

const deviceLocale = () => navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en'

export const i18n = createI18n({
  legacy: false,
  locale: deviceLocale(),
  fallbackLocale: 'de',
  messages: { de, en }
})

// Screen readers read the start language until the profile language is applied
document.documentElement.lang = i18n.global.locale.value

// Number and date formatting of the kit follows the app language
export const kitLocale = ref(kitLocales[i18n.global.locale.value])

export function setLocale (locale) {
  i18n.global.locale.value = locale
  kitLocale.value = kitLocales[locale]
  document.documentElement.lang = locale
}
