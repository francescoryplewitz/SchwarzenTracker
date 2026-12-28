const { expect } = require('chai')
const RequestLogger = require('../../srv/server/logger')

describe('request log', () => {
  const consoleTable = console.table

  afterEach(() => {
    console.table = consoleTable
  })

  it('should not contain login data', () => {
    let output
    console.table = (rows) => { output = JSON.stringify(rows) }

    const body = { idToken: 'secret-token', nonce: 'secret-nonce', authorizationCode: 'secret-code', firstName: 'secret-name', locale: 'de' }
    new RequestLogger('TEST').http({ method: 'POST', path: '/api/auth/login/apple', headers: { authorization: 'Bearer secret-key' }, body, query: {}, params: {} })

    expect(output).to.contain('/api/auth/login/apple').and.to.contain('locale')
    expect(output).not.to.contain('secret')
  })
})
