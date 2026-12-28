const { createRemoteJWKSet, jwtVerify, errors } = require('jose')
const { LOGIN_PROVIDERS, LOGIN_ISSUERS } = require('../../constants/login-providers')
const { sha256 } = require('../../common/sha256')
const LOG = new Logger('IDENTITY-TOKEN')

const providerKeys = {
  [LOGIN_PROVIDERS.APPLE]: createRemoteJWKSet(new URL(`${env.appleUrl}/auth/keys`)),
  [LOGIN_PROVIDERS.GOOGLE]: createRemoteJWKSet(new URL(env.googleKeysUrl))
}

// jose skips the audience check for an empty string but rejects every token for an empty list
const allowedAudiences = {
  [LOGIN_PROVIDERS.APPLE]: () => [env.appleBundleId, env.appleServiceId].filter(Boolean),
  [LOGIN_PROVIDERS.GOOGLE]: () => [env.googleClientId].filter(Boolean)
}

class LoginUnavailableError extends Error {}

// jose reports a key set that cannot be loaded as timeout, invalid key set, generic or network error
const isKeySetError = (e) => {
  return !(e instanceof errors.JOSEError) ||
    e instanceof errors.JWKSTimeout ||
    e instanceof errors.JWKSInvalid ||
    e.code === errors.JOSEError.code
}

const verifyClaims = async (provider, idToken, freshness) => {
  try {
    const { payload } = await jwtVerify(idToken, providerKeys[provider], {
      algorithms: ['RS256'],
      issuer: LOGIN_ISSUERS[provider],
      audience: allowedAudiences[provider](),
      requiredClaims: ['sub', 'exp'],
      ...freshness
    })
    return payload
  } catch (e) {
    if (isKeySetError(e)) throw new LoginUnavailableError(`Keys of ${provider} could not be loaded: ${e.message}`)
    LOG.info(`Rejected ID token of ${provider}: ${e.code}`)
    return null
  }
}

// Resolves to the claims of a valid token and to null for an invalid one;
// freshness (optional) limits the age of the token with maxTokenAge and clockTolerance of jose
const verifyAppleToken = async (idToken, nonce, freshness) => {
  const claims = await verifyClaims(LOGIN_PROVIDERS.APPLE, idToken, freshness)
  return claims?.nonce === sha256(nonce) ? claims : null
}

const verifyGoogleToken = (idToken) => verifyClaims(LOGIN_PROVIDERS.GOOGLE, idToken)

module.exports = { verifyAppleToken, verifyGoogleToken, LoginUnavailableError }
