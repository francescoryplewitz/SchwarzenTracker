module.exports = (app) => {
  app.get('/api/health', (_req, res) => {
    res.status(200).send({ status: 'ok' })
  })
}
