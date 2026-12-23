#!/usr/bin/env node

const path = require('path')
const { execFileSync } = require('child_process')

const integrationTestCommand = 'export NODE_V8_COVERAGE=coverage/tmp && rm -rf coverage .nyc_output && npm run test:unit && npx start-server-and-test start "$WT_APP_URL/api/health" test:integration && sleep 1 && FORCE_COLOR=1 npx c8 report --exclude-after-remap'

function runNodeScript (scriptName, args = []) {
  execFileSync('node', [path.join(__dirname, scriptName), ...args], { stdio: 'inherit' })
}

function runWrapped (options, command) {
  runNodeScript('wt-command.js', ['run', ...options, '--', command])
}

const dev = ['--env', 'development', '--schema-role', 'dev']
const test = ['--env', 'test', '--schema-role', 'test']

function printHelp () {
  console.log('Worktree CLI')
  console.log('')
  console.log('Standard-Flow (empfohlen):')
  console.log('  wt new <name>')
  console.log('')
  console.log('Commands:')
  console.log('  new, init, list, remove')
  console.log('  pick (öffnet ein neues VS-Code-Fenster), print, run')
  console.log('  start:local, start:mobile, start:ui-kit, mobile:ios, mobile:android')
  console.log('  db:plan, db:apply, db:reset, db:seed, db:prepare:test, db:prepare:dev, db:refresh:template, db:restore:dev')
  console.log('  test:ci, test:provider')
  console.log('')
  console.log('Details: wt-cli/worktree-commands.md')
}

const commands = {
  new: rest => runNodeScript('wt-manager.js', ['new', ...rest]),
  init: rest => runNodeScript('wt-manager.js', ['init', ...rest]),
  list: rest => runNodeScript('wt-manager.js', ['list', ...rest]),
  remove: rest => runNodeScript('wt-manager.js', ['remove', ...rest]),
  pick: rest => runNodeScript('wt-pick.js', rest),
  print: rest => runNodeScript('wt-command.js', ['print', ...rest]),
  run: rest => runNodeScript('wt-command.js', ['run', ...rest]),
  'start:local': () => runWrapped(dev, 'npm run start:local'),
  'start:mobile': () => runWrapped([...dev, '--target', 'mobile'], 'npm run start:mobile'),
  'start:ui-kit': () => runWrapped([...dev, '--target', 'uiKit'], 'npm --prefix ./ui-kit run dev -- --port "$PORT" --strictPort'),
  'mobile:ios': rest => runWrapped([...dev, '--target', 'mobile'], `npm run mobile:ios -- ${rest.join(' ')}`.trim()),
  'mobile:android': rest => runWrapped([...dev, '--target', 'mobile'], `npm run mobile:android -- ${rest.join(' ')}`.trim()),
  'db:plan': () => runWrapped(dev, 'node custom-prisma-handler/db-schema.js plan --url "$DATABASE_URL"'),
  'db:apply': rest => runWrapped(dev, `node custom-prisma-handler/db-schema.js apply --url "$DATABASE_URL" ${rest.join(' ')}`.trim()),
  'db:reset': () => runWrapped(dev, 'node custom-prisma-handler/db-schema.js reset --url "$DATABASE_URL"'),
  'db:seed': () => runWrapped(dev, 'npm run db:seed'),
  'db:prepare:test': () => runNodeScript('wt-db.js', ['prepare-test']),
  'db:prepare:dev': () => runNodeScript('wt-db.js', ['prepare-dev']),
  'db:refresh:template': () => runNodeScript('wt-db.js', ['refresh-template']),
  'db:restore:dev': rest => runWrapped(dev, `npm run db:restore:dev -- ${rest.join(' ')}`),
  'test:ci': () => {
    runNodeScript('wt-db.js', ['prepare-test'])
    runWrapped(test, integrationTestCommand)
  },
  'test:provider': () => {
    runNodeScript('wt-db.js', ['prepare-test'])
    runWrapped(test, 'npx start-server-and-test start "$WT_APP_URL/api/health" test:provider:run')
  }
}

function main () {
  const [command, ...rest] = process.argv.slice(2)

  if (!command || command === '--help' || command === '-h') {
    printHelp()
    return
  }

  if (!Object.hasOwn(commands, command)) {
    throw new Error(`Unknown wt command: ${command}`)
  }

  commands[command](rest)
}

try {
  main()
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
