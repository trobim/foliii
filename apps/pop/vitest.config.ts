import { defineConfig } from 'vitest/config';

// Le robot joue des parties entières à chaque niveau vérifié : plus de 5 s sur une machine de CI
// chargée. Même marge que game-core.
export default defineConfig({ test: { testTimeout: 20_000 } });
