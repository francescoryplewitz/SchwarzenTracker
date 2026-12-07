import js from '@eslint/js'
import globals from 'globals'
import pluginVue from 'eslint-plugin-vue'

export default [
  { ignores: ['node_modules/**', 'coverage/**', 'dist/**', 'ios/**', 'android/**'] },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error'
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
        __APP_API_URL__: 'readonly',
        __APP_VERSION__: 'readonly'
      }
    },
    rules: {
      'no-alert': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',
      'no-else-return': ['error', { allowElseIf: false }],
      'no-implicit-coercion': ['error', { boolean: false, number: true, string: true }],
      'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Object'][callee.property.name='assign']",
          message: 'Object.assign is not allowed. Mutate directly or build explicit payloads.'
        },
        {
          selector: "CallExpression[callee.name='structuredClone']",
          message: 'structuredClone is not allowed. Use direct mutation or explicit payloads.'
        }
      ],
      'no-useless-return': 'error',
      'no-var': 'error',
      'object-shorthand': ['error', 'always'],
      'prefer-const': 'error',
      'prefer-template': 'error',
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      semi: ['error', 'never'],
      quotes: ['error', 'single', { avoidEscape: true }],
      'vue/component-definition-name-casing': ['error', 'PascalCase'],
      'vue/component-name-in-template-casing': ['error', 'kebab-case', { registeredComponentsOnly: false }],
      'vue/multi-word-component-names': 'error',
      'vue/no-mutating-props': 'error',
      'vue/no-v-html': 'error',
      'vue/max-lines-per-block': ['error', { template: 300, script: 350, style: 300, skipBlankLines: true }],
      'vue/require-explicit-emits': 'error'
    }
  },
  {
    files: ['tests/**/*.js'],
    languageOptions: { globals: { ...globals.vitest } }
  }
]
