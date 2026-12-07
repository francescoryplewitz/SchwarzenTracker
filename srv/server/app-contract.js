const { APP_CONTRACT } = require('../constants/app-contract')
const { APP_CONTRACT_EXEMPT_PATHS } = require('../constants/public-paths')
const { sendAppContractRequiredError, sendAppContractUnsupportedError } = require('./api-errors')

const requiresContract = (path) => {
  return path.startsWith('/api/') && !APP_CONTRACT_EXEMPT_PATHS.some(p => path.startsWith(p))
}

const registerAppContract = (app) => {
  app.use((req, res, next) => {
    if (!requiresContract(req.path)) return next()

    const version = req.get(APP_CONTRACT.HEADER)
    if (!version) return sendAppContractRequiredError(res)
    if (!APP_CONTRACT.SUPPORTED_VERSIONS.includes(Number(version))) return sendAppContractUnsupportedError(res)
    next()
  })
}

module.exports = registerAppContract
