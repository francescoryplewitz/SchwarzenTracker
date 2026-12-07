const { currentUserMatcher, devConfigMatcher, devUserMatcher } = require('./matchers/users')
const { apiErrorMatcher, validationErrorMatcher, validateAgainstMatcher } = require('./matchers/exercises')

const { GET, POST, PATCH } = server.httpOperations()

const expectMatch = (data, matcher) => {
  const errors = validateAgainstMatcher(data, matcher)
  expect(errors, `Structure validation failed: ${errors.join(', ')}`).to.be.empty
}

describe('User API Contract Tests', () => {
  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    server.resetSession()
  })

  after(() => {
    server.resetSession()
  })

  describe('GET /dev/users', () => {
    it('should return dev users matching the dev user structure', async () => {
      const result = await GET('/dev/users')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array').that.is.not.empty
      result.data.forEach(user => expectMatch(user, devUserMatcher))
      expect(Object.keys(result.data[0])).to.have.members(Object.keys(devUserMatcher))
    })
  })

  describe('GET /user/current', () => {
    it('should return an error body without login', async () => {
      const result = await GET('/user/current')
      expect(result.status).to.equal(401)
      expectMatch(result.data, apiErrorMatcher)
    })

    it('should return the current user matching the user structure', async () => {
      await server.setAuth('standard')
      const result = await GET('/user/current')
      expect(result.status).to.equal(200)
      expectMatch(result.data, currentUserMatcher)
      expect(Object.keys(result.data)).to.have.members(Object.keys(currentUserMatcher))
    })
  })

  describe('POST /dev/config', () => {
    it('should return the dev login matching the dev config structure', async () => {
      const result = await POST('/dev/config', { userId: 1, roles: ['user'] })
      expect(result.status).to.equal(200)
      expectMatch(result.data, devConfigMatcher)
      expect(Object.keys(result.data)).to.have.members(Object.keys(devConfigMatcher))
    })
  })

  describe('PATCH /user/locale', () => {
    beforeEach(async () => {
      await server.setAuth('standard')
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

  describe('POST /dev/logout', () => {
    it('should end the session without a body', async () => {
      await server.setAuth('standard')
      const result = await POST('/dev/logout')
      expect(result.status).to.equal(204)
      const current = await GET('/user/current')
      expect(current.status).to.equal(401)
    })
  })
})
