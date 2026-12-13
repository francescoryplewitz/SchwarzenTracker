#!/usr/bin/env node

// Runs the app with live reload in the iOS simulator or Android emulator: Vite dev server plus `cap run`
const path = require('path')
const { spawn, spawnSync } = require('child_process')

const [platform, ...capArgs] = process.argv.slice(2)
if (platform === 'android' && !process.env.ANDROID_HOME) {
  console.error('ANDROID_HOME is not set. Point it to the Android SDK to run the app in the emulator.')
  process.exit(1)
}
const appDir = path.join(__dirname, '..', 'app')
const devPort = process.env.PORT ?? '10000'
const apiUrl = process.env.APP_API_URL ?? 'http://localhost:5001'
const env = {
  ...process.env,
  PORT: devPort,
  APP_API_URL: apiUrl,
  CAP_SERVER_URL: `http://localhost:${devPort}`
}

// The emulator reaches the dev server and the backend of this machine via localhost
const reverseAndroidPorts = () => {
  const adb = path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb')
  for (const port of [devPort, new URL(apiUrl).port]) {
    spawnSync(adb, ['reverse', `tcp:${port}`, `tcp:${port}`], { stdio: 'ignore' })
  }
}

// Own process group, so stopping this script also stops Vite below npm
const devServer = spawn('npm', ['run', 'dev'], { cwd: appDir, env, stdio: ['ignore', 'inherit', 'inherit'], detached: true })
devServer.on('exit', code => process.exit(code ?? 1))
process.on('exit', () => {
  if (devServer.exitCode == null && devServer.signalCode == null) process.kill(-devServer.pid)
})
process.on('SIGINT', () => process.exit(130))
process.on('SIGTERM', () => process.exit(143))

// `cap run` may still boot the emulator, so the ports are reversed again until this script stops
if (platform === 'android') setInterval(reverseAndroidPorts, 2000)

// `cap run` syncs the web assets, so the bundle is built once; the app itself loads from the dev server
const build = spawnSync('npm', ['run', 'build'], { cwd: appDir, env, stdio: 'inherit' })
if (build.status !== 0) process.exit(build.status ?? 1)

const appRun = spawn('npx', ['cap', 'run', platform, ...capArgs], { cwd: appDir, env, stdio: 'inherit' })
appRun.on('exit', code => {
  if (code !== 0) process.exit(code ?? 1)
})
