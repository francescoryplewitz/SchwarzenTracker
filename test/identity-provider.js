// Stand-in for Apple and Google: serves own signing keys and records the calls to the Apple token endpoints
const { createPublicKey, generateKeyPairSync } = require('crypto')
const express = require('express')
const { SignJWT, exportJWK, jwtVerify } = require('jose')
const env = require('../srv/server/enviroment')
const { sha256 } = require('../srv/common/sha256')

const KEY_ID = 'signing-key'
const NONCE = 'random-nonce'
const createKeyPair = () => generateKeyPairSync('rsa', { modulusLength: 2048 })

const keyPairs = { apple: createKeyPair(), google: createKeyPair(), foreign: createKeyPair() }
const defaultClaims = {
  apple: () => ({ iss: 'https://appleid.apple.com', aud: env.appleBundleId, nonce: sha256(NONCE) }),
  google: () => ({ iss: 'https://accounts.google.com', aud: env.googleClientId })
}

const nowInSeconds = () => Math.floor(Date.now() / 1000)

module.exports = new (class {
  constructor () {
    this.nonce = NONCE
    this.reset()
  }

  reset () {
    this.requests = []
    this.keysAvailable = true
    this.revocationAvailable = true
  }

  // Overrides replace default claims, undefined removes one; keyPair signs with the key of another party
  async signToken (provider, overrides = {}, keyPair = provider) {
    const claims = { ...defaultClaims[provider](), iat: nowInSeconds(), exp: nowInSeconds() + 600, ...overrides }
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: KEY_ID })
      .sign(keyPairs[keyPair].privateKey)
  }

  async verifyClientSecret (secret) {
    return jwtVerify(secret, createPublicKey(env.appleSignInKey), { algorithms: ['ES256'], audience: 'https://appleid.apple.com' })
  }

  async sendKeys (provider, res) {
    if (!this.keysAvailable) return res.status(500).end()
    const key = await exportJWK(keyPairs[provider].publicKey)
    return res.json({ keys: [{ ...key, kid: KEY_ID, alg: 'RS256', use: 'sig' }] })
  }

  answerAppleCall (req, res, body) {
    this.requests.push({ path: req.path, body: req.body })
    return this.revocationAvailable ? res.json(body) : res.status(400).json({ error: 'invalid_grant' })
  }

  async start () {
    const app = express()
    app.use(express.urlencoded({ extended: false }))
    app.get('/auth/keys', (_req, res) => this.sendKeys('apple', res))
    app.get('/google/keys', (_req, res) => this.sendKeys('google', res))
    app.post('/auth/token', (req, res) => this.answerAppleCall(req, res, { refresh_token: 'apple-refresh-token' }))
    app.post('/auth/revoke', (req, res) => this.answerAppleCall(req, res, {}))
    await new Promise((resolve, reject) => {
      this.server = app.listen(env.port + 1, resolve).on('error', reject)
    })
  }

  async stop () {
    this.server.closeAllConnections()
    await new Promise(resolve => this.server.close(resolve))
  }
})()
