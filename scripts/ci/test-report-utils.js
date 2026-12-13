const fs = require('fs')

const readFileIfExists = (filePath) => {
  if (!filePath || !fs.existsSync(filePath)) {
    return null
  }

  return fs.readFileSync(filePath, 'utf8')
}

const ansiPattern = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

const stripAnsi = (value) => value.replace(ansiPattern, '')

const normalizeWhitespace = (value) => value.replace(/\s+/g, ' ').trim()

const parsePercentage = (covered, total) => {
  if (total === 0) {
    return 100
  }

  return Number(((covered / total) * 100).toFixed(2))
}

const getStatusLabel = (value) => {
  if (value >= 90) {
    return 'ok'
  }

  if (value >= 80) {
    return 'watch'
  }

  return 'low'
}

const parseLcovCoverage = (filePath) => {
  const content = readFileIfExists(filePath)

  if (!content) {
    return null
  }

  const records = content.split('end_of_record')
  const files = []
  const totals = {
    linesFound: 0,
    linesHit: 0,
    functionsFound: 0,
    functionsHit: 0,
    branchesFound: 0,
    branchesHit: 0
  }

  records.forEach((record) => {
    const trimmedRecord = record.trim()

    if (!trimmedRecord) {
      return
    }

    const file = {
      path: '',
      linesFound: 0,
      linesHit: 0,
      functionsFound: 0,
      functionsHit: 0,
      branchesFound: 0,
      branchesHit: 0
    }

    trimmedRecord.split('\n').forEach((line) => {
      const separatorIndex = line.indexOf(':')
      const key = separatorIndex === -1 ? line : line.slice(0, separatorIndex)
      const value = separatorIndex === -1 ? '' : line.slice(separatorIndex + 1)

      if (key === 'SF') {
        file.path = value
      }

      if (key === 'LF') {
        file.linesFound = Number(value)
      }

      if (key === 'LH') {
        file.linesHit = Number(value)
      }

      if (key === 'FNF') {
        file.functionsFound = Number(value)
      }

      if (key === 'FNH') {
        file.functionsHit = Number(value)
      }

      if (key === 'BRF') {
        file.branchesFound = Number(value)
      }

      if (key === 'BRH') {
        file.branchesHit = Number(value)
      }
    })

    if (!file.path) {
      return
    }

    totals.linesFound += file.linesFound
    totals.linesHit += file.linesHit
    totals.functionsFound += file.functionsFound
    totals.functionsHit += file.functionsHit
    totals.branchesFound += file.branchesFound
    totals.branchesHit += file.branchesHit

    const lines = parsePercentage(file.linesHit, file.linesFound)
    const functions = parsePercentage(file.functionsHit, file.functionsFound)
    const branches = parsePercentage(file.branchesHit, file.branchesFound)
    const score = Math.min(lines, functions, branches)

    files.push({
      path: file.path,
      lines,
      functions,
      branches,
      score,
      status: getStatusLabel(score)
    })
  })

  files.sort((left, right) => left.score - right.score || left.path.localeCompare(right.path))

  return {
    totals: {
      lines: parsePercentage(totals.linesHit, totals.linesFound),
      functions: parsePercentage(totals.functionsHit, totals.functionsFound),
      branches: parsePercentage(totals.branchesHit, totals.branchesFound)
    },
    files
  }
}

const extractXmlAttributeNumber = (attributes, attributeName) => {
  const match = attributes.match(new RegExp(`\\b${attributeName}="([0-9]+)"`))

  return match ? Number(match[1]) : 0
}

const parseJunitFailures = (filePath) => {
  const xmlContent = readFileIfExists(filePath)

  if (!xmlContent) {
    return {
      tests: 0,
      failures: 0,
      errors: 0,
      skipped: 0,
      failedTests: []
    }
  }

  const failurePattern = /<testcase\b([^>]*)>([\s\S]*?)<\/testcase>/g
  const failedTests = []
  let match = failurePattern.exec(xmlContent)

  while (match) {
    const attributes = match[1]
    const body = match[2]
    const hasFailure = /<(failure|error)\b/.test(body)

    if (hasFailure) {
      const nameMatch = attributes.match(/\bname="([^"]+)"/)
      const classMatch = attributes.match(/\bclassname="([^"]+)"/)
      const failureMessageMatch = body.match(/<(failure|error)\b[^>]*message="([^"]*)"/)

      failedTests.push({
        name: nameMatch ? nameMatch[1] : 'Unnamed test',
        className: classMatch ? classMatch[1] : 'Unknown suite',
        message: failureMessageMatch ? failureMessageMatch[2] : 'No error message available',
        rawText: `${classMatch ? classMatch[1] : 'Unknown suite'}\n${nameMatch ? nameMatch[1] : 'Unnamed test'}\n${failureMessageMatch ? failureMessageMatch[2] : 'No error message available'}`
      })
    }

    match = failurePattern.exec(xmlContent)
  }

  const rootSuiteMatch = xmlContent.match(/<testsuites\b([^>]*)>/)
  const rootSuiteAttributes = rootSuiteMatch ? rootSuiteMatch[1] : ''
  const testSuitePattern = /<testsuite\b([^>]*)>/g
  const aggregatedCounts = {
    tests: 0,
    failures: 0,
    errors: 0,
    skipped: 0
  }
  let suiteMatch = testSuitePattern.exec(xmlContent)

  while (suiteMatch) {
    const attributes = suiteMatch[1]

    aggregatedCounts.tests += extractXmlAttributeNumber(attributes, 'tests')
    aggregatedCounts.failures += extractXmlAttributeNumber(attributes, 'failures')
    aggregatedCounts.errors += extractXmlAttributeNumber(attributes, 'errors')
    aggregatedCounts.skipped += extractXmlAttributeNumber(attributes, 'skipped')

    suiteMatch = testSuitePattern.exec(xmlContent)
  }

  return {
    tests: extractXmlAttributeNumber(rootSuiteAttributes, 'tests') || aggregatedCounts.tests,
    failures: extractXmlAttributeNumber(rootSuiteAttributes, 'failures') || aggregatedCounts.failures,
    errors: extractXmlAttributeNumber(rootSuiteAttributes, 'errors') || aggregatedCounts.errors,
    skipped: extractXmlAttributeNumber(rootSuiteAttributes, 'skipped') || aggregatedCounts.skipped,
    failedTests
  }
}

const parseMochaLogFailures = (filePath) => {
  const rawLogContent = readFileIfExists(filePath)

  if (!rawLogContent) {
    return {
      tests: 0,
      failures: 0,
      errors: 0,
      skipped: 0,
      failedTests: []
    }
  }

  const logContent = stripAnsi(rawLogContent)
  const failedTests = []
  const failingIndex = logContent.search(/\d+\s+failing/)
  const searchableLog = `\n${failingIndex === -1 ? logContent : logContent.slice(failingIndex)}`
  const failureBlockPattern = /\n\s*\d+\)\s+([\s\S]*?)(?=\n\s*\d+\)\s+|\n\s*\d+\s+passing|\n\s*\d+\s+failing|$)/g
  let match = failureBlockPattern.exec(searchableLog)

  while (match) {
    const block = match[1].trim()
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean)
    const headerLines = lines.filter((line) => !line.startsWith('at '))
    const header = headerLines[0] || lines[0] || 'Unknown test'
    const message = lines.slice(1).join(' ').slice(0, 300) || 'No error message available'

    failedTests.push({
      name: header,
      className: 'Mocha',
      message,
      rawText: block
    })

    match = failureBlockPattern.exec(searchableLog)
  }

  const sumOf = (label) => [...logContent.matchAll(new RegExp(`(\\d+)\\s+${label}`, 'g'))].reduce((sum, item) => sum + Number(item[1]), 0)
  const passing = sumOf('passing')
  const failing = sumOf('failing')
  const npmErrorMatch = logContent.match(/npm ERR![^\n]*\n?([^\n]*)/)
  const fallbackFailedTests = failedTests.length > 0
    ? failedTests
    : npmErrorMatch
      ? [{
          name: 'Mocha execution failed',
          className: 'Mocha',
          message: `${npmErrorMatch[0].trim()}`,
          rawText: npmErrorMatch[0].trim()
        }]
      : []

  return {
    tests: passing + failing,
    failures: failing || fallbackFailedTests.length,
    errors: 0,
    skipped: sumOf('pending'),
    failedTests: fallbackFailedTests
  }
}

const parseVitestLogFailures = (filePath) => {
  const rawLogContent = readFileIfExists(filePath)

  if (!rawLogContent) {
    return {
      tests: 0,
      failures: 0,
      errors: 0,
      skipped: 0,
      failedTests: []
    }
  }

  const logContent = stripAnsi(rawLogContent)
  const failedTests = []
  const failurePattern = /^\s*FAIL\s+(.+)\n([^\n]*)/gm
  let match = failurePattern.exec(logContent)

  while (match) {
    const name = match[1].trim()

    failedTests.push({
      name,
      className: 'Vitest',
      message: match[2].trim() || 'No error message available',
      rawText: name
    })

    match = failurePattern.exec(logContent)
  }

  const testsLine = (logContent.match(/^\s*Tests\s+(.+)$/m) || [])[1] || ''
  const errorsMatch = logContent.match(/^\s*Errors\s+(\d+)/m)
  const countOf = (label) => Number((testsLine.match(new RegExp(`(\\d+) ${label}`)) || [])[1] || 0)

  return {
    tests: Number((testsLine.match(/\((\d+)\)/) || [])[1] || 0),
    failures: countOf('failed'),
    errors: errorsMatch ? Number(errorsMatch[1]) : 0,
    skipped: countOf('skipped') + countOf('todo'),
    failedTests
  }
}

const filterFailedTests = (failedTests) => {
  const seen = new Set()

  return failedTests.filter((failure) => {
    const signature = normalizeWhitespace(`${failure.className} ${failure.name} ${failure.message}`).toLowerCase()

    if (seen.has(signature)) {
      return false
    }

    seen.add(signature)

    return true
  })
}

const formatFailedTestSummary = (failure) => {
  const label = failure.className && !['Mocha', 'Vitest'].includes(failure.className) && !failure.name.startsWith(failure.className)
    ? `${failure.className} - ${failure.name}`
    : failure.name

  return normalizeWhitespace(`${label} - ${failure.message}`)
}

module.exports = {
  filterFailedTests,
  formatFailedTestSummary,
  parseJunitFailures,
  parseLcovCoverage,
  parseMochaLogFailures,
  parseVitestLogFailures
}
