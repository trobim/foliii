import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'coverage/**',
      'playwright-report/**',
      '.claude/skills/**',
      'tools/meshy/*.mjs',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // game-core et les règles de Popcorn Metal, de Popcorn Pop et de Popcorn Guard sont purs : pas d'heure système ni de hasard global.
    files: [
      'packages/game-core/src/**/*.ts',
      'apps/metal/src/regles/**/*.ts',
      'apps/pop/src/regles/**/*.ts',
      'apps/guard/src/regles/**/*.ts',
      'apps/tricycle/src/regles/**/*.ts',
      'apps/machine/src/regles/**/*.ts',
      'apps/steam/src/regles/**/*.ts',
      'apps/cannon/src/regles/**/*.ts',
    ],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Passe une graine de hasard en paramètre.' },
        { object: 'Date', property: 'now', message: "Passe l'heure en paramètre." },
      ],
      'no-restricted-globals': ['error', 'fetch', 'window', 'document', 'localStorage'],
    },
  },
);
