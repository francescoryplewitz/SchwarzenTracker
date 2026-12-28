const { SignJWT, importPKCS8 } = require('jose')
const LOG = new Logger('APPLE-REVOCATION')

const APPLE_AUDIENCE = 'https://appleid.apple.com'
const TIMEOUT_MS = 5000

const createClientSecret = async (clientId) => {
  const key = await importPKCS8(env.appleSignInKey, 'ES256')
  return new SignJWT()
    .setProtectedHeader({ alg: 'ES256', kid: env.appleKeyId })
    .setIssuer(env.appleTeamId)
    .setSubject(clientId)
    .setAudience(APPLE_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key)
}

const postForm = async (path, fields) => {
  const response = await fetch(`${env.appleUrl}${path}`, {
    method: 'POST',
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return response
}

// Codes of the web login on Android are bound to its redirect URL, codes from iOS have none
const redirectFields = (clientId) => clientId === env.appleServiceId ? { redirect_uri: env.appleRedirectUrl } : {}

// Apple revokes only tokens, so the fresh authorization code is exchanged for one first
const revokeAppleAccess = async (clientId, authorizationCode) => {
  try {
    const client = { client_id: clientId, client_secret: await createClientSecret(clientId) }
    const response = await postForm('/auth/token', {
      ...client,
      ...redirectFields(clientId),
      grant_type: 'authorization_code',
      code: authorizationCode
    })
    const { refresh_token: token } = await response.json()
    await postForm('/auth/revoke', { ...client, token, token_type_hint: 'refresh_token' })
    LOG.info('Apple access revoked')
  } catch (e) {
    LOG.error(`Apple access could not be revoked: ${e.message}`)
  }
}

module.exports = { revokeAppleAccess }
