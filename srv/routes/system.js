const fs = require('fs')
const path = require('path')
const { csrfTokenEndpoint } = require('../server/csrf')

const { version } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json')).toString())

const getDevice = (req, res) => {
  return res.status(200).send({ isMobile: req.useragent.isMobile && !req.useragent.isTablet })
}

const getVersion = (_req, res) => {
  return res.status(200).send({ version, stage: env.stage })
}

module.exports = (app) => {
  app.get('/api/device', getDevice)
  app.get('/api/version', getVersion)
  app.get('/api/csrf-token', csrfTokenEndpoint)
}
