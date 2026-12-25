import {
  MEDAILLES_METAL,
  NIVEAUX_METAL,
  type MedailleMetal,
  type NiveauMetal,
  type PartieMetal,
} from '@foliii/protocol';
import { ENNEMIS, type Heros } from './reglages';
import type { Niveau } from './niveau';
import { JARDIN } from './niveau';
import { SURGELES } from './frigo';
import { GROTTE } from './grotte';
import { SERRE } from './serre';
import { CIEL } from './ciel';
import { ESPACE } from './espace';
import * as mer from './mer';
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
};
/** Les niveaux de chaque monde, une page de la carte par monde. */
export const MONDES: readonly (readonly NiveauMetal[])[] = [
  NIVEAUX_METAL.slice(0, 5),
  NIVEAUX_METAL.slice(5, 11),
  NIVEAUX_METAL.slice(11),
];
export const mondeDe = (niveau: NiveauMetal): number => MONDES.findIndex((m) => m.includes(niveau));

export const nouvellePartie = (id: string, heros: Heros): PartieMetal => ({
  id,
  heros,
  joue: 0,
  niveaux: {},
  enCours: null,
});

/**
 * Un niveau s'ouvre quand il existe et que le précédent est fini, ou un plus loin : un niveau
 * ajouté au milieu d'un vieux monde ne ferme rien à ceux qui l'avaient déjà passé.
 */
export function estOuvert(partie: PartieMetal, niveau: NiveauMetal): boolean {
  const i = NIVEAUX_METAL.indexOf(niveau);
  return (
    niveau in NIVEAUX && (i === 0 || NIVEAUX_METAL.slice(i - 1).some((n) => n in partie.niveaux))
  );
}

/** Ce niveau finit-il par un boss ? Sinon, par une cage à ouvrir. */
export const aUnBoss = (niveau: NiveauMetal): boolean =>
  NIVEAUX[niveau]?.arenes
    .at(-1)
    ?.vagues.flat()
    .some((r) => ENNEMIS[r.type].boss) ?? false;

/** Où en est la partie : le niveau commencé, sinon le premier pas fini, sinon le dernier ouvert. */
export function niveauActuel(partie: PartieMetal): NiveauMetal {
  if (partie.enCours && partie.enCours.niveau in NIVEAUX) return partie.enCours.niveau;
  const ouverts = NIVEAUX_METAL.filter((n) => estOuvert(partie, n));
  return ouverts.find((n) => !(n in partie.niveaux)) ?? ouverts.at(-1) ?? NIVEAUX_METAL[0];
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
  NIVEAUX_METAL.filter((n) => n in partie.niveaux && aUnBoss(n)).length;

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
 * pas au niveau commencé ailleurs.
 */
export function noter(partie: PartieMetal, niveau: NiveauMetal, m: Monde): PartieMetal {
  const ailleurs = partie.enCours?.niveau === niveau ? null : partie.enCours;
  if (niveau in partie.niveaux && ailleurs && !(ailleurs.niveau in partie.niveaux)) return partie;
  const { reprise, score, legumes, chutes, t } = m;
  return { ...partie, enCours: { niveau, reprise, score, legumes, chutes, t } };
}

/** Niveau fini : on garde le meilleur score et toutes les citrouilles déjà gagnées. */
export function finir(partie: PartieMetal, niveau: NiveauMetal, m: Monde): PartieMetal {
  const avant = partie.niveaux[niveau];
  const gagnees = medaillesGagnees(m);
  const medailles = MEDAILLES_METAL.filter(
    (x) => gagnees.includes(x) || avant?.medailles.includes(x),
  );
  const score = Math.max(m.score, avant?.score ?? 0);
  return {
    ...partie,
    enCours: partie.enCours?.niveau === niveau ? null : partie.enCours,
    niveaux: { ...partie.niveaux, [niveau]: { medailles, score } },
  };
}

/**
 * Le monde d'une partie : au dernier point de passage du niveau commencé, sinon au début. L'arme de
 * la prochaine caisse est en main (l'appelant retire la caisse, voir `prendreCaisse`).
 */
export function ouvrir(partie: PartieMetal, niveau: NiveauMetal, graine: number): Monde {
  const terrain = NIVEAUX[niveau] ?? JARDIN;
  const c = partie.enCours?.niveau === niveau ? partie.enCours : null;
  const m = creerMonde(partie.heros, {
    niveau: terrain,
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

/**
 * La même partie jouée sur deux appareils : rien de gagné ne se perd. `a` est la plus récente :
 * son héros et son niveau commencé restent.
 */
export function fusionner(a: PartieMetal, b: PartieMetal): PartieMetal {
  const niveaux = { ...a.niveaux };
  for (const n of NIVEAUX_METAL) {
    const [x, y] = [a.niveaux[n], b.niveaux[n]];
    if (!y) continue;
    niveaux[n] = {
      medailles: MEDAILLES_METAL.filter((m) => x?.medailles.includes(m) || y.medailles.includes(m)),
      score: Math.max(x?.score ?? 0, y.score),
    };
  }
  const jour = fusionnerJour(a.jour, b.jour);
  return { ...a, niveaux, joue: Math.max(a.joue, b.joue), ...(jour && { jour }) };
}
