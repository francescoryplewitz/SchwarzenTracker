// imports may appear mixed up, but order does matter
const chai = require('chai')
const chaiHttp = require('chai-http')
const chaiSubset = require('chai-subset')
const { DateTime } = require('luxon')
const env = require('../srv/server/enviroment')
chai.use(chaiHttp)
chai.use(chaiSubset)

global.env = env
global.Logger = require('../srv/server/logger')
const server = require('./server')
const identityProvider = require('./identity-provider')

global.chai = chai
global.expect = chai.expect
global.server = server
global.DateTime = DateTime

before(async () => {
  await server.checkConnection()
  await identityProvider.start()
  await server.reset()
})
after( async () => {
  await new Promise(resolve => setTimeout(resolve, 1000))
  await server.reset()
  await identityProvider.stop()
  return server.shutdownServer()
}
)
