const { validate } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { loginLimiter } = require('../server/rate-limit')
const { supportedLocales } = require('../common/locale')
const { USER_ROLES } = require('../constants/user-roles')
const service = require('../services/auth')

const localeField = { type: 'STRING', required: true, values: supportedLocales }

module.exports = (app) => {
  app.post('/api/auth/login/apple', loginLimiter, validate({
    idToken: { type: 'STRING', required: true },
    nonce: { type: 'STRING', required: true },
    firstName: { type: 'STRING', maxLength: 200 },
    lastName: { type: 'STRING', maxLength: 200 },
    locale: localeField
  }), service.loginWithApple)

  app.post('/api/auth/login/google', loginLimiter, validate({
    idToken: { type: 'STRING', required: true },
    locale: localeField
  }), service.loginWithGoogle)

  app.delete('/api/auth/session', authorize([USER_ROLES.USER]), service.logout)
}
