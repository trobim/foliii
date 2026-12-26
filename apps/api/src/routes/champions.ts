import { Hono } from 'hono';
import type { JeuId } from '@foliii/content';
import {
  NIVEAUX_CHAMPIONS_MAX,
  NiveauMetalSchema,
  PseudoSchema,
  type Champions,
} from '@foliii/protocol';
import { exigerJoueur, type Env } from '../contexte.ts';
import type { RangMachineLigne } from '../depot.ts';

/** Champions Foliii : les niveaux gagnés dans tous les jeux, par moi et mes amis acceptés. */
export const champions = new Hono<Env>();

champions.use('*', exigerJoueur);

const borner = (n: number) =>
  Number.isFinite(n) ? Math.min(NIVEAUX_CHAMPIONS_MAX, Math.max(0, Math.floor(n))) : 0;

champions.get('/', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur');
  const amis = (await depot.listerAmities(moi.id)).filter(
    // Un compte effacé à l'instant n'a plus de pseudo : il ne doit pas bloquer tout le classement.
    (l) => l.etat === 'amis' && PseudoSchema.safeParse(l.autrePseudo).success,
  );
  const joueurs = [
    { id: moi.id, pseudo: moi.pseudo, moi: true },
    ...amis.map((l) => ({ id: l.autreId, pseudo: l.autrePseudo, moi: false })),
  ];
  const ids = joueurs.map((j) => j.id);
  const [ferme, metal, pop, guard, machine] = await Promise.all([
    depot.classementDe(ids),
    depot.recordsMetalDe(ids),
    depot.niveauxPopDe(ids),
    depot.rangsGuardDe(ids),
    // À RETIRER à l'ouverture de la PR : la base test n'a pas encore cette table, et les autres jeux
    // ne doivent pas perdre leurs points sur l'aperçu privé.
    depot.rangsMachineDe(ids).catch(() => new Map<string, RangMachineLigne>()),
  ]);
  const finis = (id: string) =>
    metal.filter((r) => r.joueurId === id && NiveauMetalSchema.safeParse(r.niveau).success);
  const reponse: Champions = {
    lignes: joueurs.map(({ id, ...joueur }) => ({
      ...joueur,
      niveaux: {
        // Sauf dans Metal, on commence au niveau 1 : ce niveau-là n'est pas encore gagné.
        farm: borner((ferme.get(id)?.niveau ?? 1) - 1),
        // Un record par niveau fini avec au moins un point ; le plus dur rapporte plus.
        metal: finis(id).length,
        metalFacile: finis(id).filter((r) => r.difficulte === 'facile').length,
        metalDifficile: finis(id).filter((r) => r.difficulte === 'difficile').length,
        pop: borner((pop.get(id) ?? 1) - 1),
        guard: borner((guard.get(id)?.niveau ?? 1) - 1),
        machine: borner(machine.get(id)?.finis ?? 0),
      } satisfies Record<JeuId | 'metalFacile' | 'metalDifficile', number>,
    })),
  };
  return c.json(reponse, 200);
});
