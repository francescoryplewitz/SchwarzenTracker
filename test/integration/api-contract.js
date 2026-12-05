const { GET, POST } = server.httpOperations()

const expectApiError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
  expect(result.data.message).to.be.a('string')
}

describe('API contract', () => {
  before(async function () {
    await server.checkConnection()
    server.setService('/api')
    server.resetSession()
  })

  afterEach(() => {
    server.resetSession()
  })

  describe('public routes', () => {
    it('should serve version information', async () => {
      const result = await GET('/version')
      expect(result.status).to.equal(200)
      expect(result.data.version).to.be.a('string')
    })

    it('should serve device information', async () => {
      const result = await GET('/device')
      expect(result.status).to.equal(200)
      expect(result.data.isMobile).to.be.a('boolean')
    })

    it('should serve a csrf token', async () => {
      const result = await GET('/csrf-token')
      expect(result.status).to.equal(200)
      expect(result.data.csrfToken).to.be.a('string')
    })

    it('should list dev users', async () => {
      const result = await GET('/dev/users')
      expect(result.status).to.equal(200)
      expect(result.data.length).to.be.greaterThan(0)
    })
  })

  describe('error responses', () => {
    it('should return 401 AUTHENTICATION_REQUIRED when no user is authenticated', async () => {
      // Dev auth resolves no user for an unknown user id
      await POST('/dev/config', { userId: 999999, roles: ['user'] })
      const result = await GET('/user/current')
      expectApiError(result, 401, 'AUTHENTICATION_REQUIRED')
    })

    it('should return 403 FORBIDDEN when the role is missing', async () => {
      await server.setAuth('standard')
      const result = await GET('/dev/test/admin-only')
      expectApiError(result, 403, 'FORBIDDEN')
    })

    it('should return 404 NOT_FOUND for unknown api routes', async () => {
      const result = await GET('/does-not-exist')
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for the old unprefixed user route', async () => {
      const result = await GET('/user/current', '')
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 422 VALIDATION_FAILED with field errors', async () => {
      const result = await POST('/dev/config', { userId: 'one', roles: 'user' })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ userId: 'INVALID_TYPE', roles: 'INVALID_TYPE' })
    })

    it('should return 400 INVALID_REQUEST for malformed JSON', async () => {
      const result = await POST('/dev/config', '"not an object"')
      expectApiError(result, 400, 'INVALID_REQUEST')
    })

    it('should return 415 INVALID_REQUEST for an unsupported charset', async () => {
      const headers = { ...server.headers, 'Content-Type': 'application/json; charset=foo' }
      const result = await POST('/dev/config', { userId: 1, roles: ['user'] }, '/api', headers)
      expectApiError(result, 415, 'INVALID_REQUEST')
    })
  })
})
