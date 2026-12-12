import { afterEach, describe, expect, it, vi } from 'vitest'
import de from '../src/i18n/de.js'
import en from '../src/i18n/en.js'

// Dotted paths of all texts, e.g. 'workout.unknownExercise'
const keyPaths = (messages, prefix = '') => Object.entries(messages).flatMap(([key, value]) =>
  typeof value === 'object' ? keyPaths(value, `${prefix}${key}.`) : [`${prefix}${key}`])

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

  it('has the same texts in German and English', () => {
    expect(keyPaths(en)).toEqual(keyPaths(de))
  })

  it('names an unknown exercise with one shared text', () => {
    expect(keyPaths(de).filter(path => path.endsWith('unknownExercise'))).toEqual(['workout.unknownExercise'])
  })
})
