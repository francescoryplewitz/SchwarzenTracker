const fs = require('fs')
const path = require('path')

// Slot 0 (main repo without .wt.env) keeps the regular ports, every further slot moves the whole block by 20
const portStride = 20
const basePorts = {
  app: 5001,
  test: 5010,
  mobile: 10000,
  uiKit: 5173
}
// The local Postgres database is shared with other projects, so the schemas carry a project prefix
const schemaPrefix = 'st'
const templateSchema = `${schemaPrefix}_template_dev`
const defaultWorktreeName = 'schwarzentracker'

function sanitizeName (value) {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || defaultWorktreeName
}

function parseSlot (value) {
  if (value === undefined || value === '') return 0
  const slot = Number.parseInt(value, 10)
  if (Number.isNaN(slot) || slot < 0) {
    throw new Error(`WT_SLOT must be a positive integer. Received: ${value}`)
  }
  return slot
}

function readWtEnvFile (cwd) {
  const filePath = path.join(cwd, '.wt.env')
  if (!fs.existsSync(filePath)) return {}

  return fs.readFileSync(filePath, 'utf8')
    .split('\n')
    .reduce((acc, line) => {
      const trimmedLine = line.trim()
      if (!trimmedLine || trimmedLine.startsWith('#')) return acc
      const separatorIndex = trimmedLine.indexOf('=')
      if (separatorIndex === -1) return acc
      acc[trimmedLine.slice(0, separatorIndex)] = trimmedLine.slice(separatorIndex + 1)
      return acc
    }, {})
}

function resolveRuntimeEnv (cwd, env) {
  return {
    ...readWtEnvFile(cwd),
    ...env
  }
}

function resolvePorts (slot) {
  return Object.fromEntries(Object.entries(basePorts).map(([key, port]) => [key, port + (slot * portStride)]))
}

function resolveSchemaNames (worktreeName, env) {
  return {
    test: env.WT_TEST_SCHEMA || `${schemaPrefix}_${worktreeName}_test`,
    dev: env.WT_DEV_SCHEMA || `${schemaPrefix}_${worktreeName}_dev`,
    template: templateSchema
  }
}

// Same merge as srv/server/enviroment.js: .secrets-private.json overrides everything except in test
function loadProfileConfig (repoRoot, profile) {
  const secrets = JSON.parse(fs.readFileSync(path.join(repoRoot, '.secrets.json'), 'utf8'))
  const config = secrets[profile]
  if (config == null) {
    throw new Error(`Missing profile "${profile}" in .secrets.json`)
  }
  const privateSecretsPath = path.join(repoRoot, '.secrets-private.json')
  if (profile === 'test' || !fs.existsSync(privateSecretsPath)) return config
  return {
    ...config,
    ...JSON.parse(fs.readFileSync(privateSecretsPath, 'utf8'))
  }
}

function buildDatabaseUrl (db, schema) {
  return `${db.type}://${db.username}:${db.password}@${db.host}:${db.port}/${db.database}?schema=${schema}`
}

function resolveWtRuntime (options = {}) {
  const cwd = options.cwd || process.cwd()
  const env = resolveRuntimeEnv(cwd, options.env || process.env)
  const profile = options.profile || env.NODE_ENV || 'development'
  const schemaRole = options.schemaRole || 'dev'
  const slot = parseSlot(env.WT_SLOT)
  const worktreeName = sanitizeName(env.WT_NAME || path.basename(cwd))
  const ports = resolvePorts(slot)
  const schemas = resolveSchemaNames(worktreeName, env)
  const schema = env.WT_DB_SCHEMA || schemas[schemaRole]
  const config = loadProfileConfig(cwd, profile)
  const appPort = profile === 'test' ? ports.test : ports.app

  return {
    profile,
    schemaRole,
    slot,
    worktreeName,
    schemas,
    schema,
    ports,
    appUrl: `http://localhost:${appPort}`,
    db: config.db,
    sourceDevSchema: loadProfileConfig(cwd, 'development').db.schema,
    databaseUrl: buildDatabaseUrl(config.db, schema)
  }
}

// target selects which port PORT carries: the backend (server), the app dev server (mobile) or the kit playground (uiKit)
function buildWtProcessEnv (options = {}) {
  const cwd = options.cwd || process.cwd()
  const runtimeEnv = resolveRuntimeEnv(cwd, options.env || process.env)
  const runtime = resolveWtRuntime(options)
  const target = options.target || 'server'

  return {
    ...process.env,
    ...runtimeEnv,
    NODE_ENV: runtime.profile,
    WT_ENABLED: 'true',
    WT_SLOT: String(runtime.slot),
    WT_NAME: runtime.worktreeName,
    WT_DB_SCHEMA: runtime.schema,
    WT_TEST_SCHEMA: runtime.schemas.test,
    WT_DEV_SCHEMA: runtime.schemas.dev,
    WT_APP_URL: runtime.appUrl,
    APP_API_URL: runtime.appUrl,
    DATABASE_URL: runtime.databaseUrl,
    PORT: String(target === 'server' ? new URL(runtime.appUrl).port : runtime.ports[target])
  }
}

module.exports = {
  basePorts,
  buildWtProcessEnv,
  resolveWtRuntime,
  sanitizeName
}
