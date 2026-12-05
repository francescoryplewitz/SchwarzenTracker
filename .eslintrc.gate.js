module.exports = {
  root: true,
  env: {
    node: true,
    es2021: true
  },
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module'
  },
  rules: {
    eqeqeq: ['error', 'always', { null: 'ignore' }],
    'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
    'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }],
    'max-depth': ['error', 3],
    'max-statements': ['error', 35],
    complexity: ['error', 15],
    'no-console': 'error',
    'no-else-return': 'error',
    'no-useless-return': 'error',
    'no-var': 'error',
    'object-shorthand': 'error',
    'prefer-const': 'error',
    'prefer-template': 'error'
  },
  overrides: [
    {
      files: ['srv/server/logger.js', 'srv/server/Logger.js'],
      rules: {
        'no-console': 'off'
      }
    },
    {
      // Temporary exception until Etappe 3/4/5 splits these services
      files: ['srv/services/workouts.js', 'srv/services/plans.js', 'srv/services/exercises.js'],
      rules: {
        'max-lines': 'off'
      }
    }
  ]
}
