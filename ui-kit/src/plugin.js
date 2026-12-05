export const uiLocaleKey = Symbol('uiLocale')

export function createUiKit ({ locale }) {
  return {
    install (app) {
      app.provide(uiLocaleKey, locale)
    }
  }
}
