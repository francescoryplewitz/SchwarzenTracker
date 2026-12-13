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

  it('should register no user in production, so every protected route answers 401', () => {
    process.env.NODE_ENV = 'production'
    expect(registeredMiddlewares()).to.have.length(0)
  })

  it('should register the dev auth in test', () => {
    process.env.NODE_ENV = 'test'
    expect(registeredMiddlewares()).to.have.length(1)
  })
})
