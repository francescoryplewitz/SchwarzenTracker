const registerBearerAuth = require('./bearer-auth')
const registerDevAuth = require('./dev-auth')

const registerAuthentication = (app) => {
  registerBearerAuth(app)
  if (['development', 'test'].includes(process.env.NODE_ENV)) registerDevAuth(app)
}

module.exports = registerAuthentication
