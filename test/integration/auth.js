const axios = require('axios').default
const prisma = require('../../srv/data/prisma')
const { sha256 } = require('../../srv/common/sha256')
const identityProvider = require('../identity-provider')

const { GET, POST, DELETE } = server.httpOperations()

const DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days) => new Date(Date.now() - days * DAY_MS)
const withAuthorization = (authorization) => ({ ...server.headers, authorization })
const withKey = (sessionKey) => withAuthorization(`Bearer ${sessionKey}`)
const getCurrentUser = (sessionKey) => GET('/user/current', '/api', withKey(sessionKey))

const loginBody = async (provider, claims, fields, keyPair) => {
  const idToken = await identityProvider.signToken(provider, claims, keyPair)
  const nonce = provider === 'apple' ? { nonce: identityProvider.nonce } : {}
  return { idToken, locale: 'de', ...nonce, ...fields }
}
const login = async (provider, claims, fields, keyPair) => {
  return POST(`/auth/login/${provider}`, await loginBody(provider, claims, fields, keyPair))
}
const findSession = (sessionKey) => prisma.userSession.findUnique({ where: { keyHash: sha256(sessionKey) } })

const expectError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
}

describe('Login with Apple and Google', () => {
  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    server.resetAuth()
  })

  afterEach(() => {
    identityProvider.reset()
  })

  // Runs first: the server caches the keys of a provider after the first successful login
  describe('Provider not reachable', () => {
    for (const provider of ['apple', 'google']) {
      it(`should answer 503 LOGIN_UNAVAILABLE for ${provider}`, async () => {
        identityProvider.keysAvailable = false
        expectError(await login(provider, { sub: 'unreachable' }), 503, 'LOGIN_UNAVAILABLE')
      })
    }
  })

  for (const provider of ['apple', 'google']) {
    describe(`Token check of ${provider}`, () => {
      const rejected = {
        'a foreign signature': [{}, 'foreign'],
        'a wrong audience': [{ aud: 'com.example.other' }],
        'a wrong issuer': [{ iss: 'https://example.com' }],
        'an expired token': [{ exp: Math.floor(Date.now() / 1000) - 60 }],
        'a missing expiry': [{ exp: undefined }],
        'a missing subject': [{ sub: undefined }]
      }

      for (const [title, [claims, keyPair]] of Object.entries(rejected)) {
        it(`should reject ${title}`, async () => {
          expectError(await login(provider, { sub: 'rejected', ...claims }, {}, keyPair), 401, 'LOGIN_FAILED')
        })
      }

      it('should reject text that is not a token', async () => {
        expectError(await login(provider, {}, { idToken: 'no-token' }), 401, 'LOGIN_FAILED')
      })

      it('should answer 422 for missing fields and an unsupported language', async () => {
        const missing = await POST(`/auth/login/${provider}`, {})
        expectError(missing, 422, 'VALIDATION_FAILED')
        expect(missing.data.fieldErrors).to.include({ idToken: 'REQUIRED', locale: 'REQUIRED' })

        const unsupported = await login(provider, { sub: 'rejected' }, { locale: 'fr' })
        expectError(unsupported, 422, 'VALIDATION_FAILED')
        expect(unsupported.data.fieldErrors).to.deep.equal({ locale: 'INVALID_OPTION' })
      })

      it('should not have created an account', async () => {
        expect(await prisma.userLogin.count({ where: { provider } })).to.equal(0)
      })
    })
  }

  describe('Nonce of Apple', () => {
    it('should reject a nonce that does not belong to the token', async () => {
      expectError(await login('apple', { sub: 'rejected' }, { nonce: 'other' }), 401, 'LOGIN_FAILED')
    })

    it('should reject a token without a nonce', async () => {
      expectError(await login('apple', { sub: 'rejected', nonce: undefined }), 401, 'LOGIN_FAILED')
    })

    it('should require the nonce in the request', async () => {
      const result = await login('apple', { sub: 'rejected' }, { nonce: undefined })
      expectError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ nonce: 'REQUIRED' })
    })
  })

  describe('Account', () => {
    it('should create an account with the name of the request for Apple', async () => {
      const claims = { sub: 'apple-1', email: 'apple@example.com', email_verified: 'true' }
      const result = await login('apple', claims, { firstName: 'Anna', lastName: 'Apfel' })
      expect(result.status).to.equal(200)
      expect(Object.keys(result.data)).to.have.members(['sessionKey', 'user'])
      expect(result.data.user).to.include({ firstName: 'Anna', lastName: 'Apfel', email: 'apple@example.com', locale: 'de' })
      expect(result.data.user.roles).to.deep.equal(['user'])

      const current = await getCurrentUser(result.data.sessionKey)
      expect(current.status).to.equal(200)
      expect(current.data).to.deep.equal(result.data.user)
    })

    it('should create an account with the name of the token for Google', async () => {
      const claims = { sub: 'google-1', email: 'google@example.com', email_verified: true, given_name: 'Gerd', family_name: 'Graf' }
      const result = await login('google', claims)
      expect(result.status).to.equal(200)
      expect(result.data.user).to.include({ firstName: 'Gerd', lastName: 'Graf', email: 'google@example.com' })
    })

    it('should accept a token of the web login of Apple', async () => {
      const result = await login('apple', { sub: 'apple-web', aud: env.appleServiceId })
      expect(result.status).to.equal(200)
    })

    it('should not store an email that is not verified', async () => {
      const result = await login('google', { sub: 'google-unverified', email: 'other@example.com', email_verified: false })
      expect(result.data.user.email).to.equal(null)
    })

    it('should find the same account on the second login and keep its name', async () => {
      const first = await login('apple', { sub: 'apple-2' }, { firstName: 'Berta' })
      const second = await login('apple', { sub: 'apple-2' }, { firstName: 'Other', lastName: 'Birne', locale: 'en' })
      expect(second.data.user.id).to.equal(first.data.user.id)
      expect(second.data.user).to.include({ firstName: 'Berta', lastName: 'Birne', locale: 'de' })
      expect(second.data.sessionKey).not.to.equal(first.data.sessionKey)
      expect((await getCurrentUser(first.data.sessionKey)).status).to.equal(200)
    })

    it('should separate the same subject of two providers', async () => {
      const apple = await login('apple', { sub: 'shared' })
      const google = await login('google', { sub: 'shared' })
      expect(google.data.user.id).not.to.equal(apple.data.user.id)
    })

    it('should use the account of a simultaneous first login', async () => {
      // The open transaction hides the account from the lookup and makes the insert of the server wait for the commit
      const { user, pendingLogin } = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { roles: ['user'], logins: { create: { provider: 'google', subject: 'parallel' } } } })
        const pendingLogin = login('google', { sub: 'parallel' })
        await new Promise(resolve => setTimeout(resolve, 500))
        return { user, pendingLogin: { result: pendingLogin } }
      })

      const result = await pendingLogin.result
      expect(result.status).to.equal(200)
      expect(result.data.user.id).to.equal(user.id)
      expect(await prisma.user.count({ where: { logins: { none: {} }, id: { gt: 2 } } })).to.equal(0)
    })
  })

  describe('Session', () => {
    it('should store only the hash of the session key', async () => {
      const { data } = await login('google', { sub: 'session-hash' })
      const sessions = await prisma.userSession.findMany({ where: { userId: data.user.id } })
      expect(sessions).to.have.length(1)
      expect(JSON.stringify(sessions)).not.to.contain(data.sessionKey)
      expect(Buffer.from(data.sessionKey, 'base64url')).to.have.length(32)
    })

    it('should never fall back to the mock user for an unusable Authorization header', async () => {
      for (const authorization of ['Bearer unknown', 'Bearer ', 'Bearer', '', 'Basic dXNlcjpwYXNz']) {
        const result = await GET('/user/current', '/api', withAuthorization(authorization))
        expectError(result, 401, 'AUTHENTICATION_REQUIRED')
      }
    })

    it('should reject a session that was not used for more than 90 days', async () => {
      const { data } = await login('google', { sub: 'session-expired' })
      const { id } = await findSession(data.sessionKey)

      await prisma.userSession.update({ where: { id }, data: { lastUsedAt: daysAgo(89) } })
      expect((await getCurrentUser(data.sessionKey)).status).to.equal(200)

      await prisma.userSession.update({ where: { id }, data: { lastUsedAt: daysAgo(91) } })
      expectError(await getCurrentUser(data.sessionKey), 401, 'AUTHENTICATION_REQUIRED')
    })

    it('should write the last use at most once a day', async () => {
      const { data } = await login('google', { sub: 'session-touch' })
      const { id } = await findSession(data.sessionKey)

      const recent = new Date(Date.now() - DAY_MS / 2)
      await prisma.userSession.update({ where: { id }, data: { lastUsedAt: recent } })
      await getCurrentUser(data.sessionKey)
      expect((await findSession(data.sessionKey)).lastUsedAt.getTime()).to.equal(recent.getTime())

      await prisma.userSession.update({ where: { id }, data: { lastUsedAt: daysAgo(2) } })
      await getCurrentUser(data.sessionKey)
      expect((await findSession(data.sessionKey)).lastUsedAt.getTime()).to.be.greaterThan(recent.getTime())
    })

    it('should end only the session of the key on sign-out', async () => {
      const first = (await login('google', { sub: 'session-logout' })).data.sessionKey
      const second = (await login('google', { sub: 'session-logout' })).data.sessionKey

      expect((await DELETE('/auth/session', {}, '/api', withKey(first))).status).to.equal(204)
      expectError(await getCurrentUser(first), 401, 'AUTHENTICATION_REQUIRED')
      expect((await getCurrentUser(second)).status).to.equal(200)
    })

    it('should end no session when the mock user signs out', async () => {
      const count = await prisma.userSession.count()
      expect((await DELETE('/auth/session')).status).to.equal(204)
      expect(await prisma.userSession.count()).to.equal(count)
    })

    it('should refuse login and session of an inactive user', async () => {
      const { data } = await login('google', { sub: 'inactive' })
      await prisma.user.update({ where: { id: data.user.id }, data: { isActive: false } })
      expectError(await getCurrentUser(data.sessionKey), 401, 'AUTHENTICATION_REQUIRED')
      expectError(await login('google', { sub: 'inactive' }), 401, 'LOGIN_FAILED')
    })
  })

  it('should allow the Authorization header for the app', async () => {
    const result = await axios.options(`${server.url}/api/user/current`, {
      headers: { origin: 'http://localhost', 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' }
    })
    expect(result.headers['access-control-allow-headers']).to.contain('Authorization')
  })
})
