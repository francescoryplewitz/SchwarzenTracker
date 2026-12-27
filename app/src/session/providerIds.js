// Public ids of the app at Apple and Google, no secrets.
// Services ID at Apple, used on Android only; iOS signs in with the bundle id
export const appleServiceId = 'com.schwarzentracker.app.signin'
// HTTPS address registered with the Services ID; the owner adds it, until then the Apple login fails on Android
export const appleRedirectUrl = ''
// Web client id of the Google Cloud project; the owner adds it, until then the Google login fails
export const googleWebClientId = ''
