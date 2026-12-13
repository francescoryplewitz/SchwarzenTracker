#!/usr/bin/env node

const { execFileSync } = require('child_process')
const { pickWorktreePath } = require('./wt-picker')

function printHelp () {
  console.log('Interaktive Worktree-Auswahl')
  console.log('')
  console.log('Verwendung:')
  console.log('  wt pick')
  console.log('  wt pick --worktrees-only')
}

function openInVsCode (selectedPath) {
  execFileSync('code', [
    '-n',
    selectedPath,
    '--command',
    'extension.js-debug.createDebuggerTerminal',
    '--command',
    'extension.js-debug.createDebuggerTerminal'
  ], {
    stdio: 'inherit'
  })
}

async function main () {
  if (process.argv.includes('--help')) {
    printHelp()
    return
  }

  const selectedPath = await pickWorktreePath({
    worktreesOnly: process.argv.includes('--worktrees-only')
  })

  openInVsCode(selectedPath)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
