const identityProvider = require('../identity-provider')
const { currentUserMatcher, loginMatcher } = require('./matchers/users')
const { apiErrorMatcher, validationErrorMatcher, validateAgainstMatcher } = require('./matchers/exercises')

const { GET, POST, PATCH, DELETE } = server.httpOperations()

const expectMatch = (data, matcher) => {
  const errors = validateAgainstMatcher(data, matcher)
  expect(errors, `Structure validation failed: ${errors.join(', ')}`).to.be.empty
}

const login = async (provider, sub) => {
  const nonce = provider === 'apple' ? { nonce: identityProvider.nonce } : {}
  return POST(`/auth/login/${provider}`, { idToken: await identityProvider.signToken(provider, { sub }), locale: 'de', ...nonce })
}
const withKey = ({ data }) => ({ ...server.headers, authorization: `Bearer ${data.sessionKey}` })

describe('User API Contract Tests', () => {
  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    server.resetAuth()
  })

  after(() => {
    server.resetAuth()
  })

  describe('GET /user/current', () => {
    it('should return an error body for an unknown user', async () => {
      server.setUser(999999)
      const result = await GET('/user/current')
      expect(result.status).to.equal(401)
      expectMatch(result.data, apiErrorMatcher)
    })

    it('should return the current user matching the user structure', async () => {
      server.setAuth('standard')
      const result = await GET('/user/current')
      expect(result.status).to.equal(200)
      expectMatch(result.data, currentUserMatcher)
      expect(Object.keys(result.data)).to.have.members(Object.keys(currentUserMatcher))
    })
  })

  describe('PATCH /user/locale', () => {
    beforeEach(() => {
      server.setAuth('standard')
    })

    it('should return the updated user matching the user structure', async () => {
      const result = await PATCH('/user/locale', { locale: 'de' })
      expect(result.status).to.equal(200)
      expectMatch(result.data, currentUserMatcher)
    })

    it('should return a validation error body for an unsupported locale', async () => {
      const result = await PATCH('/user/locale', { locale: 'fr' })
      expect(result.status).to.equal(422)
      expectMatch(result.data, validationErrorMatcher)
    })
  })

  describe('POST /auth/login/:provider', () => {
    for (const provider of ['apple', 'google']) {
      it(`should return session key and user for ${provider}`, async () => {
        const result = await login(provider, 'contract-login')
        expect(result.status).to.equal(200)
        expectMatch(result.data, loginMatcher)
        expectMatch(result.data.user, currentUserMatcher)
      })
    }

    it('should return an error body for an invalid token', async () => {
      const result = await POST('/auth/login/google', { idToken: 'invalid', locale: 'de' })
      expect(result.status).to.equal(401)
      expectMatch(result.data, apiErrorMatcher)
      expect(result.data.code).to.equal('LOGIN_FAILED')
    })
  })

  describe('DELETE /auth/session', () => {
    it('should answer 204 without a body', async () => {
      const result = await DELETE('/auth/session', undefined, '/api', withKey(await login('google', 'contract-logout')))
      expect(result.status).to.equal(204)
    })
  })

  describe('DELETE /user/current', () => {
    it('should answer 204 for a Google account', async () => {
      const result = await DELETE('/user/current', undefined, '/api', withKey(await login('google', 'contract-delete')))
      expect(result.status).to.equal(204)
    })

    it('should return an error body for an Apple account without a new sign-in', async () => {
      const result = await DELETE('/user/current', undefined, '/api', withKey(await login('apple', 'contract-delete')))
      expect(result.status).to.equal(403)
      expectMatch(result.data, apiErrorMatcher)
      expect(result.data.code).to.equal('FORBIDDEN')
    })
  })
})
