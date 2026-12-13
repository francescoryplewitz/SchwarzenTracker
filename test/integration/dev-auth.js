const { GET } = server.httpOperations()

describe('Dev authentication', () => {
  before(async function () {
    await server.checkConnection()
    server.setService('/api')
  })

  afterEach(() => {
    server.resetAuth()
  })

  describe('Mock user', () => {
    it('should run a request without x-dev-user-id as the configured mock user', async () => {
      const result = await GET('/user/current')
      expect(result.status).to.equal(200)
      expect(result.data.id).to.equal(env.devUserId)
    })

    it('should run a request as the user of x-dev-user-id', async () => {
      server.setAuth('admin')
      const result = await GET('/user/current')
      expect(result.status).to.equal(200)
      expect(result.data.id).to.equal(2)
    })

    it('should return 401 AUTHENTICATION_REQUIRED for an unknown user', async () => {
      server.setUser(999999)
      const result = await GET('/user/current')
      expect(result.status).to.equal(401)
      expect(result.data.code).to.equal('AUTHENTICATION_REQUIRED')
    })

    it('should return 401 AUTHENTICATION_REQUIRED for a user id that is not an integer', async () => {
      server.setUser('one')
      const result = await GET('/user/current')
      expect(result.status).to.equal(401)
      expect(result.data.code).to.equal('AUTHENTICATION_REQUIRED')
    })
  })

  describe('Roles from the database', () => {
    it('should allow the user endpoint and deny the admin endpoint for a user', async () => {
      server.setAuth('standard')
      expect((await GET('/dev/test/user-only')).status).to.equal(200)
      expect((await GET('/dev/test/admin-only')).status).to.equal(403)
    })

    it('should allow both endpoints for a user with admin and user role', async () => {
      server.setAuth('admin')
      expect((await GET('/dev/test/user-only')).status).to.equal(200)
      expect((await GET('/dev/test/admin-only')).status).to.equal(200)
    })
  })

  describe('Removed session endpoints', () => {
    for (const path of ['/dev/users', '/dev/config', '/csrf-token']) {
      it(`should return 404 for ${path}`, async () => {
        const result = await GET(path)
        expect(result.status).to.equal(404)
      })
    }
  })
})
