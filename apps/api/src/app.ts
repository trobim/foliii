import { Hono } from 'hono';
import type { Sante } from '@foliii/protocol';

/**
 * L'API du jeu. Tout ce que le jeu lit ou écrit passe par ici :
 * le serveur fait foi (les règles viennent de @foliii/game-core).
 */
export const app = new Hono().basePath('/api');

function environnement(): Sante['env'] {
  const v = process.env.VERCEL_ENV;
  return v === 'production' || v === 'preview' ? v : 'development';
}

app.get('/health', (c) => {
  const corps: Sante = {
    ok: true,
    jeu: 'Guinea Pig Foliii',
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local',
    env: environnement(),
  };
  return c.json(corps);
});

export default app;
