import { afterEach } from 'vitest'

// In-memory stand-in for @capawesome/capacitor-apple-sign-in; tests set the answer of the system dialog with
// answerAppleSignIn (fields of the result) or cancelAppleSignIn and read the calls with appleCalls
export const SignInScope = { Email: 'EMAIL', FullName: 'FULL_NAME' }
export const ErrorCode = { SignInCanceled: 'SIGN_IN_CANCELED' }

// The state comes back on Android only and is ignored elsewhere, like in the plugin
const defaultAnswer = ({ state }) => ({
  idToken: 'apple-id-token', authorizationCode: 'apple-code', user: '001.apple', email: null, givenName: null, familyName: null, state
})
const calls = []
let answer = defaultAnswer

export const AppleSignIn = {
  async initialize (options) {
    calls.push({ method: 'initialize', options })
  },
  async signIn (options) {
    calls.push({ method: 'signIn', options })
    return answer(options)
  }
}

export const appleCalls = () => calls

export function answerAppleSignIn (fields) {
  answer = options => ({ ...defaultAnswer(options), ...fields })
}

export function cancelAppleSignIn () {
  const error = new Error('Sign-in canceled')
  error.code = ErrorCode.SignInCanceled
  answer = () => { throw error }
}

afterEach(() => {
  calls.length = 0
  answer = defaultAnswer
})
