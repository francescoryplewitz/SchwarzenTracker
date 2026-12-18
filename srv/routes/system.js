const fs = require('fs')
const path = require('path')

const { version } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json')).toString())

const getVersion = (_req, res) => {
  return res.status(200).send({ version, stage: env.stage })
}

module.exports = (app) => {
  app.get('/api/version', getVersion)
}
