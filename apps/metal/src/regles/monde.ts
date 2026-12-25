import type { DifficulteMetal } from '@foliii/protocol';
import type { Niveau } from './niveau';
import { JARDIN } from './niveau';
import type { Fusil, Heros } from './reglages';
import {
  MONTURE,
  ARME,
  ARME_TENUE,
  DUREE_FUSIL,
  FUSIL_TOUS_LES,
  GLISSE,
  HEROS,
  LARGEUR_VUE,
  OBSTACLES,
  SOL,
  WAGON,
} from './reglages';
import type { Joueur, Monde } from './types';
import { RIEN } from './types';

function creerJoueur(heros: Heros, x: number, arme: number): Joueur {
  return {
    heros,
    x,
    y: SOL,
    vx: 0,
    vy: 0,
    dir: 1,
    visee: 0,
    auSol: true,
    enLair: 0,
    sautsFaits: 0,
    memoireSaut: 0,
    descend: 0,
    vie: HEROS[heros].vie,
    invincible: 60,
    rage: 0,
    arme,
    fusil: null,
    resteFusil: 0,
    dureeFusil: DUREE_FUSIL,
    fusilCadeau: null,
    ecrous: 0,
    palier: 0,
    tirsFaits: 0,
    attenteTir: 0,
    depuisTir: 999,
    bonus: 0,
    boue: 0,
    elan: 0,
    sensElan: 1,
    elanFait: false,
    attenteElan: 0,
    touchesElan: [],
    ko: false,
    avion: 0,
    selle: false,
    descendu: false,
  };
}

export interface OptionsMonde {
  largeurVue?: number;
  graine?: number;
  reprise?: number;
  niveau?: Niveau;
  difficulte?: DifficulteMetal;
  arme?: number;
  /** L'arme d'une caisse, en main dès le départ. */
  cadeau?: { fusil: Fusil; secondes: number } | null;
}

/** Une partie neuve, ou qui repart d'un point de reprise du niveau. */
export function creerMonde(heros: Heros, options: OptionsMonde = {}): Monde {
  const niveau = options.niveau ?? JARDIN;
  const reprise = options.reprise ?? 0;
  const depart = niveau.reprises[reprise] ?? 60;
  // Rien de ce qui se trouve avant le point de reprise ne revient.
  const passe = reprise === 0 ? 0 : depart;
  const joueur = creerJoueur(heros, depart, options.arme ?? 0);
  if (options.cadeau) {
    joueur.fusil = options.cadeau.fusil;
    joueur.resteFusil = joueur.dureeFusil = options.cadeau.secondes * 60;
  }
  return {
    niveau,
    difficulte: options.difficulte ?? 'moyen',
    phase: 'jeu',
    t: 0,
    fin: 0,
    alea: (options.graine ?? 1) >>> 0,
    prochainId: 1,
    vent: 0,
    coulee: null,
    camera: Math.max(0, depart - 60),
    largeurVue: borner(options.largeurVue ?? 640, LARGEUR_VUE.min, LARGEUR_VUE.max),
    joueur,
    ennemis: [],
    tirs: [],
    obstacles: niveau.obstacles
      .filter((o) => o.x >= passe)
      .map((o) => ({
        type: o.type,
        x: o.x,
        l: OBSTACLES[o.type].l,
        h: OBSTACLES[o.type].h,
        vie: OBSTACLES[o.type].vie,
        contenu: o.contenu,
        touche: 0,
      })),
    plateformes: [
      ...niveau.plateformes.map((p) => ({ verre: false, ...p, casse: 0 })),
      ...(niveau.wagons ?? []).map((wagon) => ({
        x: wagon.de,
        y: SOL - (wagon.h ?? WAGON.h),
        l: wagon.l ?? WAGON.l,
        verre: false,
        casse: 0,
        wagon,
      })),
    ],
    stalactites: (niveau.stalactites ?? []).map((x) => ({ x, t: 0 })),
    ressorts: (niveau.ressorts ?? []).map((x) => ({ x, t: 99 })),
    bonus: [],
    apparitionsFaites: niveau.apparitions.filter((a) => a.x < passe).length,
    arenesFaites: niveau.arenes.filter((a) => a.x < passe).length,
    arene: null,
    reprise,
    score: 0,
    legumes: 0,
    sansCarotte: 0,
    // La première arme arrive vite.
    sansFusil: FUSIL_TOUS_LES,
    chutes: 0,
    avant: RIEN,
    evenements: [],
  };
}

/** Après une chute : on repart du dernier point de reprise, sans rien perdre de son score. */
export function reprendre(m: Monde): Monde {
  const neuf = creerMonde(m.joueur.heros, {
    niveau: m.niveau,
    difficulte: m.difficulte,
    largeurVue: m.largeurVue,
    graine: m.alea,
    reprise: m.reprise,
    arme: m.joueur.arme,
  });
  neuf.t = m.t;
  neuf.score = m.score;
  neuf.legumes = m.legumes;
  neuf.chutes = m.chutes;
  // Une arme ramassée est perdue, celle d'une caisse revient avec le temps qu'il lui restait.
  mettreFusilDeCote(m.joueur);
  neuf.joueur.fusilCadeau = m.joueur.fusilCadeau;
  sortirFusilCadeau(neuf.joueur);
  return neuf;
}

/** Avant de prendre une arme par terre : celle d'une caisse, qui dure plus longtemps, attend. */
export function mettreFusilDeCote(j: Joueur): void {
  if (j.fusil && j.dureeFusil !== DUREE_FUSIL)
    j.fusilCadeau = { fusil: j.fusil, reste: j.resteFusil, duree: j.dureeFusil };
}
/** L'arme en main est finie : celle de la caisse revient, sinon l'arme du héros. */
export function sortirFusilCadeau(j: Joueur): void {
  const c = j.fusilCadeau;
  j.fusil = c?.fusil ?? null;
  j.resteFusil = c?.reste ?? 0;
  j.dureeFusil = c?.duree ?? DUREE_FUSIL;
  j.fusilCadeau = null;
}

/** Mimou qui fonce : rien ne la touche. */
export const fonce = (j: Joueur): boolean => j.heros === 'mimou' && j.elan > 0;
/** Poupi à plat ventre sur la glace. */
export const glisse = (j: Joueur): boolean => j.heros === 'poupi' && j.elan > 0;

/** L'épaule et la longueur de l'arme : à plat ventre, elle est plus basse. */
export function tenue(j: Joueur): { x: number; y: number; l: number } {
  const pied = ARME_TENUE[j.heros];
  const t = j.selle ? { ...pied, y: pied.y - MONTURE.selle } : pied;
  return glisse(j) && j.auSol ? { ...t, y: GLISSE.epaule } : t;
}

/** Le bout du canon, héros et arme tournés comme ils le sont. */
export function bouche(j: Joueur): { x: number; y: number } {
  const { x, y, l } = tenue(j);
  return { x: j.x + (x + Math.cos(j.visee) * l) * j.dir, y: j.y + y + Math.sin(j.visee) * l };
}

/** La force de l'arme : les boss battus, plus la jauge du moment. */
export function cranArme(j: Joueur): number {
  return Math.min(ARME.max, j.arme + j.palier);
}

export function borner(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Hasard à graine (mulberry32) : la même partie rejouée donne exactement le même résultat. */
export function hasard(m: Monde): number {
  m.alea = (m.alea + 0x6d2b79f5) >>> 0;
  let t = m.alea;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
