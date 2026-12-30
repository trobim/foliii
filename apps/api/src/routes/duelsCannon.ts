import { Hono, type Context } from 'hono';
import {
  DEBUT,
  aDeux,
  VERSION_DUEL,
  jouerTir,
  permises,
  plusFort,
  prixStyle,
  rejouerDuel,
  tirPossible,
  type Ameliorations,
  type Camp,
  type Fait,
  type Habillage,
  type Heros,
} from '@foliii/cannon/regles';
import {
  DUEL_CANNON_JOURS,
  AmiDuelSchema,
  DuelRangeCannonSchema,
  LieuCannonSchema,
  LigneDuelCannonSchema,
  PoulsCannonSchema,
  ProgressionCannonSchema,
  PseudoSchema,
  TirerCannonSchema,
  ViseeCannonSchema,
  type DuelAJouerCannon,
  type DuelCannon,
  type DuelRangeCannon,
  type LieuCannon,
  type LigneDuelCannon,
  type StyleCannon,
  type NouvellesCannon,
} from '@foliii/protocol';
import { erreur, lireJson, type Deps, type Env } from '../contexte.ts';
import type { DuelCannonLigne, PresentCannonLigne } from '../depot.ts';
import { prevenir } from '../notifications.ts';

/**
 * Les duels de Popcorn Cannon, entre amis seulement. Le serveur rejoue chaque duel avec les règles
 * du jeu : c'est lui qui dit à qui c'est, si le tir est permis et qui a gagné. Monté sous routes/cannon.ts,
 * qui exige un joueur connecté.
 */
export const duelsCannon = new Hono<Env>();

const DUREE_MS = DUEL_CANNON_JOURS * 24 * 60 * 60 * 1000;
/** Vu il y a moins longtemps que ça : il a le duel sous les yeux. */
const PRESENT_MS = 12_000;
/** On ne note pas sa présence à chaque question. */
const NOTER_MS = 3_000;

/** Sans nouvelles depuis ce temps-là, il n'y est plus. Plus long là où le jeu en donne moins souvent. */
const FRAIS_MS: Record<LieuCannon, number> = {
  menu: 12_000,
  niveau: 25_000,
  salle: 7_000,
  duel: 7_000,
};
/** Où est ce joueur à cet instant ; null : pas dans le jeu. */
function lieuDe(l: PresentCannonLigne | undefined, t: number): LieuCannon | null {
  const ou = LieuCannonSchema.safeParse(l?.ou).data;
  return l && ou && t - l.vuLe < FRAIS_MS[ou] ? ou : null;
}
/** Il est avec moi : dans la salle d'attente, ou devant notre duel. */
const estLa = (l: PresentCannonLigne | undefined, moi: string, t: number): boolean =>
  l?.avec === moi && ['salle', 'duel'].includes(lieuDe(l, t) ?? '');
/** Ce que mes amis en voient : « en duel » veut dire pris par quelqu'un d'autre que moi. */
function iciDe(l: PresentCannonLigne | undefined, moi: string, t: number): LigneDuelCannon['ici'] {
  const ou = lieuDe(l, t);
  return ou === 'salle' || ou === 'duel' ? (l?.avec === moi ? 'menu' : 'duel') : ou;
}

/** Savoir qui est là est un plus : si la table ne répond pas, les duels continuent sans. */
const presentsOuPersonne = ({ depot }: Deps, ids: string[]) =>
  depot.presentsCannon(ids).catch(() => new Map<string, PresentCannonLigne>());

interface Ami {
  id: string;
  pseudo: string;
}
type Vues = Pick<DuelCannonLigne, 'a' | 'victoiresA' | 'victoiresB'>;
const score = (l: Vues | null, moi: string) => {
  const [a, b] = [l?.victoiresA ?? 0, l?.victoiresB ?? 0];
  return l?.a === moi ? { moi: a, lui: b } : { moi: b, lui: a };
};
const enCours = (l: DuelCannonLigne, t: number): boolean =>
  l.tour !== null && l.version === VERSION_DUEL && t - l.changeLe < DUREE_MS;

function ligneDe(l: DuelCannonLigne | null, moi: string, ami: Ami, t: number): LigneDuelCannon {
  const etat = !l
    ? 'libre'
    : l.aVoir === moi && l.version === VERSION_DUEL
      ? 'fini'
      : !enCours(l, t)
        ? 'libre'
        : l.tour === moi
          ? 'moi'
          : 'lui';
  const dernier = LigneDuelCannonSchema.shape.dernier.safeParse(l?.dernier).data ?? 'debut';
  return { ...ami, ...score(l, moi), etat, dernier, ici: null };
}
function vueDe(l: DuelCannonLigne | null, moi: string, ami: Ami, t: number): DuelCannon {
  const ligne = ligneDe(l, moi, ami, t);
  const range = l && DuelRangeCannonSchema.safeParse(l.donnees).data;
  const vu = (d: Omit<DuelRangeCannon, 'fin'>): DuelAJouerCannon => ({
    graine: d.graine,
    chateau: d.chateau,
    equipe: d.equipe,
    fort: d.fort,
    tirs: d.tirs,
    styles: d.styles,
    camp: d.premier === moi ? 0 : 1,
  });
  const aVoir = ligne.etat === 'fini';
  return {
    ...ligne,
    version: l?.version ?? VERSION_DUEL,
    numero: l?.numero ?? 0,
    duel: range ? vu(range) : null,
    fin: aVoir && range ? vu(range.fin ?? range) : null,
  };
}

/** Les duels où c'est à moi, ou dont je n'ai pas vu la fin : pour la page des jeux. */
export function duelsQuiAttendent(duels: DuelCannonLigne[], moi: string, t: number) {
  return duels.flatMap((l) => {
    const id = l.a === moi ? l.b : l.a;
    const { etat, dernier } = ligneDe(l, moi, { id, pseudo: '' }, t);
    // Le duel que j'ai lancé, ou mon tir d'avant : rien de neuf pour la bannière que j'ai fermée.
    const deMoi = etat === 'moi' && (dernier === 'debut' || dernier === 'rejoue');
    return etat === 'moi' || etat === 'fini' ? [{ id, etat, depuis: deMoi ? 0 : l.changeLe }] : [];
  });
}

/** Ce qu'un joueur a : ses deux amis, tout ce qu'il a acheté, et l'habillage de son château. */
async function chateauDe(
  { depot }: Deps,
  id: string,
): Promise<{ equipe: Heros[]; chateau: Ameliorations; style: StyleCannon }> {
  const { progression } = await depot.lireJeu('cannon', id);
  const { equipe, ameliorations, style, styles } =
    ProgressionCannonSchema.safeParse(progression).data ?? DEBUT;
  // Une couleur payante doit être dans ses achats.
  const porte = (h: Habillage): number => (prixStyle({ styles }, h, style[h]) ? 0 : style[h]);
  return {
    equipe: aDeux(equipe),
    chateau: permises(ameliorations),
    style: {
      drapeau: porte('drapeau'),
      toit: porte('toit'),
      murs: porte('murs'),
      canon: porte('canon'),
    },
  };
}

duelsCannon.get('/', async (c) => {
  const deps = c.get('deps');
  const { depot, maintenant } = deps;
  const moi = c.get('joueur').id;
  const [amities, duels] = await Promise.all([
    depot.listerAmities(moi),
    depot.listerDuelsCannon(moi),
  ]);
  const avec = new Map(duels.map((l) => [l.a === moi ? l.b : l.a, l]));
  const t = maintenant();
  const amis = amisDans(amities);
  const presents = await presentsOuPersonne(
    deps,
    amis.map((a) => a.id),
  );
  const lignes = amis.map((ami) => ({
    ...ligneDe(avec.get(ami.id) ?? null, moi, ami, t),
    ici: iciDe(presents.get(ami.id), moi, t),
  }));
  return c.json({ duels: lignes }, 200);
});

const amisDans = (amities: Awaited<ReturnType<Deps['depot']['listerAmities']>>): Ami[] =>
  amities
    .filter((l) => l.etat === 'amis' && PseudoSchema.safeParse(l.autrePseudo).success)
    .map((l) => ({ id: l.autreId, pseudo: l.autrePseudo }));
/** L'ami de l'adresse ; null : ce n'est pas un ami. */
async function amiDe(deps: Deps, moi: string, brut: string | undefined): Promise<Ami | null> {
  const id = AmiDuelSchema.safeParse(brut).data;
  if (!id) return null;
  return amisDans(await deps.depot.listerAmities(moi)).find((a) => a.id === id) ?? null;
}

/**
 * « Je suis là » : le jeu le répète tant qu'il est à l'écran (chaque seconde en direct), et reçoit
 * ce qui le concerne. Un joueur ne voit que ses amis, et la visée d'un ami seulement s'ils jouent
 * ensemble.
 */
export async function poulsCannon(c: Context<Env>) {
  const lu = PoulsCannonSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const deps = c.get('deps');
  const { depot } = deps;
  const moi = c.get('joueur').id;
  const { ou, avec, refus, visee, connu } = lu.data;
  const t = deps.maintenant();
  const [amities] = await Promise.all([
    depot.listerAmities(moi),
    depot.noterPresentCannon({ joueurId: moi, vuLe: t, ou, avec, refus, visee }),
  ]);
  const amis = amisDans(amities);
  const ami = amis.find((a) => a.id === avec);
  const [presents, ligne, chateau] = await Promise.all([
    depot.presentsCannon(amis.map((a) => a.id)),
    ami && connu ? depot.lireDuelCannon(moi, ami.id) : null,
    ami && ou === 'salle' ? chateauDe(deps, ami.id) : null,
  ]);
  const invites = amis.filter((a) => {
    const l = presents.get(a.id);
    return l?.avec === moi && lieuDe(l, t) === 'salle';
  });
  // Celui à qui j'ai dit « plus tard » ne cache pas les autres.
  const invite = invites.find((a) => a.id !== refus) ?? invites[0];
  const lui = ami && presents.get(ami.id);
  const la = estLa(lui, moi, t);
  const vue = ami && connu ? vueDe(ligne, moi, ami, t) : null;
  const pareil =
    vue?.etat !== 'libre' &&
    vue?.numero === connu?.numero &&
    vue?.duel?.tirs.length === connu?.tirs;
  return c.json(
    {
      invite: invite ?? null,
      lui: ami
        ? {
            ou: lieuDe(lui, t),
            la,
            refuse: lui?.refus === moi && lieuDe(lui, t) !== null,
            visee: la ? (ViseeCannonSchema.safeParse(lui?.visee).data ?? null) : null,
            equipe: chateau?.equipe ?? null,
          }
        : null,
      duel: pareil ? null : vue,
    } satisfies NouvellesCannon,
    200,
  );
}

duelsCannon.get('/:ami', async (c) => {
  const deps = c.get('deps');
  const moi = c.get('joueur').id;
  const ami = await amiDe(deps, moi, c.req.param('ami'));
  if (!ami) return erreur(c, 'pasAmis', 403);
  const l = await deps.depot.lireDuelCannon(moi, ami.id);
  const t = deps.maintenant();
  if (l && t - (l.a === moi ? l.presentA : l.presentB) > NOTER_MS)
    await deps.depot.noterPresenceDuelCannon(moi, ami.id, new Date(t));
  return c.json(vueDe(l, moi, ami, t) satisfies DuelCannon, 200);
});

/** Défier un ami, ou retrouver le duel déjà en cours. Celui qui défie tire le premier ; l'autre en fait alors deux, puis chacun deux. */
duelsCannon.post('/:ami', async (c) => {
  const deps = c.get('deps');
  const { depot } = deps;
  const moi = c.get('joueur').id;
  const ami = await amiDe(deps, moi, c.req.param('ami'));
  if (!ami) return erreur(c, 'pasAmis', 403);
  const t = deps.maintenant();
  // L'autre peut défier au même instant : on relit, et on retrouve son duel.
  for (let essai = 0; essai < 3; essai++) {
    const l = await depot.lireDuelCannon(moi, ami.id);
    if (l && enCours(l, t)) return c.json(vueDe(l, moi, ami, t) satisfies DuelCannon, 200);
    const avant = l && DuelRangeCannonSchema.safeParse(l.donnees).data;
    const [mien, sien] = await Promise.all([chateauDe(deps, moi), chateauDe(deps, ami.id)]);
    // Les deux jouent avec le château du plus fort. Ils se valent : celui qui défie.
    const fort = plusFort(mien, sien);
    // Il n'a pas encore vu la fin : on la lui garde, la revanche l'attend derrière.
    const garder = avant && l.aVoir === ami.id && l.version === VERSION_DUEL;
    const { fin: vieille, ...dernier } = avant ?? {};
    const donnees = {
      graine: crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1,
      chateau: fort.chateau,
      equipe: fort.equipe,
      ...(fort === sien
        ? { fort: 1 as const }
        : plusFort(sien, mien) === mien && { fort: 0 as const }),
      styles: [mien.style, sien.style],
      tirs: [],
      premier: moi,
      ...(garder && { fin: vieille ?? (dernier as DuelRangeCannon) }),
    } satisfies DuelRangeCannon;
    const [a, b] = moi < ami.id ? [moi, ami.id] : [ami.id, moi];
    const neuf: DuelCannonLigne = {
      a,
      b,
      victoiresA: l?.victoiresA ?? 0,
      victoiresB: l?.victoiresB ?? 0,
      numero: (l?.numero ?? 0) + 1,
      version: VERSION_DUEL,
      donnees,
      tour: moi,
      aVoir: garder ? ami.id : null,
      dernier: 'debut',
      changeLe: t,
      presentA: 0,
      presentB: 0,
      revision: l?.revision ?? 0,
    };
    if (await depot.ecrireDuelCannon(neuf))
      return c.json(vueDe(neuf, moi, ami, t) satisfies DuelCannon, 200);
  }
  return erreur(c, 'interne', 503);
});

duelsCannon.post('/:ami/tirs', async (c) => {
  const lu = TirerCannonSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const { numero, rang, tir } = lu.data;
  const deps = c.get('deps');
  const joueur = c.get('joueur');
  const moi = joueur.id;
  const ami = await amiDe(deps, moi, c.req.param('ami'));
  if (!ami) return erreur(c, 'pasAmis', 403);
  // Rejouer tout un duel coûte cher : un tir hors bornes est refusé avant.
  if (!tirPossible(tir)) return erreur(c, 'partieInvalide', 400);
  // L'autre peut écrire au même instant (il vient de voir une fin) : on relit et on revérifie tout.
  for (let essai = 0; essai < 3; essai++) {
    const l = await deps.depot.lireDuelCannon(moi, ami.id);
    const range = l && DuelRangeCannonSchema.safeParse(l.donnees).data;
    const t = deps.maintenant();
    if (!l || !range || l.numero !== numero) return erreur(c, 'conflit', 409);
    // La réponse s'était perdue en route : ce tir est déjà rangé.
    if (JSON.stringify(range.tirs[rang]) === JSON.stringify(tir))
      return c.json(vueDe(l, moi, ami, t) satisfies DuelCannon, 200);
    if (!enCours(l, t) || l.tour !== moi || range.tirs.length !== rang)
      return erreur(c, 'conflit', 409);

    // L'autre passe parfois son tour : le sien a pu commencer avant ce tir.
    const faits: Fait[] = [];
    const p = rejouerDuel(range, range.tirs, faits);
    if (!p) return erreur(c, 'interne', 500);
    const camp: Camp = range.premier === moi ? 0 : 1;
    const lui: Camp = camp === 0 ? 1 : 0;
    if (p.tour !== camp || !jouerTir(p, tir, faits)) return erreur(c, 'partieInvalide', 400);

    const tirs = [...range.tirs, tir];
    const fini = p.phase === 'fini';
    const vainqueur = p.gagnant === null ? null : p.gagnant === camp ? moi : ami.id;
    // L'autre a cette fin à découvrir, ou déjà celle du duel d'avant.
    const aVoir = fini || l.aVoir === ami.id ? ami.id : null;
    const neuf: DuelCannonLigne = {
      ...l,
      victoiresA: l.victoiresA + (vainqueur === l.a ? 1 : 0),
      victoiresB: l.victoiresB + (vainqueur === l.b ? 1 : 0),
      donnees: { ...range, tirs, fin: !fini && aVoir ? range.fin : undefined },
      tour: fini ? null : p.tour === camp ? moi : ami.id,
      aVoir,
      dernier:
        p.tour === camp
          ? 'rejoue'
          : p.tirs[lui] === 0
            ? 'defi'
            : faits.some((f) => (f.quoi === 'casse' || f.quoi === 'fele') && f.bloc.camp === lui)
              ? 'touche'
              : 'rate',
      changeLe: t,
    };
    if (!(await deps.depot.ecrireDuelCannon(neuf))) continue;
    const present =
      t - (l.a === ami.id ? l.presentA : l.presentB) < PRESENT_MS ||
      estLa((await presentsOuPersonne(deps, [ami.id])).get(ami.id), moi, t);
    if (!present && (fini || neuf.tour === ami.id))
      await prevenir(deps, ami.id, {
        message: fini ? 'duelFini' : p.tirs[lui] === 0 ? 'defi' : 'tir',
        de: moi,
        valeurs: { pseudo: joueur.pseudo },
        jeu: 'cannon',
      });
    return c.json(vueDe(neuf, moi, ami, t) satisfies DuelCannon, 200);
  }
  return erreur(c, 'interne', 503);
});

/** Il a vu la fin. */
duelsCannon.post('/:ami/vu', async (c) => {
  const deps = c.get('deps');
  const moi = c.get('joueur').id;
  const ami = await amiDe(deps, moi, c.req.param('ami'));
  if (!ami) return erreur(c, 'pasAmis', 403);
  for (let essai = 0; essai < 3; essai++) {
    const l = await deps.depot.lireDuelCannon(moi, ami.id);
    const t = deps.maintenant();
    if (!l || l.aVoir !== moi) return c.json(vueDe(l, moi, ami, t) satisfies DuelCannon, 200);
    const donnees = { ...(l.donnees as Record<string, unknown>), fin: undefined };
    const neuf = { ...l, donnees, aVoir: null };
    if (await deps.depot.ecrireDuelCannon(neuf))
      return c.json(vueDe(neuf, moi, ami, t) satisfies DuelCannon, 200);
  }
  return erreur(c, 'interne', 503);
});
