const { GET, PATCH } = server.httpOperations()

const expectApiError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
  expect(result.data.message).to.be.a('string')
}

describe('API contract', () => {
  before(async function () {
    await server.checkConnection()
    server.setService('/api')
    server.resetAuth()
  })

  afterEach(() => {
    server.resetAuth()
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
  })

  describe('error responses', () => {
    it('should return 401 AUTHENTICATION_REQUIRED when no user is authenticated', async () => {
      // Dev auth resolves no user for an unknown user id
      server.setUser(999999)
      const result = await GET('/user/current')
      expectApiError(result, 401, 'AUTHENTICATION_REQUIRED')
    })

    it('should return 403 FORBIDDEN when the role is missing', async () => {
      server.setAuth('standard')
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
      const result = await PATCH('/user/locale', { locale: 'xx' })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.have.property('locale')
    })

    it('should return 400 INVALID_REQUEST for malformed JSON', async () => {
      const result = await PATCH('/user/locale', '"not an object"')
      expectApiError(result, 400, 'INVALID_REQUEST')
    })

    it('should return 415 INVALID_REQUEST for an unsupported charset', async () => {
      const headers = { ...server.headers, 'Content-Type': 'application/json; charset=foo' }
      const result = await PATCH('/user/locale', { locale: 'de' }, '/api', headers)
      expectApiError(result, 415, 'INVALID_REQUEST')
    })
  })
})
