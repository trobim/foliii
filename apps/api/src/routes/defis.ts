import { isDeepStrictEqual } from 'node:util';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ANCRES_NOTIFICATIONS, JEUX } from '@foliii/content';
import {
  AmiDefiSchema,
  batDefi,
  DEFI_JOURS,
  DEFI_MAX_OCTETS,
  DEFIS_POULS_MS,
  DefiRangeSchema,
  EnvoyerDefiSchema,
  JEUX_DEFIS,
  RepondreDefiSchema,
  type AttenteDefi,
  type Avatar,
  type Defi,
  type DefiRange,
  type JeuDefi,
  type LigneDefi,
  type ListeDefis,
} from '@foliii/protocol';
import { erreur, exigerJoueur, lireJson, type Deps, type Env } from '../contexte.ts';
import type { DefiLigne } from '../depot.ts';
import { moiEtMesAmis } from '../entreAmis.ts';
import { JUGES } from '../juges.ts';
import { prevenir } from '../notifications.ts';
import { duelsQuiAttendent } from './duelsCannon.ts';

/**
 * Les défis entre amis, les mêmes pour tous les jeux (docs/decisions/0020-defis-entre-amis.md). Le
 * serveur relit chaque résultat avec les règles du jeu (juges.ts), compte les victoires et prévient.
 */
export const defis = new Hono<Env>();

const JOUR_MS = 24 * 60 * 60 * 1000;
const DUREE_MS = DEFI_JOURS * JOUR_MS;
/** Un « je suis là » peut se perdre en route. */
const PRESENT_MS = 2.5 * DEFIS_POULS_MS;

/**
 * Relire un résultat coûte du calcul : au plus tant par minute et par joueur, bien plus qu'on n'en
 * joue. Compté dans la mémoire de ce serveur, sans rien écrire.
 */
const LECTURES_MINUTE = 12;
const lectures = new Map<string, { depuis: number; n: number }>();
function tropDeLectures(joueur: string, t: number): boolean {
  let l = lectures.get(joueur);
  if (!l || t - l.depuis >= 60_000) {
    for (const [id, { depuis }] of lectures) if (t - depuis >= 60_000) lectures.delete(id);
    lectures.set(joueur, (l = { depuis: t, n: 0 }));
  }
  l.n += 1;
  return l.n > LECTURES_MINUTE;
}

const lireDonnees = (l: DefiLigne | null): DefiRange =>
  DefiRangeSchema.safeParse(l?.donnees).data ?? { enCours: null, fin: null };

interface Ami {
  id: string;
  pseudo: string;
  avatar: Avatar;
}

function ligneDe(
  jeu: JeuDefi,
  l: DefiLigne | null,
  moi: string,
  ami: Ami,
  la: boolean,
  t: number,
): LigneDefi {
  const { enCours, fin } = lireDonnees(l);
  const [a, b] = [l?.victoiresA ?? 0, l?.victoiresB ?? 0];
  const vivant =
    l?.tour && enCours && l.version === JUGES[jeu].version && t - l.changeLe < DUREE_MS
      ? { ...enCours, tour: l.tour, jours: Math.ceil((l.changeLe + DUREE_MS - t) / JOUR_MS) }
      : null;
  return {
    id: ami.id,
    pseudo: ami.pseudo,
    avatar: ami.avatar,
    la,
    moi: l?.a === moi ? a : b,
    lui: l?.a === moi ? b : a,
    etat:
      l?.aVoir === moi && fin ? 'fini' : !vivant ? 'libre' : vivant.tour === moi ? 'moi' : 'lui',
    jours: vivant?.jours ?? 0,
    niveau: vivant?.niveau ?? null,
    score: vivant?.score ?? null,
  };
}
function vueDe(jeu: JeuDefi, l: DefiLigne | null, moi: string, ami: Ami, t: number): Defi {
  const ligne = ligneDe(jeu, l, moi, ami, false, t);
  const { fin } = lireDonnees(l);
  return {
    ...ligne,
    numero: l?.numero ?? 0,
    // Seul celui qui doit répondre voit comment l'autre a joué.
    trace: ligne.etat === 'moi' ? (l?.trace ?? null) : null,
    fin: fin && {
      numero: fin.numero,
      niveau: fin.niveau,
      moi: l?.a === moi ? fin.a : fin.b,
      lui: l?.a === moi ? fin.b : fin.a,
    },
  };
}

const jeuDe = (brut: string | undefined): JeuDefi | undefined => JEUX_DEFIS.find((j) => j === brut);

defis.use('*', exigerJoueur);
defis.use(
  '*',
  bodyLimit({ maxSize: DEFI_MAX_OCTETS, onError: (c) => erreur(c, 'partieInvalide', 413) }),
);

/** Ce qui attend le joueur dans tous les jeux, le plus récent d'abord : pour la page des jeux. */
defis.get('/', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const joueur = c.get('joueur');
  const moi = joueur.id;
  const [joueurs, lignes, duels] = await Promise.all([
    moiEtMesAmis(depot, joueur),
    depot.listerDefis(moi),
    depot.listerDuelsCannon(moi),
  ]);
  const t = maintenant();
  const amis = new Map(joueurs.filter((j) => !j.moi).map((j) => [j.id, j]));
  const attente = lignes
    .sort((x, y) => y.changeLe - x.changeLe)
    .flatMap((l): AttenteDefi[] => {
      const jeu = jeuDe(l.jeu);
      const ami = amis.get(l.a === moi ? l.b : l.a);
      if (!jeu || !ami) return [];
      const { id, pseudo, avatar, etat, score } = ligneDe(jeu, l, moi, ami, false, t);
      return etat === 'moi' || etat === 'fini'
        ? [{ jeu, id, pseudo, avatar, etat, score, depuis: l.changeLe }]
        : [];
    });
  for (const { id, etat, depuis } of duelsQuiAttendent(duels, moi, t)) {
    const ami = amis.get(id);
    if (ami)
      attente.push({
        jeu: 'cannon',
        id,
        pseudo: ami.pseudo,
        avatar: ami.avatar,
        etat,
        score: null,
        depuis,
      });
  }
  return c.json({ defis: attente }, 200);
});

/** Mes amis dans ce jeu. Le jeu le redemande tant qu'il est à l'écran : c'est le point vert. */
defis.get('/:jeu', async (c) => {
  const jeu = jeuDe(c.req.param('jeu'));
  if (!jeu) return erreur(c, 'interne', 404);
  const { depot, maintenant } = c.get('deps');
  const joueur = c.get('joueur');
  const t = maintenant();
  const [joueurs, lignes] = await Promise.all([
    moiEtMesAmis(depot, joueur),
    depot.listerDefis(joueur.id, jeu),
    depot.noterPresentDefis(joueur.id, jeu, new Date(t)).catch(() => undefined),
  ]);
  const amis = joueurs.filter((j) => !j.moi);
  const la = await presents(
    c.get('deps'),
    jeu,
    amis.map((a) => a.id),
    t,
  );
  const avec = new Map(lignes.map((l) => [l.a === joueur.id ? l.b : l.a, l]));
  return c.json(
    {
      joueur: { pseudo: joueur.pseudo, avatar: joueur.avatar },
      amis: amis.map((ami) =>
        ligneDe(jeu, avec.get(ami.id) ?? null, joueur.id, ami, la.has(ami.id), t),
      ),
    } satisfies ListeDefis,
    200,
  );
});

/** Savoir qui est là est un plus : si la table ne répond pas, les défis continuent sans. */
const presents = ({ depot }: Deps, jeu: JeuDefi, ids: string[], t: number) =>
  depot.presentsDefis(jeu, ids, new Date(t - PRESENT_MS)).catch(() => new Set<string>());

/** Le jeu et l'ami de l'adresse ; null : l'un des deux n'est pas permis. */
async function lire(c: Context<Env>): Promise<{ jeu: JeuDefi; ami: Ami; moi: string } | null> {
  const jeu = jeuDe(c.req.param('jeu'));
  const id = AmiDefiSchema.safeParse(c.req.param('ami')).data;
  if (!jeu || !id) return null;
  const joueur = c.get('joueur');
  const joueurs = await moiEtMesAmis(c.get('deps').depot, joueur);
  const ami = joueurs.find((j) => j.id === id && !j.moi);
  return ami ? { jeu, ami, moi: joueur.id } : null;
}

defis.get('/:jeu/:ami', async (c) => {
  const lu = await lire(c);
  if (!lu) return erreur(c, 'pasAmis', 403);
  const { depot, maintenant } = c.get('deps');
  const l = await depot.lireDefi(lu.jeu, lu.moi, lu.ami.id);
  return c.json(vueDe(lu.jeu, l, lu.moi, lu.ami, maintenant()) satisfies Defi, 200);
});

/** Écrit ce que `changer` rend ; l'autre a pu écrire au même instant : on relit et on recommence. */
async function modifier(
  c: Context<Env>,
  { jeu, ami, moi }: { jeu: JeuDefi; ami: Ami; moi: string },
  changer: (l: DefiLigne | null, vue: Defi, t: number) => DefiLigne | 'pareil' | 'conflit',
  apres?: () => Promise<void>,
) {
  const { depot, maintenant } = c.get('deps');
  for (let essai = 0; essai < 3; essai++) {
    const l = await depot.lireDefi(jeu, moi, ami.id);
    const t = maintenant();
    const vue = vueDe(jeu, l, moi, ami, t);
    const neuf = changer(l, vue, t);
    if (neuf === 'conflit') return erreur(c, 'conflit', 409);
    if (neuf === 'pareil') return c.json(vue, 200);
    if (!(await depot.ecrireDefi(neuf))) continue;
    await apres?.();
    return c.json(vueDe(jeu, neuf, moi, ami, t) satisfies Defi, 200);
  }
  return erreur(c, 'interne', 503);
}

/** Les jeux qui annoncent leur défi à leur façon. */
const ANNONCES: Readonly<Partial<Record<JeuDefi, 'defiCasseTete' | 'defiAttaque'>>> = {
  machine: 'defiCasseTete',
  guard: 'defiAttaque',
};
/** Prévient l'ami, sauf s'il est dans le jeu : il le voit déjà. */
async function dire(
  c: Context<Env>,
  { jeu, ami, moi }: { jeu: JeuDefi; ami: Ami; moi: string },
  message: 'defiJeu' | 'defiCasseTete' | 'defiAttaque' | 'defiJoue',
): Promise<void> {
  const deps = c.get('deps');
  if ((await presents(deps, jeu, [ami.id], deps.maintenant())).has(ami.id)) return;
  const { nom, adresse } = JEUX.find((j) => j.id === jeu)!;
  await prevenir(deps, ami.id, {
    message,
    de: `${jeu}:${moi}`,
    valeurs: { pseudo: c.get('joueur').pseudo, jeu: nom },
    jeu,
    adresse: `${adresse}${ANCRES_NOTIFICATIONS.defis}`,
  });
}

/** Je défie cet ami avec ce résultat. S'il m'a déjà défié, c'est à moi de répondre d'abord. */
defis.post('/:jeu/:ami', async (c) => {
  const envoi = EnvoyerDefiSchema.safeParse(await lireJson(c)).data;
  if (!envoi) return erreur(c, 'partieInvalide', 400);
  const lu = await lire(c);
  if (!lu) return erreur(c, 'pasAmis', 403);
  const { jeu, ami, moi } = lu;
  const { niveau, resultat } = envoi;
  const { depot, maintenant } = c.get('deps');
  // Un défi est déjà en cours : inutile de relire la partie, sauf si c'est peut-être celle-ci.
  const l = await depot.lireDefi(jeu, moi, ami.id);
  const vu = ligneDe(jeu, l && { ...l, aVoir: null }, moi, ami, false, maintenant());
  if (vu.etat === 'moi' || (vu.etat === 'lui' && vu.niveau !== niveau))
    return erreur(c, 'conflit', 409);
  if (tropDeLectures(moi, maintenant())) return erreur(c, 'tropDeDemandes', 429);
  const jugement = JUGES[jeu].juger(niveau, resultat);
  if (!jugement) return erreur(c, 'partieInvalide', 400);
  const { score, trace } = jugement;
  return modifier(
    c,
    lu,
    (l, _, t) => {
      const { etat, ...deja } = ligneDe(jeu, l && { ...l, aVoir: null }, moi, ami, false, t);
      // La réponse s'était perdue en route : ce défi est déjà parti.
      if (etat === 'lui' && deja.niveau === niveau && isDeepStrictEqual(l?.trace, trace))
        return 'pareil';
      if (etat !== 'libre') return 'conflit';
      const [a, b] = moi < ami.id ? [moi, ami.id] : [ami.id, moi];
      return {
        ...{ jeu, a, b },
        victoiresA: l?.victoiresA ?? 0,
        victoiresB: l?.victoiresB ?? 0,
        numero: (l?.numero ?? 0) + 1,
        version: JUGES[jeu].version,
        donnees: { enCours: { niveau, score }, fin: lireDonnees(l).fin } satisfies DefiRange,
        trace,
        tour: ami.id,
        aVoir: l?.aVoir ?? null,
        changeLe: t,
        revision: l?.revision ?? 0,
      };
    },
    () => dire(c, lu, ANNONCES[jeu] ?? 'defiJeu'),
  );
});

/**
 * J'ai joué son défi : on compare, et le gagnant prend un point. Dans certains jeux, c'est d'abord à
 * l'autre de jouer (`suite`).
 */
defis.post('/:jeu/:ami/reponse', async (c) => {
  const envoi = RepondreDefiSchema.safeParse(await lireJson(c)).data;
  if (!envoi) return erreur(c, 'partieInvalide', 400);
  const lu = await lire(c);
  if (!lu) return erreur(c, 'pasAmis', 403);
  const { jeu, ami, moi } = lu;
  const { numero, resultat } = envoi;
  const { depot, maintenant } = c.get('deps');
  const avant = await depot.lireDefi(jeu, moi, ami.id);
  const niveau = lireDonnees(avant).enCours?.niveau;
  const aMoi = niveau && avant?.numero === numero && avant.tour === moi;
  if (aMoi && tropDeLectures(moi, maintenant())) return erreur(c, 'tropDeDemandes', 429);
  const juge = JUGES[jeu];
  const jugement = !aMoi
    ? undefined
    : juge.repondre
      ? juge.repondre(avant.trace, resultat, niveau)
      : juge.juger(niveau, resultat);
  if (jugement === null) return erreur(c, 'partieInvalide', 400);
  const suite = jugement && 'suite' in jugement ? jugement.suite : undefined;
  return modifier(
    c,
    lu,
    (l, vue, t) => {
      // La réponse s'était perdue en route : ce défi est déjà compté, ou déjà chez l'autre.
      if (vue.fin?.numero === numero) return 'pareil';
      if (l?.numero === numero && l.tour === ami.id && juge.dejaSuivi?.(l.trace, resultat))
        return 'pareil';
      const { enCours } = lireDonnees(l);
      const { etat } = ligneDe(jeu, l && { ...l, aVoir: null }, moi, ami, false, t);
      if (!l || !enCours || !jugement || etat !== 'moi' || l.numero !== numero) return 'conflit';
      if (suite !== undefined)
        return {
          ...l,
          donnees: {
            enCours: { niveau: enCours.niveau, score: jugement.score },
            fin: lireDonnees(l).fin,
          } satisfies DefiRange,
          trace: suite,
          tour: ami.id,
          changeLe: t,
        };
      const contre = ('contre' in jugement ? jugement.contre : undefined) ?? enCours.score;
      const [a, b] = l.a === moi ? [jugement.score, contre] : [contre, jugement.score];
      return {
        ...l,
        victoiresA: l.victoiresA + (batDefi(jeu, a, b) ? 1 : 0),
        victoiresB: l.victoiresB + (batDefi(jeu, b, a) ? 1 : 0),
        donnees: {
          enCours: null,
          fin: { numero, niveau: enCours.niveau, a, b },
        } satisfies DefiRange,
        trace: null,
        tour: null,
        aVoir: ami.id,
        changeLe: t,
      };
    },
    () => dire(c, lu, suite === undefined ? 'defiJoue' : (ANNONCES[jeu] ?? 'defiJeu')),
  );
});

/** J'ai vu le résultat. */
defis.post('/:jeu/:ami/vu', async (c) => {
  const lu = await lire(c);
  if (!lu) return erreur(c, 'pasAmis', 403);
  return modifier(c, lu, (l) => (l?.aVoir === lu.moi ? { ...l, aVoir: null } : 'pareil'));
});
