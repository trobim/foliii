import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { BOUQUET_POP, lotPop, LOTS_POP } from '@foliii/content';
import {
  EnregistrerPopSchema,
  FLEURS_PAR_BOUQUET,
  GouterPopSchema,
  POP_MAX_OCTETS,
  ProgressionPopSchema,
  PseudoSchema,
  PuzzlePopSchema,
  fusionnerPop,
  pointsPop,
  type EtatPop,
  type LigneClassementPop,
} from '@foliii/protocol';
import { jourDe } from '../classement.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';

/** Popcorn Pop : la progression, les cadeaux du jour et le classement du joueur connecté. */
export const pop = new Hono<Env>();

pop.use('*', exigerJoueur);
pop.use(
  '*',
  bodyLimit({ maxSize: POP_MAX_OCTETS, onError: (c) => erreur(c, 'partieInvalide', 413) }),
);

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Un jour AAAA-MM-JJ, `n` jours plus tôt. */
const joursAvant = (jour: string, n: number): string =>
  new Date(Date.parse(jour) - n * JOUR_MS).toISOString().slice(0, 10);
/** Le lundi de la semaine de ce jour. */
const lundiDe = (jour: string): string =>
  joursAvant(jour, (new Date(Date.parse(jour)).getUTCDay() + 6) % 7);

/** Une progression abîmée est montrée absente : la prochaine sauvegarde prend sa place. */
const relire = (donnees: unknown) => ProgressionPopSchema.safeParse(donnees).data ?? null;

/** Toutes les routes du joueur répondent par son état complet, relu dans la base. */
async function repondre(c: Context<Env>, jour: string) {
  const l = await c.get('deps').depot.lirePop(c.get('joueur').id, jour);
  // Un lot retiré du contenu depuis ce matin : déjà ouvert, sans détail.
  const lot = LOTS_POP.find((x) => x.id === l.lot) ?? { points: 0, gouters: 0 };
  const etat: EtatPop = {
    jour,
    progression: relire(l.progression),
    bonus: l.bonus,
    gouters: l.gouters,
    fleurs: l.fleurs,
    loto:
      l.lot === null
        ? null
        : {
            gain: { points: lot.points, gouters: lot.gouters },
            dore: 'dore' in lot,
            bouquet: l.bouquet ? { ...BOUQUET_POP } : null,
          },
    puzzle: l.puzzle,
  };
  return c.json(etat, 200);
}
const aujourdhui = (c: Context<Env>): string => jourDe(c.get('deps').maintenant());

pop.get('/moi', (c) => repondre(c, aujourdhui(c)));

/** Garde le meilleur des deux côtés : jamais de conflit, rien ne se perd. */
pop.put('/progression', async (c) => {
  const lu = EnregistrerPopSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const { depot } = c.get('deps');
  const { id } = c.get('joueur');
  const jour = aujourdhui(c);
  // Un autre appareil peut écrire entre la lecture et l'écriture : on relit et on recommence.
  for (let essai = 0; essai < 5; essai++) {
    const { progression, revision } = await depot.lirePop(id, jour);
    const avant = relire(progression);
    const apres = avant ? fusionnerPop(avant, lu.data.progression) : lu.data.progression;
    if (await depot.enregistrerProgressionPop(id, apres, pointsPop(apres), revision, jour))
      return repondre(c, jour);
  }
  return erreur(c, 'interne', 503);
});

/** Le loto du jour. Le serveur tire le lot ; déjà ouvert, on revoit le cadeau d'aujourd'hui. */
pop.post('/loto', async (c) => {
  const jour = aujourdhui(c);
  const hasard = crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
  await c.get('deps').depot.ouvrirLotoPop(c.get('joueur').id, jour, lotPop(hasard), {
    palier: FLEURS_PAR_BOUQUET,
    ...BOUQUET_POP,
  });
  return repondre(c, jour);
});

/** Le score du puzzle d'aujourd'hui, ou d'hier s'il a été commencé avant minuit. */
pop.post('/puzzle', async (c) => {
  const lu = PuzzlePopSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const jour = aujourdhui(c);
  if (lu.data.jour === jour || lu.data.jour === joursAvant(jour, 1))
    await c.get('deps').depot.noterPuzzlePop(c.get('joueur').id, lu.data.jour, lu.data.score);
  return repondre(c, jour);
});

pop.post('/gouter', async (c) => {
  const lu = GouterPopSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const { depot } = c.get('deps');
  const { id } = c.get('joueur');
  const jour = aujourdhui(c);
  const { gouters } = await depot.lirePop(id, jour);
  // Un de moins que prévu : il est déjà mangé, c'est la réponse qui s'était perdue.
  const dejaMange = gouters === lu.data.reserve - 1;
  if (!dejaMange && (gouters !== lu.data.reserve || !(await depot.mangerGouterPop(id))))
    return erreur(c, 'plusDeGouter', 409);
  return repondre(c, jour);
});

/** Les points du joueur et de ses amis acceptés, personne d'autre. */
pop.get('/classement', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur');
  const jour = aujourdhui(c);
  const amis = (await depot.listerAmities(moi.id)).filter(
    // Un compte effacé à l'instant n'a plus de pseudo : il ne doit pas bloquer tout le classement.
    (l) => l.etat === 'amis' && PseudoSchema.safeParse(l.autrePseudo).success,
  );
  const joueurs = [
    { id: moi.id, pseudo: moi.pseudo, moi: true },
    ...amis.map((l) => ({ id: l.autreId, pseudo: l.autrePseudo, moi: false })),
  ];
  const rangs = await depot.classementPop(
    joueurs.map((j) => j.id),
    lundiDe(jour),
    jour,
  );
  const lignes: LigneClassementPop[] = joueurs.map(({ id, ...joueur }) => {
    const r = rangs.find((x) => x.joueurId === id);
    return {
      ...joueur,
      semaine: r?.semaine ?? 0,
      toujours: r?.toujours ?? 0,
      puzzle: r?.puzzle ?? 0,
    };
  });
  return c.json({ lignes }, 200);
});
