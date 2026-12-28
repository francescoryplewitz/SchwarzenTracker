const { expect } = require('chai')

// Mock Logger since server is not running
global.Logger = class {
  info () {}
}

const registerAuthentication = require('../../srv/server/authentication/index')

describe('registerAuthentication', () => {
  const nodeEnv = process.env.NODE_ENV

  afterEach(() => {
    process.env.NODE_ENV = nodeEnv
  })

  const registeredMiddlewares = () => {
    const middlewares = []
    registerAuthentication({ use: middleware => middlewares.push(middleware) })
    return middlewares
  }

  it('should register only the session keys in production, so there is no mock user', async () => {
    process.env.NODE_ENV = 'production'
    const middlewares = registeredMiddlewares()
    expect(middlewares).to.have.length(1)

    const req = { get: () => undefined }
    let isPassedOn = false
    await middlewares[0](req, {}, () => { isPassedOn = true })
    expect(isPassedOn).to.equal(true)
    expect(req.user).to.equal(undefined)
  })

  it('should register the dev auth behind the session keys in test', () => {
    process.env.NODE_ENV = 'test'
    expect(registeredMiddlewares()).to.have.length(2)
  })
})
