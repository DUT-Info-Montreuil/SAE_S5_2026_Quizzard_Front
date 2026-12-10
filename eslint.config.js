import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Une seule apostrophe dans les textes (QUIZZARD-65) : la droite ('), jamais la courbe (’).
      'no-restricted-syntax': [
        'error',
        { selector: 'Literal[value=/’/]', message: 'Apostrophe courbe (’) : utiliser l\'apostrophe droite (\').' },
        { selector: 'TemplateElement[value.raw=/’/]', message: 'Apostrophe courbe (’) : utiliser l\'apostrophe droite (\').' },
        { selector: 'JSXText[value=/’/]', message: 'Apostrophe courbe (’) : utiliser l\'apostrophe droite (\').' },
      ],
    },
  },
])
