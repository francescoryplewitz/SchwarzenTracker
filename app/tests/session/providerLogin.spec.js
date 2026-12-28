import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { setPlatform } from '../mocks/capacitor/core.js'
import { answerAppleSignIn, appleCalls, cancelAppleSignIn } from '../mocks/capacitor/appleSignIn.js'
import { cancelGoogleSignIn, googleCalls } from '../mocks/capacitor/googleSignIn.js'
import { isSignInCanceled, signInWithApple, signInWithGoogle } from '../../src/session/providerLogin.js'

// The owner enters the real ids later; the empty state has its own tests
const ids = vi.hoisted(() => ({ appleServiceId: 'com.schwarzentracker.app.signin', appleRedirectUrl: '', googleWebClientId: '' }))
vi.mock('../../src/session/providerIds.js', () => ({
  get appleServiceId () { return ids.appleServiceId },
  get appleRedirectUrl () { return ids.appleRedirectUrl },
  get googleWebClientId () { return ids.googleWebClientId }
}))

const sha256 = text => createHash('sha256').update(text).digest('hex')

beforeEach(() => {
  ids.appleRedirectUrl = 'https://example.com/apple'
  ids.googleWebClientId = 'web.apps.googleusercontent.com'
})

describe('providerLogin', () => {
  describe('Apple', () => {
    it('gives Apple the hash of the nonce and returns the raw value', async () => {
      const { nonce, idToken, authorizationCode } = await signInWithApple()

      const [{ method, options }] = appleCalls()
      expect(method).toBe('signIn')
      expect(nonce).toMatch(/^[0-9a-f]{64}$/)
      expect(options).toEqual({ scopes: ['EMAIL', 'FULL_NAME'], nonce: sha256(nonce) })
      expect({ idToken, authorizationCode }).toEqual({ idToken: 'apple-id-token', authorizationCode: 'apple-code' })
    })

    it('uses a new nonce for every sign-in', async () => {
      expect((await signInWithApple()).nonce).not.toBe((await signInWithApple()).nonce)
    })

    it('returns the name of the first sign-in', async () => {
      answerAppleSignIn({ givenName: 'Anna', familyName: 'Muster' })

      expect(await signInWithApple()).toMatchObject({ firstName: 'Anna', lastName: 'Muster' })
    })

    it('signs in on Android with the service id, the redirect address and a state', async () => {
      setPlatform('android')

      const { idToken } = await signInWithApple()

      const [initialize, signIn] = appleCalls()
      expect(initialize).toEqual({ method: 'initialize', options: { clientId: 'com.schwarzentracker.app.signin' } })
      expect(signIn.options.redirectUrl).toBe('https://example.com/apple')
      expect(signIn.options.state).toMatch(/^[0-9a-f]{64}$/)
      expect(idToken).toBe('apple-id-token')
    })

    it('rejects an answer with a foreign state on Android', async () => {
      setPlatform('android')
      answerAppleSignIn({ state: 'foreign' })

      await expect(signInWithApple()).rejects.toThrow('foreign state')
    })

    it('fails on Android without a redirect address instead of opening Apple', async () => {
      setPlatform('android')
      ids.appleRedirectUrl = ''

      await expect(signInWithApple()).rejects.toThrow('not configured')
      expect(appleCalls()).toEqual([])
    })
  })

  describe('Google', () => {
    it('signs in with the web client id and without a nonce', async () => {
      expect(await signInWithGoogle()).toEqual({ idToken: 'google-id-token' })

      expect(googleCalls()).toEqual([
        { method: 'initialize', options: { clientId: 'web.apps.googleusercontent.com' } },
        { method: 'signIn', options: undefined }
      ])
    })

    it('fails without the web client id instead of opening Google', async () => {
      ids.googleWebClientId = ''

      await expect(signInWithGoogle()).rejects.toThrow('not configured')
      expect(googleCalls()).toEqual([])
    })
  })

  it('tells a closed dialog from an error', async () => {
    cancelAppleSignIn()
    cancelGoogleSignIn()

    expect(isSignInCanceled(await signInWithApple().catch(error => error))).toBe(true)
    expect(isSignInCanceled(await signInWithGoogle().catch(error => error))).toBe(true)
    expect(isSignInCanceled(new Error('Network'))).toBe(false)
  })
})
