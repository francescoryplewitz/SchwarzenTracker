#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const { resolveWtRuntime, sanitizeName } = require('./wt-runtime')
const { pickWorktreePath } = require('./wt-picker')
const {
  execCommand,
  parseWtEnvFile,
  getRepoRoot,
  getPrimaryRepoRoot,
  getWorktreeRoot,
  getWorktreeEntries
} = require('./wt-worktree-shared')

const dependencyPaths = ['node_modules', 'app/node_modules', 'ui-kit/node_modules']
const ignoredPaths = ['.secrets-private.json']

function runCommand (command, args, options = {}) {
  execFileSync(command, args, { stdio: 'inherit', ...options })
}

function getManagedWorktrees (repoRoot) {
  const worktreeRoot = getWorktreeRoot(repoRoot)
  return getWorktreeEntries(repoRoot).filter((entry) => entry.path.startsWith(worktreeRoot))
}

function resolveFreeSlot (repoRoot) {
  const usedSlots = new Set(getManagedWorktrees(repoRoot).map((entry) => Number.parseInt(entry.env?.WT_SLOT || '', 10)))
  let slot = 1
  while (usedSlots.has(slot)) slot++
  return slot
}

function branchExists (repoRoot, branch) {
  try {
    execFileSync('git', ['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: repoRoot, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

function copyPath (sourcePath, targetPath) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true })
  execFileSync('cp', ['-a', sourcePath, targetPath], { stdio: 'inherit' })
}

// Uncommitted tracked changes, untracked files and private secrets move along into the new worktree
function copyWorkingTreeChanges (sourceRoot, targetRoot) {
  const patch = execFileSync('git', ['diff', 'HEAD', '--binary', '--full-index'], { cwd: sourceRoot, encoding: 'utf8' })
  if (patch) {
    execFileSync('git', ['apply', '--3way', '--whitespace=nowarn', '-'], { cwd: targetRoot, input: patch, stdio: ['pipe', 'inherit', 'inherit'] })
  }

  const untracked = execCommand('git', ['ls-files', '--others', '--exclude-standard', '-z'], { cwd: sourceRoot })
  untracked.split('\0').filter(Boolean).forEach((relativePath) => {
    copyPath(path.join(sourceRoot, relativePath), path.join(targetRoot, relativePath))
  })

  ignoredPaths.filter((relativePath) => fs.existsSync(path.join(sourceRoot, relativePath))).forEach((relativePath) => {
    copyPath(path.join(sourceRoot, relativePath), path.join(targetRoot, relativePath))
  })
}

function hasDependencies (worktreePath) {
  return dependencyPaths.every((relativePath) => fs.existsSync(path.join(worktreePath, relativePath)))
}

function installDependencies (worktreePath) {
  const repoRoot = getPrimaryRepoRoot(worktreePath)
  dependencyPaths
    .filter((relativePath) => fs.existsSync(path.join(repoRoot, relativePath)) && !fs.existsSync(path.join(worktreePath, relativePath)))
    .forEach((relativePath) => copyPath(path.join(repoRoot, relativePath), path.join(worktreePath, relativePath)))

  if (!hasDependencies(worktreePath)) {
    runCommand('npm', ['run', 'install:all'], { cwd: worktreePath })
  }
}

function runWt (worktreePath, args) {
  runCommand('node', [path.join(worktreePath, 'wt'), ...args], { cwd: worktreePath })
}

function initWorktree (worktreePath) {
  const values = parseWtEnvFile(path.join(worktreePath, '.wt.env'))
  console.log(`\nInitialisiere Worktree: ${worktreePath} (Slot ${values.WT_SLOT})`)

  installDependencies(worktreePath)
  runWt(worktreePath, ['db:prepare:test'])
  runWt(worktreePath, ['db:prepare:dev'])

  console.log(`\nWorktree bereit: ${worktreePath}`)
  console.log(`cd ${worktreePath}`)
  console.log('wt print (zeigt Ports und Schemas)')
}

function createWorktree (rawName) {
  if (!rawName) {
    throw new Error('Du musst einen Namen angeben, z.B. wt new mein-name.')
  }
  const sourceRoot = getRepoRoot(process.cwd())
  const repoRoot = getPrimaryRepoRoot(sourceRoot)
  const name = sanitizeName(rawName)
  const slot = resolveFreeSlot(repoRoot)
  const worktreePath = path.join(getWorktreeRoot(repoRoot), name)

  if (fs.existsSync(worktreePath)) {
    throw new Error(`Der Worktree-Pfad existiert bereits: ${worktreePath}`)
  }

  fs.mkdirSync(path.dirname(worktreePath), { recursive: true })
  if (branchExists(repoRoot, name)) {
    runCommand('git', ['worktree', 'add', worktreePath, name], { cwd: repoRoot })
  } else {
    const base = execCommand('git', ['branch', '--show-current'], { cwd: sourceRoot })
    runCommand('git', ['worktree', 'add', '-b', name, worktreePath, base], { cwd: repoRoot })
  }

  fs.writeFileSync(path.join(worktreePath, '.wt.env'), `WT_NAME=${name}\nWT_SLOT=${slot}\n`)
  copyWorkingTreeChanges(sourceRoot, worktreePath)
  console.log(`\nWorktree erstellt: ${worktreePath} (Branch ${name}, Slot ${slot})`)

  initWorktree(worktreePath)
}

function listWorktrees () {
  const repoRoot = getPrimaryRepoRoot(getRepoRoot(process.cwd()))
  const worktreeRoot = getWorktreeRoot(repoRoot)
  const rows = getWorktreeEntries(repoRoot)
    .filter((entry) => entry.path === repoRoot || entry.path.startsWith(worktreeRoot))
    .map((entry) => ({
      name: entry.env?.WT_NAME || path.basename(entry.path),
      slot: entry.env?.WT_SLOT || '-',
      branch: entry.branch || '-',
      path: entry.path
    }))

  console.table(rows)
}

function askYesNo (question) {
  process.stdout.write(`${question} [y/N] `)
  process.stdin.setEncoding('utf8')
  process.stdin.resume()
  return new Promise((resolve) => {
    process.stdin.once('data', (chunk) => {
      process.stdin.pause()
      resolve(chunk.trim().toLowerCase() === 'y')
    })
  })
}

function dropSchema (runtime, schema) {
  execFileSync('psql', ['-X', '-h', runtime.db.host, '-p', String(runtime.db.port), '-U', runtime.db.username, '-d', runtime.db.database, '-v', 'ON_ERROR_STOP=1', '-c', `DROP SCHEMA IF EXISTS "${schema}" CASCADE`], {
    stdio: 'inherit',
    env: { ...process.env, PGPASSWORD: runtime.db.password }
  })
}

// wt remove <name> deletes without asking and keeps the branch; wt remove without name opens the picker and asks
async function removeWorktree (rawName) {
  const repoRoot = getPrimaryRepoRoot(getRepoRoot(process.cwd()))
  const entries = getManagedWorktrees(repoRoot)
  const selectedPath = rawName ? '' : await pickWorktreePath({ cwd: repoRoot, worktreesOnly: true })
  const entry = rawName
    ? entries.find((item) => item.env?.WT_NAME === sanitizeName(rawName))
    : entries.find((item) => item.path === selectedPath)

  if (!entry) {
    throw new Error('Kein passender Worktree gefunden.')
  }
  if (!rawName && !await askYesNo(`Worktree ${entry.env.WT_NAME} wirklich löschen?`)) {
    console.log('Abgebrochen.')
    return
  }
  const deleteBranch = !rawName && await askYesNo(`Branch ${entry.branch} ebenfalls löschen?`)

  const runtime = resolveWtRuntime({ cwd: entry.path, env: entry.env, profile: 'development' })
  dropSchema(runtime, runtime.schemas.dev)
  dropSchema(runtime, runtime.schemas.test)
  runCommand('git', ['worktree', 'remove', '--force', entry.path], { cwd: repoRoot })
  if (deleteBranch) {
    runCommand('git', ['branch', '-D', entry.branch], { cwd: repoRoot })
  }

  console.log(`\nWorktree gelöscht: ${entry.path}`)
  console.log(`Schemas gelöscht: ${runtime.schemas.dev}, ${runtime.schemas.test}`)
  console.log(`Branch ${deleteBranch ? 'gelöscht' : 'behalten'}: ${entry.branch}`)
}

async function main () {
  const [command, name] = process.argv.slice(2)
  if (command === 'new') return createWorktree(name)
  if (command === 'init') return initWorktree(getRepoRoot(process.cwd()))
  if (command === 'list') return listWorktrees()
  if (command === 'remove') return removeWorktree(name)
  throw new Error('Verwende wt-manager mit new, init, list oder remove.')
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
