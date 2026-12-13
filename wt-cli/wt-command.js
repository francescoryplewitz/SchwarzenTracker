#!/usr/bin/env node

const { spawn } = require('child_process')
const { buildWtProcessEnv, resolveWtRuntime } = require('./wt-runtime')

function parseArguments (argv) {
  const [action, ...rest] = argv
  const options = {
    action,
    profile: process.env.NODE_ENV || 'development',
    schemaRole: 'dev',
    target: 'server',
    command: ''
  }

  const separatorIndex = rest.indexOf('--')
  const optionArgs = separatorIndex === -1 ? rest : rest.slice(0, separatorIndex)
  const commandArgs = separatorIndex === -1 ? [] : rest.slice(separatorIndex + 1)

  for (let index = 0; index < optionArgs.length; index += 2) {
    const value = optionArgs[index + 1]
    if (optionArgs[index] === '--env') options.profile = value
    if (optionArgs[index] === '--schema-role') options.schemaRole = value
    if (optionArgs[index] === '--target') options.target = value
  }

  options.command = commandArgs.join(' ')
  return options
}

function runCommand (options) {
  if (!options.command) {
    throw new Error('Missing command after --')
  }

  const child = spawn(options.command, {
    stdio: 'inherit',
    shell: true,
    env: buildWtProcessEnv(options)
  })

  child.on('exit', (code) => {
    process.exit(code || 0)
  })
}

function main () {
  const options = parseArguments(process.argv.slice(2))
  if (options.action === 'print') {
    console.log(JSON.stringify(resolveWtRuntime(options), null, 2))
    return
  }
  if (options.action === 'run') {
    runCommand(options)
    return
  }
  throw new Error(`Unknown action: ${options.action}`)
}

try {
  main()
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
