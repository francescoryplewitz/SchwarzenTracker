const LOG = new Logger('DEV-ROUTES')
const { getUsers, getConfig, setConfig, logout } = require('../services/dev')
const { authorize } = require('../server/authentication/authorization')
const { USER_ROLES } = require('../constants/user-roles')

module.exports = (app) => {
  if (!['development', 'test'].includes(process.env.NODE_ENV)) {
    LOG.info('Dev routes disabled - not in development or test mode')
    return
  }

  LOG.info('Registering dev routes')

  app.get('/api/dev/users', getUsers)
  app.get('/api/dev/config', getConfig)
  app.post('/api/dev/config', setConfig)
  app.post('/api/dev/logout', logout)

  app.get('/api/dev/test/admin-only', authorize([USER_ROLES.ADMIN]), (_req, res) => {
    res.status(200).json({ access: 'admin' })
  })

  app.get('/api/dev/test/user-only', authorize([USER_ROLES.USER]), (_req, res) => {
    res.status(200).json({ access: 'user' })
  })
}
