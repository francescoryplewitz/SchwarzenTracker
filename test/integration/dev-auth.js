const { GET, POST } = server.httpOperations()

describe('Dev authentication endpoints', () => {
  before(async function () {
    await server.checkConnection()
    server.setService('/api')
    server.resetSession()
  })

  afterEach(() => {
    server.resetSession()
  })

  describe('Session', () => {
    it('should return 401 AUTHENTICATION_REQUIRED without a selected dev user', async () => {
      const result = await GET('/user/current')
      expect(result.status).to.equal(401)
      expect(result.data.code).to.equal('AUTHENTICATION_REQUIRED')
    })

    it('should return null config without a selected dev user', async () => {
      const result = await GET('/dev/config')
      expect(result.status).to.equal(200)
      expect(result.data).to.equal(null)
    })

    it('should return the selected dev user config', async () => {
      await server.setAuth('admin')
      const result = await GET('/dev/config')
      expect(result.status).to.equal(200)
      expect(result.data).to.deep.equal({ userId: 2, roles: ['admin', 'user'] })
    })

    it('should end the session on logout', async () => {
      await server.setAuth('standard')
      expect((await GET('/user/current')).status).to.equal(200)

      const result = await POST('/dev/logout')
      expect(result.status).to.equal(204)

      const afterLogout = await GET('/user/current')
      expect(afterLogout.status).to.equal(401)
      expect(afterLogout.data.code).to.equal('AUTHENTICATION_REQUIRED')
      expect((await GET('/dev/config')).data).to.equal(null)
    })

    it('should answer logout without a session with 204', async () => {
      const result = await POST('/dev/logout')
      expect(result.status).to.equal(204)
    })
  })

  describe('Admin-only endpoint', () => {
    it('should allow access for users with admin role', async () => {
      await POST('/dev/config', { userId: 1, roles: ['admin'] })
      const result = await GET('/dev/test/admin-only')
      expect(result.status).to.equal(200)
      expect(result.data.access).to.equal('admin')
    })

    it('should deny access for users with only user role', async () => {
      await POST('/dev/config', { userId: 1, roles: ['user'] })
      const result = await GET('/dev/test/admin-only')
      expect(result.status).to.equal(403)
    })

    it('should deny access for users with no roles', async () => {
      await POST('/dev/config', { userId: 1, roles: [] })
      const result = await GET('/dev/test/admin-only')
      expect(result.status).to.equal(403)
    })
  })

  describe('User-only endpoint', () => {
    it('should allow access for users with user role', async () => {
      await server.setAuth('standard')
      const result = await GET('/dev/test/user-only')
      expect(result.status).to.equal(200)
      expect(result.data.access).to.equal('user')
    })

    it('should allow access for admin users who also have user role', async () => {
      await server.setAuth('admin')
      const result = await GET('/dev/test/user-only')
      expect(result.status).to.equal(200)
      expect(result.data.access).to.equal('user')
    })

    it('should deny access for users with only admin role', async () => {
      await POST('/dev/config', { userId: 1, roles: ['admin'] })
      const result = await GET('/dev/test/user-only')
      expect(result.status).to.equal(403)
    })

    it('should deny access for users with no roles', async () => {
      await POST('/dev/config', { userId: 1, roles: [] })
      const result = await GET('/dev/test/user-only')
      expect(result.status).to.equal(403)
    })
  })

  describe('User switching during test', () => {
    it('should change access when switching from user to admin role', async () => {
      // Start as regular user
      await POST('/dev/config', { userId: 1, roles: ['user'] })

      // User can access user endpoint
      let result = await GET('/dev/test/user-only')
      expect(result.status).to.equal(200)

      // User cannot access admin endpoint
      result = await GET('/dev/test/admin-only')
      expect(result.status).to.equal(403)

      // Switch to admin role
      await POST('/dev/config', { userId: 1, roles: ['admin'] })

      // Now can access admin endpoint
      result = await GET('/dev/test/admin-only')
      expect(result.status).to.equal(200)

      // But cannot access user-only endpoint
      result = await GET('/dev/test/user-only')
      expect(result.status).to.equal(403)
    })

    it('should change access when switching from admin to user role', async () => {
      // Start as admin
      await POST('/dev/config', { userId: 1, roles: ['admin'] })

      // Admin can access admin endpoint
      let result = await GET('/dev/test/admin-only')
      expect(result.status).to.equal(200)

      // Switch to user role
      await POST('/dev/config', { userId: 1, roles: ['user'] })

      // Now cannot access admin endpoint
      result = await GET('/dev/test/admin-only')
      expect(result.status).to.equal(403)

      // But can access user endpoint
      result = await GET('/dev/test/user-only')
      expect(result.status).to.equal(200)
    })

    it('should allow both endpoints when user has both roles', async () => {
      await server.setAuth('admin')

      const adminResult = await GET('/dev/test/admin-only')
      expect(adminResult.status).to.equal(200)

      const userResult = await GET('/dev/test/user-only')
      expect(userResult.status).to.equal(200)
    })
  })
})
