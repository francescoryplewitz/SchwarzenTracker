const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

function execCommand (command, args, options = {}) {
  return execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options
  }).trim()
}

function parseWtEnvFile (filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split('\n')
  return lines.reduce((acc, line) => {
    const trimmedLine = line.trim()
    if (!trimmedLine || trimmedLine.startsWith('#')) return acc
    const separatorIndex = trimmedLine.indexOf('=')
    if (separatorIndex === -1) return acc
    const key = trimmedLine.slice(0, separatorIndex)
    const value = trimmedLine.slice(separatorIndex + 1)
    acc[key] = value
    return acc
  }, {})
}

function getRepoRoot (cwd) {
  return execCommand('git', ['rev-parse', '--show-toplevel'], { cwd })
}

function getPrimaryRepoRoot (cwd) {
  const commonGitDir = execCommand('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd })
  return path.resolve(commonGitDir, '..')
}

function getRepoName (repoRoot) {
  return path.basename(repoRoot)
}

function getWorktreeRoot (repoRoot, customPath = '') {
  if (customPath) return path.resolve(repoRoot, customPath)
  return path.resolve(repoRoot, '..', `${getRepoName(repoRoot)}-worktrees`)
}

function getWorktreeEntries (cwd) {
  const output = execCommand('git', ['worktree', 'list', '--porcelain'], { cwd })
  return output.split('\n\n').filter(Boolean).map((block) => {
    const entry = block.split('\n').reduce((acc, line) => {
      const [key, ...rest] = line.split(' ')
      const value = rest.join(' ')
      if (key === 'worktree') acc.path = value
      if (key === 'branch') acc.branch = value.replace('refs/heads/', '')
      if (key === 'HEAD') acc.head = value
      if (key === 'prunable') acc.prunable = value || true
      return acc
    }, {})
    const wtEnvPath = path.join(entry.path, '.wt.env')
    if (fs.existsSync(wtEnvPath)) {
      entry.env = parseWtEnvFile(wtEnvPath)
    }
    return entry
  })
}

module.exports = {
  execCommand,
  parseWtEnvFile,
  getRepoRoot,
  getPrimaryRepoRoot,
  getRepoName,
  getWorktreeRoot,
  getWorktreeEntries
}
