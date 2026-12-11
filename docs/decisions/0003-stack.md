# 0003. Stack technique

- **Date** : 11 décembre 2026. **Proposé par** : Claude. **État** : en place, validation explicite de Fabio attendue.
- Monorepo pnpm + TypeScript 6 (strict). TypeScript 7 écarté pour l'instant : typescript-eslint ne le prend pas encore en charge.
- Jeu : Vite 8, React 19, Three.js via React Three Fiber 9.
- API : Hono 5 sur Vercel Functions (région fra1). Hono 5 n'a plus d'adaptateur Vercel : Vercel exécute directement `export default app`.
- Données : Supabase (eu-central-1), migrations SQL versionnées appliquées par GitHub Actions.
- Tests : Vitest 5, fast-check, Playwright + axe-core.
