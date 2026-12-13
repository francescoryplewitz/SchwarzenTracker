const registerDevAuth = require('./dev-auth')

const registerAuthentication = (app) => {
  if (['development', 'test'].includes(process.env.NODE_ENV)) registerDevAuth(app)
}

module.exports = registerAuthentication
