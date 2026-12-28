const { validate } = require('../server/input-validation')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')
const service = require('../services/user-photo')

module.exports = (app) => {
  app.get('/api/user/photo', authorize([USER_ROLES.USER]), service.getPhoto)

  app.put('/api/user/photo', authorize([USER_ROLES.USER]), validate({
    data: { type: 'STRING', required: true, maxLength: service.MAX_BASE64_LENGTH }
  }), service.savePhoto)

  app.delete('/api/user/photo', authorize([USER_ROLES.USER]), service.deletePhoto)
}
