const { currentUserMatcher } = require('./matchers/users')
const { apiErrorMatcher, validationErrorMatcher, validateAgainstMatcher } = require('./matchers/exercises')

const { GET, PATCH } = server.httpOperations()

const expectMatch = (data, matcher) => {
  const errors = validateAgainstMatcher(data, matcher)
  expect(errors, `Structure validation failed: ${errors.join(', ')}`).to.be.empty
}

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
})
