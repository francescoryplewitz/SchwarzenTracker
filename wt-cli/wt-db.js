#!/usr/bin/env node

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { buildWtProcessEnv, resolveWtRuntime } = require('./wt-runtime')
const { restoreSchema } = require('../scripts/restore-schema')

function run (command, args, env) {
  execFileSync(command, args, { stdio: 'inherit', env })
}

function syncSchema (env) {
  run('npx', ['prisma', 'generate'], env)
  run('node', ['custom-prisma-handler/db-schema.js', 'apply', '--url', env.DATABASE_URL], env)
}

function prepareTestSchema () {
  const env = buildWtProcessEnv({ profile: 'test', schemaRole: 'test' })
  run('npm', ['run', 'db:start-local'], env)
  run('npx', ['prisma', 'generate'], env)
  run('node', ['custom-prisma-handler/db-schema.js', 'reset', '--url', env.DATABASE_URL], env)
}

// The pg_dump of the container always matches the server version, a local pg_dump often does not
function dumpSchema (runtime, schema, dumpFile) {
  const fileDescriptor = fs.openSync(dumpFile, 'w')
  try {
    execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'pg_dump', '-U', runtime.db.username, '-d', runtime.db.database, '--schema', schema, '--no-owner', '--no-privileges'], {
      cwd: path.resolve('.local-development'),
      stdio: ['ignore', fileDescriptor, 'inherit']
    })
  } finally {
    fs.closeSync(fileDescriptor)
  }
}

// Copies sourceSchema into the schema of env.DATABASE_URL and aligns it with prisma/schema.prisma of this branch
async function copySchema (runtime, sourceSchema, env) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-schema-'))
  const dumpFile = path.join(work, 'dump.sql')

  run('npm', ['run', 'db:start-local'], env)
  try {
    dumpSchema(runtime, sourceSchema, dumpFile)
    await restoreSchema({ dumpFile, sourceSchema, databaseUrl: env.DATABASE_URL })
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
  syncSchema(env)
}

// Rebuilds the shared template st_template_dev from the dev schema of the main repo (development.db.schema)
function refreshTemplateSchema () {
  const runtime = resolveWtRuntime({ profile: 'development', schemaRole: 'template' })
  return copySchema(runtime, runtime.sourceDevSchema, buildWtProcessEnv({ profile: 'development', schemaRole: 'template' }))
}

// Copies the template into the dev schema of this worktree
function prepareDevSchema () {
  const runtime = resolveWtRuntime({ profile: 'development', schemaRole: 'dev' })
  return copySchema(runtime, runtime.schemas.template, buildWtProcessEnv({ profile: 'development', schemaRole: 'dev' }))
}

async function main () {
  const action = process.argv[2]
  if (action === 'prepare-test') return prepareTestSchema()
  if (action === 'prepare-dev') return prepareDevSchema()
  if (action === 'refresh-template') return refreshTemplateSchema()
  throw new Error(`Unknown action: ${action}`)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
