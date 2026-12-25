import { defineConfig } from 'vitest/config';

// Les essais par propriétés (fast-check) prennent 2 à 4 s à eux seuls. En CI, toutes les suites
// tournent en même temps : la limite de 5 s par défaut les coupait au hasard.
export default defineConfig({ test: { testTimeout: 20_000 } });
