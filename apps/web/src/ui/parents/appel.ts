import { PageParentsSchema, type Limites, type PageParents } from '@foliii/protocol';
import { jourDe } from './semaine';

const DELAI_MS = 10_000;

/** `coupe` : ce lien n'existe pas ou plus ; `panne` : pas de réponse, rien n'est changé. */
export type Reponse = PageParents | 'coupe' | 'panne';

async function appel(jeton: string, methode: string, quoi: string, corps?: unknown) {
  try {
    const r = await fetch(`/api/parents${quoi}`, {
      method: methode,
      headers: {
        Authorization: `Parents ${jeton}`,
        ...(corps === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: corps === undefined ? null : JSON.stringify(corps),
      signal: AbortSignal.timeout(DELAI_MS),
    });
    if (r.status === 404) return 'coupe';
    return r.ok ? (PageParentsSchema.safeParse(await r.json()).data ?? 'panne') : 'panne';
  } catch {
    return 'panne';
  }
}

export const lirePage = (jeton: string): Promise<Reponse> => appel(jeton, 'GET', '');
export const reglerLimites = (jeton: string, limites: Limites): Promise<Reponse> =>
  appel(jeton, 'PUT', '/limites', limites);
export const changerCode = (jeton: string, code: string): Promise<Reponse> =>
  appel(jeton, 'PUT', '/code', { code });
/** 0 : non à la demande. */
export const donnerPlus = (jeton: string, minutes: number): Promise<Reponse> =>
  appel(jeton, 'POST', '/plus', { minutes, jour: jourDe(new Date()) });
