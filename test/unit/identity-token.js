const { expect } = require('chai')
const env = require('../../srv/server/enviroment')
const identityProvider = require('../identity-provider')

// Globals of the server, which is not running here
global.env = env
global.Logger = class {
  info () {}
}

const { verifyAppleToken, verifyGoogleToken, LoginUnavailableError } = require('../../srv/server/authentication/identity-token')

describe('identity token verification', () => {
  const { googleClientId } = env

  // The first test needs a provider that has not been reached yet, afterwards its keys are cached
  it('should report an unreachable provider instead of an invalid token', async () => {
    const error = await verifyGoogleToken(await identityProvider.signToken('google', { sub: 'g' })).catch(e => e)
    expect(error).to.be.instanceOf(LoginUnavailableError)
  })

  describe('with a reachable provider', () => {
    before(() => identityProvider.start())
    after(() => identityProvider.stop())
    afterEach(() => { env.googleClientId = googleClientId })

    it('should return the claims of a valid token', async () => {
      const claims = await verifyGoogleToken(await identityProvider.signToken('google', { sub: 'g' }))
      expect(claims.sub).to.equal('g')
    })

    it('should accept no Google token while no client id is configured', async () => {
      env.googleClientId = ''
      for (const aud of ['', 'test-google-client', undefined]) {
        expect(await verifyGoogleToken(await identityProvider.signToken('google', { sub: 'g', aud }))).to.equal(null)
      }
    })

    it('should reject an Apple token whose nonce is the plain value instead of its hash', async () => {
      const token = await identityProvider.signToken('apple', { sub: 'a', nonce: identityProvider.nonce })
      expect(await verifyAppleToken(token, identityProvider.nonce)).to.equal(null)
    })
  })
})
