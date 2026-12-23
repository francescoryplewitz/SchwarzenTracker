#!/usr/bin/env node

// One-time import of the data of the old web app (dump of its schema) into the new schema.
// The target schema must already have the new structure (db:reset or db:apply); its data is replaced.
// Run npm run db:seed afterwards for the exercise catalog.
const path = require('node:path')
const { parseArgs } = require('node:util')
const { execFileSync } = require('node:child_process')
const { restoreSchema } = require('./restore-schema')

const legacySchema = 'legacy'

const databaseEnv = url => ({
  ...process.env,
  PGHOST: url.hostname,
  PGPORT: url.port === '' ? '5432' : url.port,
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGDATABASE: url.pathname.slice(1)
})

const psql = (url, args) => execFileSync('psql', ['-X', '--no-password', '--set', 'ON_ERROR_STOP=1', ...args], { env: databaseEnv(url), stdio: 'inherit' })

const main = async () => {
  const { values, positionals } = parseArgs({
    options: { url: { type: 'string' } },
    allowPositionals: true
  })
  const [dumpFile, sourceSchema] = positionals
  if (dumpFile == null || sourceSchema == null) throw new Error('Usage: npm run db:migrate:legacy -- <dump-file> <source-schema> [--url <database-url>]')
  process.env.NODE_ENV ??= 'development'
  require('../srv/server/enviroment')
  const target = new URL(values.url ?? process.env.DATABASE_URL)
  const legacy = new URL(target)
  legacy.searchParams.set('schema', legacySchema)
  await restoreSchema({ dumpFile, sourceSchema, databaseUrl: legacy.toString() })
  psql(target, ['--single-transaction', '--set', `target=${target.searchParams.get('schema')}`, '--file', path.join(__dirname, 'legacy-migration.sql')])
  psql(target, ['--command', `DROP SCHEMA "${legacySchema}" CASCADE`])
  console.log('Legacy data migration completed successfully')
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
