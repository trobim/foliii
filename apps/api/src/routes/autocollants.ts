import { Hono } from 'hono';
import { autocollantsGagnes, JEUX, type JeuId, type Mesures } from '@foliii/content';
import { mesuresFerme, type Ferme } from '@foliii/game-core';
import {
  JEUX_GARDES,
  mesuresCannon,
  mesuresEtoiles,
  mesuresMachine,
  mesuresMetal,
  mesuresPop,
  PartieMetalSchema,
  ProgressionCannonSchema,
  ProgressionPopSchema,
  SAUVEGARDES,
  type Autocollants,
} from '@foliii/protocol';
import { jourDe } from '../classement.ts';
import { exigerJoueur, type Deps, type Env } from '../contexte.ts';
import { validerFerme } from '../validerFerme.ts';

/** L'album d'autocollants : ceux que mes sauvegardes me font gagner. Rien n'est rangé à part. */
export const autocollants = new Hono<Env>();

autocollants.use('*', exigerJoueur);

/** Une sauvegarde absente ou abîmée ne fait rien gagner. */
async function lireMesures({ depot, maintenant }: Deps, id: string) {
  const [ferme, metal, pop, machine, ...gardes] = await Promise.all([
    depot.lireFerme(id),
    depot.lirePartiesMetal(id),
    depot.lirePop(id, jourDe(maintenant())),
    depot.rangsMachineDe([id]),
    ...JEUX_GARDES.map((jeu) => depot.lireJeu(jeu, id)),
  ]);
  const mesures: Partial<Record<JeuId, Mesures>> = {
    metal: mesuresMetal(metal.map((l) => PartieMetalSchema.safeParse(l.donnees).data ?? null)),
    pop: mesuresPop(
      ProgressionPopSchema.safeParse(pop.progression).data ?? { graines: [] },
      pop.fleurs,
    ),
    machine: mesuresMachine({ finis: machine.get(id)?.finis ?? 0 }),
  };
  const lue = ferme && validerFerme(ferme.donnees);
  if (lue) mesures.farm = mesuresFerme(lue as unknown as Ferme);
  JEUX_GARDES.forEach((jeu, i) => {
    const { progression } = gardes[i]!;
    if (jeu === 'cannon') {
      const p = ProgressionCannonSchema.safeParse(progression).data;
      if (p) mesures.cannon = mesuresCannon(p);
      return;
    }
    const p = SAUVEGARDES[jeu].schema.safeParse(progression).data;
    if (p) mesures[jeu] = mesuresEtoiles(p);
  });
  return mesures;
}

autocollants.get('/', async (c) => {
  const mesures = await lireMesures(c.get('deps'), c.get('joueur').id);
  const reponse: Autocollants = {
    gagnes: JEUX.flatMap(({ id }) => autocollantsGagnes(id, mesures[id] ?? {}).map((a) => a.id)),
  };
  return c.json(reponse, 200);
});
