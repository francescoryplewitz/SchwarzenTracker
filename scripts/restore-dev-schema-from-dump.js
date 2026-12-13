#!/usr/bin/env node

const { parseArgs } = require('node:util')
const { restoreSchema } = require('./restore-schema')

const main = async () => {
  const { values, positionals } = parseArgs({
    options: { url: { type: 'string' } },
    allowPositionals: true
  })
  const [dumpFile, sourceSchema] = positionals
  if (dumpFile == null || sourceSchema == null) throw new Error('Usage: npm run db:restore:dev -- <dump-file> <source-schema> [--url <database-url>]')
  process.env.NODE_ENV ??= 'development'
  require('../srv/server/enviroment')
  await restoreSchema({ dumpFile, sourceSchema, databaseUrl: values.url ?? process.env.DATABASE_URL })
  console.log('Schema restore completed successfully')
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
