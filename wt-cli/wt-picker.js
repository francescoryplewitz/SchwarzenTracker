const path = require('path')
const readline = require('readline')
const {
  getRepoRoot,
  getPrimaryRepoRoot,
  getWorktreeRoot,
  getWorktreeEntries
} = require('./wt-worktree-shared')

function formatLabel (entry, isMainRepo) {
  const name = entry.env?.WT_NAME || path.basename(entry.path)
  const slot = entry.env?.WT_SLOT || '-'
  const branch = entry.branch || '-'
  const suffix = isMainRepo ? 'main' : 'wt'
  return `${name}  slot:${slot}  branch:${branch}  ${suffix}`
}

function collectEntries (options = {}) {
  const cwd = options.cwd || process.cwd()
  const sourceRoot = getRepoRoot(cwd)
  const repoRoot = getPrimaryRepoRoot(sourceRoot)
  const worktreeRoot = getWorktreeRoot(repoRoot)
  const worktreesOnly = Boolean(options.worktreesOnly)
  const entries = getWorktreeEntries(repoRoot)
    .filter((entry) => {
      if (worktreesOnly) return entry.path.startsWith(worktreeRoot)
      return entry.path === repoRoot || entry.path.startsWith(worktreeRoot)
    })
    .map((entry) => {
      const isMainRepo = entry.path === repoRoot
      return {
        ...entry,
        isMainRepo,
        label: formatLabel(entry, isMainRepo)
      }
    })
    .sort((left, right) => {
      if (left.isMainRepo) return -1
      if (right.isMainRepo) return 1

      const leftSlot = Number.parseInt(left.env?.WT_SLOT || '', 10)
      const rightSlot = Number.parseInt(right.env?.WT_SLOT || '', 10)
      if (!Number.isNaN(leftSlot) && !Number.isNaN(rightSlot) && leftSlot !== rightSlot) {
        return leftSlot - rightSlot
      }

      return left.label.localeCompare(right.label)
    })

  if (!entries.length) {
    throw new Error('Keine Worktrees gefunden.')
  }

  return entries
}

function moveToRenderStart (lineCount) {
  if (!lineCount) return
  readline.moveCursor(process.stderr, 0, -lineCount)
  readline.cursorTo(process.stderr, 0)
}

function clearScreen (lineCount) {
  if (!lineCount) return
  moveToRenderStart(lineCount)
  readline.clearScreenDown(process.stderr)
}

function render (entries, selectedIndex, currentPath) {
  const lines = [
    'Worktree waehlen',
    'Pfeiltasten zum Navigieren, Enter zum Bestaetigen, q zum Abbrechen',
    ''
  ]

  entries.forEach((entry, index) => {
    const isSelected = index === selectedIndex
    const isCurrent = currentPath === entry.path
    const prefix = isSelected ? '> ' : '  '
    const currentMarker = isCurrent ? ' [current]' : ''
    const line = `${prefix}${entry.label}${currentMarker}`
    lines.push(isSelected ? `\x1b[7m${line}\x1b[0m` : line)
  })

  process.stderr.write(lines.join('\n'))
  process.stderr.write('\n')
  return lines.length
}

function resolveInitialIndex (entries, currentPath) {
  const currentIndex = entries.findIndex((entry) => entry.path === currentPath)
  return currentIndex === -1 ? 0 : currentIndex
}

function pickWorktreePath (options = {}) {
  const cwd = options.cwd || process.cwd()
  const entries = collectEntries(options)
  const currentPath = path.resolve(cwd)
  let selectedIndex = resolveInitialIndex(entries, currentPath)
  let renderedLines = 0

  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    throw new Error('wt pick braucht ein interaktives Terminal.')
  }

  const cleanup = () => {
    process.stdin.setRawMode(false)
    process.stdin.pause()
    clearScreen(renderedLines)
    process.stderr.write('\x1b[?25h')
  }

  const rerender = () => {
    clearScreen(renderedLines)
    renderedLines = render(entries, selectedIndex, currentPath)
  }

  process.stdin.setEncoding('utf8')
  process.stdin.setRawMode(true)
  process.stdin.resume()
  process.stderr.write('\x1b[?25l')

  rerender()

  return new Promise((resolve, reject) => {
    const onData = (chunk) => {
      if (chunk === '\u0003' || chunk === 'q' || chunk === '\u001b') {
        process.stdin.off('data', onData)
        cleanup()
        reject(new Error('Abgebrochen.'))
        return
      }

      if (chunk === '\r' || chunk === '\n') {
        const selectedEntry = entries[selectedIndex]
        process.stdin.off('data', onData)
        cleanup()
        resolve(selectedEntry.path)
        return
      }

      if (chunk === '\u001b[A' || chunk === 'k') {
        selectedIndex = selectedIndex === 0 ? entries.length - 1 : selectedIndex - 1
        rerender()
        return
      }

      if (chunk === '\u001b[B' || chunk === 'j') {
        selectedIndex = selectedIndex === entries.length - 1 ? 0 : selectedIndex + 1
        rerender()
      }
    }

    process.stdin.on('data', onData)
  })
}

module.exports = {
  pickWorktreePath
}
