const { validate } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const service = require('../services/users')

module.exports = (app) => {
  app.get('/api/user/current', authorize([USER_ROLES.USER]), service.getCurrentUser)

  app.patch('/api/user/locale', authorize([USER_ROLES.USER]), validate({
    locale: { type: 'STRING', required: true }
  }), service.updateLocale)
}
