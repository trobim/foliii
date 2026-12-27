import { afterEach, expect, it, vi } from 'vitest';
import type { JeuGarde } from '@foliii/protocol';
import { creerDepotSupabase } from './depotSupabase.ts';

afterEach(() => vi.unstubAllGlobals());

/** La base, qui répond toujours la même chose et note ce qu'on lui demande. */
function base(reponse: unknown) {
  const appels: { url: string; corps: unknown }[] = [];
  vi.stubGlobal('fetch', async (url: string | URL, init: RequestInit) => {
    const corps = init.body ? JSON.parse(init.body as string) : null;
    appels.push({ url: decodeURIComponent(String(url)), corps });
    return Response.json(reponse);
  });
  return { appels, depot: creerDepotSupabase('http://base.test', 'cle') };
}
const rang = { joueur_id: 'zoe', points: 9, points_semaine: 3, lundi: '2026-12-21' };
const attendu = new Map([['zoe', { gagnes: 4, points: 9, semaine: 3, lundi: '2026-12-21' }]]);
const ligne = { progression: { version: 1 }, gagnes: 4, points: 9 };

it('chaque jeu a sa table et sa fonction', async () => {
  const { appels, depot } = base([{ ...rang, gagnes: 4 }]);
  expect(await depot.rangsJeuDe('steam', ['zoe'])).toEqual(attendu);
  await depot.enregistrerJeu('steam', 'zoe', ligne, 2, '2026-12-21');
  expect(appels[0]!.url).toContain('/steam_joueurs?select=joueur_id,gagnes,');
  expect(appels[1]!.url).toContain('/rpc/enregistrer_progression_steam');
  expect(appels[1]!.corps).toMatchObject({ p_gagnes: 4, p_points: 9, p_revision_attendue: 2 });
});

it('Guard n’a pas la colonne `gagnes` : ses niveaux se lisent dans la progression', async () => {
  const { appels, depot } = base([{ ...rang, niveau: 5 }]);
  expect(await depot.rangsJeuDe('guard', ['zoe'])).toEqual(attendu);
  await depot.enregistrerJeu('guard', 'zoe', ligne, 2, '2026-12-21');
  expect(appels[0]!.url).toContain('/guard_joueurs?select=joueur_id,niveau:progression->niveau,');
  expect(appels[1]!.corps).not.toHaveProperty('p_gagnes');
});

it('un nouveau jeu se range dans la table commune, sans migration', async () => {
  const { appels, depot } = base([{ ...rang, gagnes: 4 }]);
  const jeu = 'nouveau' as JeuGarde;
  expect(await depot.rangsJeuDe(jeu, ['zoe'])).toEqual(attendu);
  await depot.lireJeu(jeu, 'zoe');
  await depot.enregistrerJeu(jeu, 'zoe', ligne, 2, '2026-12-21');
  for (const a of appels.slice(0, 2)) {
    expect(a.url).toContain('/jeux_joueurs?');
    expect(a.url).toContain('jeu=eq.nouveau');
  }
  expect(appels[2]!.url).toContain('/rpc/enregistrer_progression_jeu');
  expect(appels[2]!.corps).toMatchObject({ p_jeu: 'nouveau', p_joueur: 'zoe', p_gagnes: 4 });
});
