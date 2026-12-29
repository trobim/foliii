import {
  DIFFICULTES_METAL,
  MEDAILLES_METAL,
  MONDES_METAL,
  type DifficulteMetal,
  type MedailleMetal,
  type NiveauMetal,
  type PartieMetal,
} from '@foliii/protocol';
import type { Heros } from './reglages';
import type { Niveau } from './niveau';
import { JARDIN } from './niveau';
import { SURGELES } from './frigo';
import { GROTTE } from './grotte';
import { SERRE } from './serre';
import { CIEL } from './ciel';
import { ESPACE } from './espace';
import * as mer from './mer';
import * as neon from './neon';
import * as pyramides from './pyramides';
import * as chateau from './chateau';
import * as fete from './fete';
import * as detours from './detours';
import * as dinos from './dinos';
import { MARAIS } from './marais';
import { PIRATES } from './pirates';
import { TRAIN } from './train';
import { USINE } from './usine';
import { VOLCAN } from './volcan';
import { fusionnerJour, prochaineArme } from './jour';
import { creerMonde } from './monde';
import type { Monde } from './types';

/** Les niveaux déjà jouables ; les autres sont fermés sur la carte. */
export const NIVEAUX: Partial<Record<NiveauMetal, Niveau>> = {
  potager: JARDIN,
  serre: SERRE,
  grotte: GROTTE,
  frigo: SURGELES,
  volcan: VOLCAN,
  train: TRAIN,
  pirates: PIRATES,
  marais: MARAIS,
  usine: USINE,
  ciel: CIEL,
  espace: ESPACE,
  recif: mer.RECIF,
  algues: mer.ALGUES,
  crique: mer.CRIQUE,
  epave: mer.EPAVE,
  courants: mer.COURANTS,
  port: mer.PORT,
  abysses: mer.ABYSSES,
  palais: mer.PALAIS,
  fougeres: dinos.FOUGERES,
  nids: dinos.NIDS,
  cascade: dinos.CASCADE,
  geysers: dinos.GEYSERS,
  cavalcade: dinos.CAVALCADE,
  falaise: dinos.FALAISE,
  goudron: dinos.GOUDRON,
  cratere: dinos.CRATERE,
  ruelle: neon.RUELLE,
  toits: neon.TOITS,
  marche: neon.MARCHE,
  metro: neon.METRO,
  autoroute: neon.AUTOROUTE,
  atelier: neon.ATELIER,
  tour: neon.TOUR,
  gratteciel: neon.GRATTECIEL,
  dunes: pyramides.DUNES,
  oasis: pyramides.OASIS,
  souk: pyramides.SOUK,
  temple: pyramides.TEMPLE,
  tombeau: pyramides.TOMBEAU,
  fleuve: pyramides.FLEUVE,
  tresor: pyramides.TRESOR,
  pyramide: pyramides.PYRAMIDE,
  pontlevis: chateau.PONTLEVIS,
  foret: chateau.FORET,
  cuisines: chateau.CUISINES,
  cachots: chateau.CACHOTS,
  sortileges: chateau.SORTILEGES,
  remparts: chateau.REMPARTS,
  banquet: chateau.BANQUET,
  donjon: chateau.DONJON,
  autos: fete.AUTOS,
  stands: fete.STANDS,
  manoir: fete.MANOIR,
  roue: fete.ROUE,
  miroirs: fete.MIROIRS,
  montagnes: fete.MONTAGNES,
  voyance: fete.VOYANCE,
  chapiteau: fete.CHAPITEAU,
  grange: detours.GRANGE,
  cave: detours.CAVE,
  cuisine: detours.CUISINE,
  ski: detours.SKI,
  western: detours.WESTERN,
};
export const MONDES = MONDES_METAL;
/** Tous les niveaux dans l'ordre de la carte : le premier d'un monde suit le dernier de celui d'avant. */
export const ORDRE: readonly NiveauMetal[] = MONDES.flat();
export const mondeDe = (niveau: NiveauMetal): number => MONDES.findIndex((m) => m.includes(niveau));

export const nouvellePartie = (id: string, heros: Heros): PartieMetal => ({
  id,
  heros,
  joue: 0,
  niveaux: {},
  enCours: null,
});

/** Les niveaux sortis avec une cage au bout, et qui ont reçu leur boss ensuite. */
const BOSS_ARRIVES_APRES: readonly NiveauMetal[] = [
  'recif',
  'algues',
  'epave',
  'courants',
  'abysses',
  'fougeres',
  'nids',
  'geysers',
  'cavalcade',
  'goudron',
];
/** Le boss de ce niveau est-il battu ? Un niveau fini avant l'arrivée de son boss l'attend encore. */
export const bossBattu = (partie: PartieMetal, niveau: NiveauMetal): boolean => {
  const fini = partie.niveaux[niveau];
  return fini !== undefined && (fini.boss === true || !BOSS_ARRIVES_APRES.includes(niveau));
};
/** Un niveau déjà fini, avec un nouveau boss à battre. */
export const bossNouveau = (partie: PartieMetal, niveau: NiveauMetal): boolean =>
  niveau in partie.niveaux && !bossBattu(partie, niveau);

/** Le premier monde où il reste des boss à battre, et combien ; null quand ils le sont tous. */
export function bossRestants(partie: PartieMetal): { monde: number; reste: number } | null {
  const reste = MONDES.map((m) => m.filter((n) => !bossBattu(partie, n)).length);
  const monde = reste.findIndex((r) => r > 0);
  return monde < 0 ? null : { monde, reste: reste[monde]! };
}

/**
 * Un monde s'ouvre quand tous les boss des mondes d'avant sont battus (règle de Fabio, 25 décembre
 * 2026). Dans un monde, un niveau s'ouvre quand le précédent est fini, ou un plus loin. Un niveau
 * fini se rejoue toujours, même si son monde attend de nouveaux boss.
 */
export function estOuvert(partie: PartieMetal, niveau: NiveauMetal): boolean {
  if (!(niveau in NIVEAUX)) return false;
  if (niveau in partie.niveaux) return true;
  const monde = mondeDe(niveau);
  if ((bossRestants(partie)?.monde ?? monde) < monde) return false;
  // Commencé avant qu'un niveau ne se glisse devant lui : il reste ouvert.
  if ([partie.enCours, partie.enPause].some((c) => c?.niveau === niveau)) return true;
  const i = MONDES[monde]!.indexOf(niveau);
  return i === 0 || MONDES[monde]!.slice(i - 1).some((n) => n in partie.niveaux);
}

/** Où en est la partie : le niveau commencé, sinon le premier boss à battre, sinon le dernier ouvert. */
export function niveauActuel(partie: PartieMetal): NiveauMetal {
  if (partie.enCours && estOuvert(partie, partie.enCours.niveau)) return partie.enCours.niveau;
  const ouverts = ORDRE.filter((n) => estOuvert(partie, n));
  return ouverts.find((n) => !bossBattu(partie, n)) ?? ouverts.at(-1) ?? 'potager';
}

/**
 * Le niveau proposé après une victoire : celui d'après, même en rejouant un ancien niveau. S'il est
 * fermé, un boss attend encore quelque part : c'est lui qu'on propose.
 */
export function niveauApres(partie: PartieMetal, fini: NiveauMetal): NiveauMetal {
  const suivant = ORDRE[ORDRE.indexOf(fini) + 1];
  // Les nouveaux boss d'abord : inutile de repasser par un niveau où tout est fait.
  if (suivant && bossBattu(partie, suivant)) {
    const nouveaux = ORDRE.filter((n) => bossNouveau(partie, n));
    const vers = nouveaux.find((n) => ORDRE.indexOf(n) > ORDRE.indexOf(fini)) ?? nouveaux[0];
    if (vers) return vers;
  }
  if (suivant && estOuvert(partie, suivant)) return suivant;
  return suivant && fini in partie.niveaux ? niveauActuel(partie) : fini;
}

/** Les héros à gagner : chacun rejoint la bande quand le boss de ce niveau est battu. */
export const HEROS_A_GAGNER: Partial<Record<Heros, NiveauMetal>> = {
  mimou: 'volcan',
  poupi: 'espace',
};
/**
 * Un héros gagné sert dans toutes les parties. `gagnes` : ceux que l'appareil a déjà vus, pour
 * qu'effacer une partie n'en fasse perdre aucun.
 */
export function herosOuvert(
  heros: Heros,
  parties: readonly (PartieMetal | null)[],
  gagnes: readonly string[] = [],
): boolean {
  const niveau = HEROS_A_GAGNER[heros];
  if (!niveau || gagnes.includes(heros)) return true;
  return parties.some((p) => p !== null && (p.heros === heros || niveau in p.niveaux));
}

export function scoreTotal(partie: PartieMetal): number {
  const finis = Object.values(partie.niveaux).reduce((s, n) => s + n.score, 0);
  return Math.max(finis, partie.enCours?.score ?? 0);
}

/** L'arme grandit d'un cran par boss battu, et le garde partout, même dans les anciens niveaux. */
export const forceArme = (partie: PartieMetal): number =>
  ORDRE.filter((n) => bossBattu(partie, n)).length;

/** La difficulté choisie ; une partie d'avant ce choix se joue en moyen, comme toujours. */
export const difficulteDe = (partie: {
  difficulte?: DifficulteMetal | undefined;
}): DifficulteMetal => partie.difficulte ?? 'moyen';
const plusDure = (a?: DifficulteMetal, b?: DifficulteMetal): DifficulteMetal =>
  DIFFICULTES_METAL.findLast((d) => d === (a ?? 'moyen') || d === (b ?? 'moyen'))!;

/** Le niveau commencé là, si c'est bien dans la difficulté choisie : sinon on repart du début. */
export function commence(partie: PartieMetal, niveau: NiveauMetal): PartieMetal['enCours'] {
  const c = [partie.enCours, partie.enPause].find((x) => x?.niveau === niveau);
  return c && difficulteDe(c) === difficulteDe(partie) ? c : null;
}

/** Ce niveau n'est plus commencé ; celui qui attendait de côté reprend sa place. */
export function oublier(partie: PartieMetal, niveau: NiveauMetal): PartieMetal {
  const { enPause, ...reste } = partie;
  const cote = enPause?.niveau === niveau ? undefined : enPause;
  if (partie.enCours?.niveau === niveau) return { ...reste, enCours: cote ?? null };
  return { ...reste, ...(cote && { enPause: cote }) };
}

/** De la plus petite à la plus grande : une, deux, trois citrouilles, puis trois et en difficile. */
export const NOTES = ['C', 'B', 'A', 'S'] as const;
export type Note = (typeof NOTES)[number];

const rang = (medailles: readonly MedailleMetal[], difficulte?: DifficulteMetal): number =>
  medailles.length === MEDAILLES_METAL.length && difficulte === 'difficile'
    ? 3
    : Math.max(1, medailles.length) - 1;
function rangNote(partie: PartieMetal, niveau: NiveauMetal): number {
  const fini = partie.niveaux[niveau];
  return fini ? rang(fini.medailles, fini.difficulte) : -1;
}
/** La note de la partie qui vient de finir : la carte, elle, garde le meilleur de toutes. */
export const noteGagnee = (m: Monde): Note => NOTES[rang(medaillesGagnees(m), m.difficulte)]!;
/** La note d'un niveau ; null tant qu'il n'est pas fini. */
export const noteNiveau = (partie: PartieMetal, niveau: NiveauMetal): Note | null =>
  NOTES[rangNote(partie, niveau)] ?? null;

/** Où en est un monde ; sa note, la moyenne de ses niveaux, arrive quand tous sont finis. */
export function bilanMonde(
  partie: PartieMetal,
  monde: number,
): { finis: number; total: number; note: Note | null } {
  const rangs = MONDES[monde]!.map((n) => rangNote(partie, n));
  const total = rangs.length;
  const finis = rangs.filter((r) => r >= 0).length;
  const moyenne = Math.floor(rangs.reduce((s, r) => s + r, 0) / total);
  return { finis, total, note: finis === total ? NOTES[moyenne]! : null };
}

export function medaillesGagnees(m: Monde): MedailleMetal[] {
  const gagne: Record<MedailleMetal, boolean> = {
    fini: m.phase === 'gagne',
    sansChute: m.chutes === 0,
    legumes: m.legumes >= m.niveau.medaille,
  };
  return MEDAILLES_METAL.filter((x) => gagne.fini && gagne[x]);
}

/**
 * Point de passage : ce qu'il faut pour reprendre ici plus tard. Rejouer un ancien niveau ne touche
 * pas au niveau commencé ailleurs ; aller y battre un nouveau boss le met de côté.
 */
export function noter(partie: PartieMetal, niveau: NiveauMetal, m: Monde): PartieMetal {
  const utile = (n: NiveauMetal): boolean => !bossBattu(partie, n);
  const { enPause, ...reste } = partie;
  // Une seule place de côté : pour le niveau le plus loin, celui qu'on a mis le plus de temps à ouvrir.
  const ailleurs = [partie.enCours, enPause]
    .filter((c) => c != null)
    .filter((c) => c.niveau !== niveau && utile(c.niveau))
    .sort((a, b) => ORDRE.indexOf(b.niveau) - ORDRE.indexOf(a.niveau))[0];
  if (!utile(niveau) && ailleurs) return partie;
  const { reprise, score, legumes, chutes, t, difficulte } = m;
  return {
    ...reste,
    enCours: { niveau, reprise, score, legumes, chutes, t, difficulte },
    ...(ailleurs && { enPause: ailleurs }),
  };
}

/** Niveau fini : on garde le meilleur score et toutes les citrouilles déjà gagnées. */
export function finir(partie: PartieMetal, niveau: NiveauMetal, m: Monde): PartieMetal {
  const avant = partie.niveaux[niveau];
  const gagnees = medaillesGagnees(m);
  const medailles = MEDAILLES_METAL.filter(
    (x) => gagnees.includes(x) || avant?.medailles.includes(x),
  );
  const score = Math.max(m.score, avant?.score ?? 0);
  const difficulte = avant ? plusDure(avant.difficulte, m.difficulte) : m.difficulte;
  return {
    ...oublier(partie, niveau),
    niveaux: {
      ...partie.niveaux,
      [niveau]: {
        medailles,
        score,
        difficulte,
        ...(BOSS_ARRIVES_APRES.includes(niveau) && { boss: true }),
      },
    },
  };
}

/**
 * Le monde d'une partie : au dernier point de passage du niveau commencé, sinon au début. L'arme de
 * la prochaine caisse est en main (l'appelant retire la caisse, voir `prendreCaisse`).
 */
export function ouvrir(partie: PartieMetal, niveau: NiveauMetal, graine: number): Monde {
  const terrain = NIVEAUX[niveau] ?? JARDIN;
  const c = commence(partie, niveau);
  const m = creerMonde(partie.heros, {
    niveau: terrain,
    difficulte: difficulteDe(partie),
    graine,
    arme: forceArme(partie),
    cadeau: prochaineArme(partie),
    reprise: Math.min(c?.reprise ?? 0, terrain.reprises.length - 1),
  });
  if (c) {
    m.t = c.t;
    m.score = c.score;
    m.legumes = c.legumes;
    m.chutes = c.chutes;
  }
  return m;
}

/** Un appareil pas encore à jour ne connaît pas les nouveaux boss : ceux battus ici le restent. */
export function garderBoss(recue: PartieMetal, ici: PartieMetal): PartieMetal {
  const perdus = ORDRE.filter((n) => bossNouveau(recue, n) && bossBattu(ici, n));
  if (recue.id !== ici.id || perdus.length === 0) return recue;
  const niveaux = { ...recue.niveaux };
  for (const n of perdus) niveaux[n] = { ...niveaux[n]!, boss: true };
  return { ...recue, niveaux };
}

/**
 * La même partie jouée sur deux appareils : rien de gagné ne se perd. `a` est la plus récente :
 * son héros et son niveau commencé restent.
 */
export function fusionner(a: PartieMetal, b: PartieMetal): PartieMetal {
  const niveaux = { ...a.niveaux };
  for (const n of ORDRE) {
    const [x, y] = [a.niveaux[n], b.niveaux[n]];
    if (!y) continue;
    niveaux[n] = {
      medailles: MEDAILLES_METAL.filter((m) => x?.medailles.includes(m) || y.medailles.includes(m)),
      score: Math.max(x?.score ?? 0, y.score),
      difficulte: x ? plusDure(x.difficulte, y.difficulte) : difficulteDe(y),
      ...((x?.boss || y.boss) && { boss: true }),
    };
  }
  const jour = fusionnerJour(a.jour, b.jour);
  return { ...a, niveaux, joue: Math.max(a.joue, b.joue), ...(jour && { jour }) };
}
