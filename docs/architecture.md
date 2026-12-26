# Architecture

```
Tablette ──► Vercel : le jeu (apps/web, fichiers statiques)
         ──► Vercel : Popcorn Metal sous /metal/ (apps/metal, fichiers statiques ; parties via /api/metal)
         ──► Vercel : Popcorn Pop sous /pop/ (apps/pop, fichiers statiques ; progression, loto et classement via /api/pop)
         ──► Vercel : Popcorn Guard sous /guard/ (apps/guard, fichiers statiques ; progression et classement via /api/guard)
         ──► Vercel : Popcorn Tricycle sous /tricycle/ (apps/tricycle, fichiers statiques ; progression et classement via /api/tricycle)
         ──► Vercel : Popcorn Machine sous /machine/ (apps/machine, fichiers statiques ; progression et classement via /api/machine)
         ──► Vercel : Popcorn Steam sous /steam/ (apps/steam, fichiers statiques ; progression et classement via /api/steam)
         ──► Vercel : Popcorn Cannon sous /cannon/ (apps/cannon, fichiers statiques ; progression, classement et duels via /api/cannon)
    │
    ├──► Vercel Functions : /api/* → api/index.ts → apps/api (Hono) + game-core ──► Supabase Postgres
    │       └──► services d'envoi de Google, Apple, Mozilla, Microsoft : notifications (Web Push)
    ├──► Supabase Auth : connexion (pseudo + code d'invitation)            ▲
    └──► Supabase Realtime : notifications entre amis ─────────────────────┘
```

| Pièce        | Technologie                                                     | Pourquoi                                                             |
| ------------ | --------------------------------------------------------------- | -------------------------------------------------------------------- |
| Organisation | Monorepo pnpm, TypeScript strict                                | Un agent voit tout ; une règle change jeu et serveur ensemble        |
| Rendu        | React 19 + Three.js via React Three Fiber, Vite                 | Vraie 3D orbitable ; modèles `.glb` Meshy issus des rendus Gemini    |
| Règles       | `packages/game-core`, pur et testé (Vitest + fast-check)        | Le même code tourne côté jeu (prévision) et côté serveur (vérité)    |
| Contrat      | `packages/protocol`, Zod                                        | Le jeu et le serveur ne peuvent pas diverger                         |
| API          | Hono sur Vercel Functions (région fra1)                         | Démarrage rapide, TypeScript standard, même projet Vercel que le jeu |
| Données      | Supabase Postgres (eu-central-1), migrations SQL versionnées    | Transactions solides, classements en une requête                     |
| Comptes      | Supabase Auth avec e-mail technique dérivé du pseudo            | Aucune adresse réelle d'enfant                                       |
| Temps réel   | Supabase Realtime (Broadcast)                                   | Les fonctions Vercel ne gardent pas de connexion ouverte             |
| Tests        | Vitest, fast-check, Playwright + axe-core (tablette, téléphone) | Règles, invariants, parcours complets, accessibilité                 |
| CI           | GitHub Actions ; aperçu Vercel par pull request                 | Une PR rouge ne se merge pas ; on essaie avant de merger             |

Environnements : **prod** (domaine `foliii.fabioqueiros.ch`, base `foliii-prod`) et **test** (aperçus de PR, base `foliii-test`).
