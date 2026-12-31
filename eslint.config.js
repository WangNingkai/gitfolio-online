const js = require('@eslint/js')
const globals = require('globals')
const prettier = require('eslint-plugin-prettier/recommended')

module.exports = [
  js.configs.recommended,
  { languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  { files: ['tests/**/*.js'], languageOptions: { globals: { ...globals.jest, ...globals.browser } } },
  { files: ['assets/*.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  prettier,
]
