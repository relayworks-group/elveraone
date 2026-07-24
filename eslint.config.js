import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      'apps/web/.vite/**',
      'apps/web/dist/**',
      'apps/api/src/db/migrations/**',
      'apps/api/src/db/seeds/**',
      'apps/api/src/modules/invoice/pdf/.generated/**',
      'apps/api/src/modules/invoice/pdf/invoice-templates.bundle.mjs',
    ],
  },

  js.configs.recommended,

  {
    files: ['**/*.{js,jsx,cjs,mjs}'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser, ...globals.es2024 },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'smart'],
      'prefer-const': 'error',
      'no-var': 'error',
      'no-implicit-globals': 'error',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },

  {
    files: ['apps/web/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser },
    },
    settings: { react: { version: '18.3' } },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/jsx-uses-react': 'off',
      // Apostrophes/quotes in JSX text are fine; pre-escaping them hurts readability.
      'react/no-unescaped-entities': 'off',
      // forwardRef components don't need an explicit displayName for our use cases.
      'react/display-name': 'off',
    },
  },

  {
    files: ['apps/api/**/*.js'],
    languageOptions: { globals: { ...globals.node } },
    rules: {
      'no-process-exit': 'off',
    },
  },

  {
    files: ['**/*.test.js', '**/*.spec.js', 'apps/api/test/**/*.js'],
    languageOptions: { globals: { ...globals.jest, ...globals.node } },
  },

  {
    files: ['apps/api/src/db/migrations/**/*.cjs', 'apps/api/src/db/seeds/**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
  },

  prettier,
];
