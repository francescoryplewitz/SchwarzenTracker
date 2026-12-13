#!/usr/bin/env node

// Builds the app for a real iPhone against the backend behind the tunnel URL `domain` of .secrets-private.json,
// syncs the bundle into the iOS project and opens Xcode; pick the device there and press Run
const path = require('path')
const { execFileSync } = require('child_process')

process.env.NODE_ENV ??= 'development'
const { domain } = require('../srv/server/enviroment')

if (!URL.canParse(domain) || new URL(domain).protocol !== 'https:') {
  console.error(`domain is ${domain}. Set "domain" in .secrets-private.json to the HTTPS tunnel URL of the backend.`)
  process.exit(1)
}

const appDir = path.join(__dirname, '..', 'app')
// Without CAP_SERVER_URL the synced config loads the bundled dist/ instead of a dev server
const { CAP_SERVER_URL, ...env } = process.env
const run = (command, args) => execFileSync(command, args, { cwd: appDir, env: { ...env, APP_API_URL: domain }, stdio: 'inherit' })

console.log(`Building the app against ${domain}`)
run('npm', ['run', 'build'])
run('npx', ['cap', 'sync', 'ios'])
run('npx', ['cap', 'open', 'ios'])
