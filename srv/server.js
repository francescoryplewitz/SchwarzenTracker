global.env = require('./server/enviroment')
global.Logger = require('./server/logger')

const LOG = new Logger('SERVER')
const express = require('express')
const bodyParser = require('body-parser')
const useragent = require('express-useragent')

const app = express()
app.set('trust proxy', 1)
const PORT = env.port ?? 5001

const cookieParser = require('cookie-parser')
const registerRoutes = require('./routes/index')
const registerHeaders = require('./server/headers')
const registerAuthentication = require('./server/authentication/index')
const registerSession = require('./server/authentication/session')
const registerAppContract = require('./server/app-contract')
const registerProduction = require('./server/production')
const { apiLimiter } = require('./server/rate-limit')
const { doubleCsrfProtection, csrfErrorHandler } = require('./server/csrf')
const { handleUnexpectedError, sendNotFoundError } = require('./server/api-errors')
const dg = require('./data/data-generator')

const isDevOrTest = ['development', 'test'].includes(process.env.NODE_ENV)

const registerTestShutdown = (server) => {
  if (process.env.NODE_ENV !== 'test') return
  app.get('/shutdown', () => {
    server.close()
    process.exit(0)
  })
}

const startServer = async () => {
  app.use(useragent.express())
  app.use(bodyParser.json({ limit: '50mb' }))
  app.use((req, _res, next) => {
    LOG.http(req)
    next()
  })

  registerProduction(app)
  registerHeaders(app)
  app.use(apiLimiter)
  app.use(cookieParser())
  registerSession(app)
  registerAppContract(app)
  await registerAuthentication(app)

  if (!isDevOrTest) {
    app.use(doubleCsrfProtection)
    app.use(csrfErrorHandler)
  }

  registerRoutes(app)
  if (isDevOrTest) await dg.init()

  const server = app.listen(PORT, () => {
    LOG.info(`App listening on port ${PORT}`)
    LOG.alert('Server has started')
  })
  registerTestShutdown(server)
  app.use((_req, res) => sendNotFoundError(res, 'Route not found'))
  app.use(handleUnexpectedError)
}

startServer()
