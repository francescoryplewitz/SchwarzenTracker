import { afterEach, describe, expect, it, vi } from 'vitest'

const loadWithDeviceLanguage = async (language) => {
  vi.stubGlobal('navigator', { language })
  vi.resetModules()
  return import('../src/i18n/index.js')
}

describe('i18n', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts in German on a German device', async () => {
    const { i18n, kitLocale } = await loadWithDeviceLanguage('de-AT')

    expect(i18n.global.locale.value).toBe('de')
    expect(kitLocale.value).toBe('de-DE')
    expect(document.documentElement.lang).toBe('de')
  })

  it('starts in English on any other device', async () => {
    const { i18n, kitLocale } = await loadWithDeviceLanguage('fr-FR')

    expect(i18n.global.locale.value).toBe('en')
    expect(kitLocale.value).toBe('en-US')
    expect(document.documentElement.lang).toBe('en')
  })
})
