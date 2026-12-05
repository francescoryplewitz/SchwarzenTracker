const fs = require('fs')
const {
  filterFailedTests,
  formatFailedTestSummary,
  parseJunitFailures,
  parseLcovCoverage,
  parseMochaLogFailures,
  parseVitestLogFailures
} = require('./test-report-utils')

const title = process.env.SUMMARY_TITLE
const coveragePath = process.env.COVERAGE_LCOV_PATH
const resultsPath = process.env.TEST_RESULTS_PATH
const resultsFormat = process.env.TEST_RESULTS_FORMAT
const summaryFile = process.env.GITHUB_STEP_SUMMARY

const parseResults = () => {
  if (!resultsPath) {
    return {
      tests: 0,
      failures: 0,
      errors: 0,
      skipped: 0,
      failedTests: []
    }
  }

  if (resultsFormat === 'junit') {
    return parseJunitFailures(resultsPath)
  }

  if (resultsFormat === 'vitest-log') {
    return parseVitestLogFailures(resultsPath)
  }

  return parseMochaLogFailures(resultsPath)
}

const coverage = parseLcovCoverage(coveragePath)
const results = parseResults()
const visibleFailedTests = filterFailedTests(results.failedTests)
const lines = [`## ${title}`, '']

lines.push('| Tests | Failures | Errors | Skipped |')
lines.push('| --- | --- | --- | --- |')
lines.push(`| ${results.tests} | ${results.failures} | ${results.errors} | ${results.skipped} |`)
lines.push('')

if (visibleFailedTests.length > 0) {
  lines.push('### Failed Tests')
  lines.push('')

  visibleFailedTests.forEach((failure, index) => {
    lines.push(`${index + 1}. ${formatFailedTestSummary(failure)}`)
  })

  lines.push('')
}

if (coverage) {
  lines.push('### Coverage Total')
  lines.push('')
  lines.push('| Scope | Lines | Functions | Branches |')
  lines.push('| --- | --- | --- | --- |')
  lines.push(`| Total | ${coverage.totals.lines}% | ${coverage.totals.functions}% | ${coverage.totals.branches}% |`)
  lines.push('')
  lines.push('### Coverage Files')
  lines.push('')
  lines.push('| Status | File | Lines | Functions | Branches |')
  lines.push('| --- | --- | --- | --- | --- |')

  coverage.files.forEach((file) => {
    lines.push(`| ${file.status} | ${file.path} | ${file.lines}% | ${file.functions}% | ${file.branches}% |`)
  })
} else {
  lines.push('Coverage report was not generated.')
}

fs.appendFileSync(summaryFile, `${lines.join('\n')}\n`)
