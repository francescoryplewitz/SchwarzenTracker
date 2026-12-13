const LOG = new Logger('DEV-ROUTES')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')

module.exports = (app) => {
  if (!['development', 'test'].includes(process.env.NODE_ENV)) {
    LOG.info('Dev routes disabled - not in development or test mode')
    return
  }

  LOG.info('Registering dev routes')

  app.get('/api/dev/test/admin-only', authorize([USER_ROLES.ADMIN]), (_req, res) => {
    res.status(200).json({ access: 'admin' })
  })

  app.get('/api/dev/test/user-only', authorize([USER_ROLES.USER]), (_req, res) => {
    res.status(200).json({ access: 'user' })
  })
}
