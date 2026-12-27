import { Hono, type Context } from 'hono';
import { PARENTS } from '@foliii/content';
import {
  CodeParentsSchema,
  DonnerPlusSchema,
  JetonParentsSchema,
  LimitesSchema,
  type PageParents,
  type ReglesTemps,
} from '@foliii/protocol';
import { jourDe, joursAvant } from '../classement.ts';
import { empreinte } from '../codes.ts';
import { erreur, lireJson, type Env } from '../contexte.ts';
import type { ParentsLigne } from '../depot.ts';

/**
 * La page des parents : pas de compte, le secret du lien (`Authorization: Parents …`, jamais dans
 * l'adresse) ouvre un seul enfant. Un secret inconnu ou coupé : 404, sans dire pourquoi.
 */
export const parents = new Hono<Env>();

const parmi = (choix: readonly number[], n: number | null) => n === null || choix.includes(n);

/** Une demande d'hier n'attend plus de réponse. */
export const reglesDe = (
  { limites, plus, demandeLe, aCode }: ParentsLigne,
  jour: string,
): ReglesTemps => ({
  ...limites,
  plus,
  demande: demandeLe !== null && jourDe(demandeLe) === jour,
  code: aCode,
});

/** Quatre chiffres : salés avec le jeton, le même code donne une empreinte différente par enfant. */
export const empreinteCode = (jeton: string, code: string) => empreinte(`${jeton}:${code}`);

function jetonDe(c: Context<Env>): string | null {
  const lu = /^Parents (\S+)$/.exec(c.req.header('Authorization') ?? '')?.[1];
  return JetonParentsSchema.safeParse(lu).data ?? null;
}

/** Tout ce que la page montre ; `null` : le lien ne marche pas (ou plus). */
async function lirePage(c: Context<Env>, jeton: string | null): Promise<PageParents | null> {
  const { depot, maintenant } = c.get('deps');
  const ligne = jeton && (await depot.parentsParJeton(jeton));
  if (!ligne) return null;
  const jour = jourDe(maintenant());
  // Un jour de plus : chez les parents, c'est peut-être encore hier.
  const depuis = joursAvant(jour, PARENTS.jours);
  const [joueur, temps, amis] = await Promise.all([
    depot.joueurParId(ligne.joueurId),
    depot.lireTemps(ligne.joueurId, depuis),
    depot.listerAmities(ligne.joueurId),
  ]);
  if (!joueur) return null;
  return {
    pseudo: joueur.pseudo,
    avatar: joueur.avatar,
    temps,
    amis: amis
      .filter((a) => a.etat === 'amis')
      .map((a) => ({ pseudo: a.autrePseudo, avatar: a.autreAvatar }))
      .sort((x, y) => x.pseudo.localeCompare(y.pseudo, 'fr')),
    regles: reglesDe(ligne, jour),
  };
}

async function repondre(c: Context<Env>, jeton: string | null) {
  const page = await lirePage(c, jeton);
  return page ? c.json(page, 200) : erreur(c, 'interne', 404);
}

parents.get('/', (c) => repondre(c, jetonDe(c)));

parents.put('/limites', async (c) => {
  const lu = LimitesSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const { semaine, weekend, calme } = lu.data;
  if (
    !parmi(PARENTS.semaine, semaine) ||
    !parmi(PARENTS.weekend, weekend) ||
    (calme && !(parmi(PARENTS.calmeDebuts, calme.debut) && parmi(PARENTS.calmeFins, calme.fin)))
  ) {
    return erreur(c, 'interne', 400);
  }
  const jeton = jetonDe(c);
  if (!jeton || !(await c.get('deps').depot.reglerLimites(jeton, lu.data))) {
    return erreur(c, 'interne', 404);
  }
  return repondre(c, jeton);
});

parents.put('/code', async (c) => {
  const lu = CodeParentsSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const jeton = jetonDe(c);
  const { depot } = c.get('deps');
  if (
    !jeton ||
    !(await depot.changerCodeParents(jeton, await empreinteCode(jeton, lu.data.code)))
  ) {
    return erreur(c, 'interne', 404);
  }
  return repondre(c, jeton);
});

parents.post('/plus', async (c) => {
  const lu = DonnerPlusSchema.safeParse(await lireJson(c));
  if (!lu.success || !parmi([0, ...PARENTS.plus], lu.data.minutes))
    return erreur(c, 'interne', 400);
  const jeton = jetonDe(c);
  const { depot, maintenant } = c.get('deps');
  // À Istanbul, minuit passe avant Zurich ; à Lisbonne, après. Jamais plus d'un jour d'écart.
  const ici = jourDe(maintenant());
  const { minutes, jour = ici } = lu.data;
  const proche = jour >= joursAvant(ici, 1) && jour <= joursAvant(ici, -1);
  if (!jeton || !(await depot.donnerPlus(jeton, proche ? jour : ici, minutes))) {
    return erreur(c, 'interne', 404);
  }
  return repondre(c, jeton);
});
