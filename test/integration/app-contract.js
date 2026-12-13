const axios = require('axios')
const { GET, POST } = server.httpOperations()

const jsonOnly = { 'Content-Type': 'application/json' }

const expectApiError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
  expect(result.data.message).to.be.a('string')
}

describe('App contract header', () => {
  before(async function () {
    await server.checkConnection()
    server.setService('/api')
    server.setAuth('standard')
  })

  after(() => {
    server.resetAuth()
  })

  it('should return 400 APP_CONTRACT_REQUIRED when the header is missing', async () => {
    const result = await GET('/user/current', '/api', jsonOnly)
    expectApiError(result, 400, 'APP_CONTRACT_REQUIRED')
  })

  it('should return 400 APP_CONTRACT_REQUIRED for a write without header', async () => {
    const result = await POST('/exercises', { name: 'No contract' }, '/api', jsonOnly)
    expectApiError(result, 400, 'APP_CONTRACT_REQUIRED')
  })

  it('should return 426 APP_CONTRACT_UNSUPPORTED for an unsupported version', async () => {
    const result = await GET('/user/current', '/api', { ...jsonOnly, 'x-app-contract': '0' })
    expectApiError(result, 426, 'APP_CONTRACT_UNSUPPORTED')
  })

  it('should return 426 APP_CONTRACT_UNSUPPORTED for a non numeric version', async () => {
    const result = await GET('/user/current', '/api', { ...jsonOnly, 'x-app-contract': 'abc' })
    expectApiError(result, 426, 'APP_CONTRACT_UNSUPPORTED')
  })

  it('should pass requests with a supported version', async () => {
    const result = await GET('/user/current')
    expect(result.status).to.equal(200)
    expect(result.data.id).to.equal(1)
  })

  it('should check the header before authentication', async () => {
    // An unknown user is unauthenticated, so the contract check must answer first
    server.setUser(999999)
    const result = await GET('/user/current', '/api', jsonOnly)
    expectApiError(result, 400, 'APP_CONTRACT_REQUIRED')
  })

  describe('exempt paths', () => {
    for (const path of ['/health', '/version', '/device', '/dev/test/user-only']) {
      it(`should serve ${path} without header`, async () => {
        const result = await GET(path, '/api', jsonOnly)
        expect(result.status).to.equal(200)
      })
    }

    it('should not check root routes outside /api', async () => {
      const result = await GET('/does-not-exist', '', jsonOnly)
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  // The app runs on another origin (capacitor://localhost, http://localhost), so its requests are preflighted
  it('should allow the header in the CORS preflight of the app', async () => {
    const result = await axios({
      method: 'OPTIONS',
      url: `${server.url}/api/user/current`,
      headers: {
        Origin: 'http://localhost',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'x-app-contract'
      }
    })
    expect(result.status).to.equal(204)
    expect(result.headers['access-control-allow-headers'].toLowerCase()).to.include('x-app-contract')
  })
})
