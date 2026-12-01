import globals from 'globals';
import vueParser from 'vue-eslint-parser';
export default [{ ignores: ['**/dist/**', '**/node_modules/**', 'coverage/**'] }, { files: ['**/*.js'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...globals.node } }, rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_' }], 'no-undef': 'error' } }, { files: ['**/*.vue'], languageOptions: { parser: vueParser, parserOptions: { ecmaVersion: 'latest', sourceType: 'module' }, globals: { ...globals.browser } }, rules: {} }];
