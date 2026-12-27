// Native sign-in dialogs of Apple and Google. They only return the credentials, session.js sends them to the server.
import { Capacitor } from '@capacitor/core'
import { AppleSignIn, ErrorCode, SignInScope } from '@capawesome/capacitor-apple-sign-in'
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in'
import { appleRedirectUrl, appleServiceId, googleWebClientId } from './providerIds.js'

const toHex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
const randomHex = () => toHex(crypto.getRandomValues(new Uint8Array(32)))
const sha256Hex = async text => toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))

// Both plugins reject with the same code when the user closes the dialog
export const isSignInCanceled = error => error.code === ErrorCode.SignInCanceled

// Without its id a plugin reports a misleading cancel or crashes the native app
function requireId (id) {
  if (id === '') {
    throw new Error('The provider login is not configured')
  }
}

// Android shows Apple's web page, so the answer must carry the state of this request
async function openAppleOnAndroid (options) {
  requireId(appleRedirectUrl)
  const state = randomHex()
  await AppleSignIn.initialize({ clientId: appleServiceId })
  const result = await AppleSignIn.signIn({ ...options, redirectUrl: appleRedirectUrl, state })
  if (result.state !== state) {
    throw new Error('Apple answered with a foreign state')
  }
  return result
}

// Apple gets only the hash of the nonce; the server compares it with the raw value.
// Apple returns the name only with the very first sign-in
export async function signInWithApple () {
  const nonce = randomHex()
  const options = { scopes: [SignInScope.Email, SignInScope.FullName], nonce: await sha256Hex(nonce) }
  const result = await (Capacitor.getPlatform() === 'android' ? openAppleOnAndroid(options) : AppleSignIn.signIn(options))
  return {
    idToken: result.idToken,
    nonce,
    authorizationCode: result.authorizationCode,
    firstName: result.givenName ?? undefined,
    lastName: result.familyName ?? undefined
  }
}

export async function signInWithGoogle () {
  requireId(googleWebClientId)
  await GoogleSignIn.initialize({ clientId: googleWebClientId })
  const { idToken } = await GoogleSignIn.signIn()
  return { idToken }
}

// Google's library keeps its own login data on the device
export const forgetGoogleSignIn = () => GoogleSignIn.signOut()
