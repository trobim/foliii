import {
  NIVEAUX_METAL,
  PASSAGE_METAL_MAX,
  type NiveauMetal,
  type PassageMetal,
} from '@foliii/protocol';
import { borner, creerMonde } from './monde';
import { NIVEAUX, ORDRE } from './progression';
import { DEFI_AMI, ENNEMIS, HEROS, type Heros } from './reglages';
import type { Joueur, Monde } from './types';

/**
 * Le défi entre amis : le même niveau, la même chance et la même arme de départ pour les deux, en
 * moyen, avec une seule vie. L'ami est revu tel qu'il a joué, d'après un relevé tous les `TOUS_LES`
 * pas. Voir docs/decisions/0020-defis-entre-amis.md.
 */
export const TOUS_LES = 10;
/** Les angles de l'arme qu'on retient, de tout en haut à tout en bas. */
const CRANS = 32;

/**
 * Les niveaux des défis, dans leur ordre d'arrivée : un nouveau niveau s'ajoute à la fin de
 * la liste, pour que ce numéro ne change pas. Après le dernier, on recommence.
 */
export function niveauDefi(numero: number): NiveauMetal {
  return NIVEAUX_METAL[(numero - 1) % NIVEAUX_METAL.length]!;
}

export function creerDefi(heros: Heros, numero: number): Monde {
  const rang = (numero - 1) % NIVEAUX_METAL.length;
  return creerMonde(heros, {
    niveau: NIVEAUX[niveauDefi(numero)]!,
    graine: numero * 7919,
    difficulte: 'moyen',
    // Comme si tous les niveaux d'avant étaient finis.
    arme: Math.min(rang, ORDRE.indexOf(niveauDefi(numero))),
  });
}

/** Ce que rapporte la fin du niveau : la vie qui reste, et la vitesse. */
export function bonusDefi(heros: Heros, vie: number, t: number): { vie: number; vitesse: number } {
  return {
    vie: Math.round((DEFI_AMI.vie * vie) / HEROS[heros].vie),
    vitesse: Math.max(0, DEFI_AMI.temps - Math.floor(t / 60)) * DEFI_AMI.seconde,
  };
}

// --- Le relevé ------------------------------------------------------------------------------------

type Releve = PassageMetal['releve'];
export interface PoseAmi {
  dir: 1 | -1;
  auSol: boolean;
  elan: boolean;
  avion: boolean;
  selle: boolean;
  visee: number;
}

const coderPose = (j: Joueur): number =>
  Number(j.dir < 0) +
  2 * Number(j.auSol) +
  4 * Number(j.elan > 0) +
  8 * Number(j.avion === 1) +
  16 * Number(j.selle) +
  32 * borner(Math.round((j.visee / Math.PI + 0.5) * (CRANS - 1)), 0, CRANS - 1);
const lirePose = (n: number): PoseAmi => ({
  dir: n & 1 ? -1 : 1,
  auSol: (n & 2) > 0,
  elan: (n & 4) > 0,
  avion: (n & 8) > 0,
  selle: (n & 16) > 0,
  visee: ((n >> 5) / (CRANS - 1) - 0.5) * Math.PI,
});

/** Retient une partie pendant qu'on la joue. */
export class Enregistreur {
  private readonly releve: Releve = [];
  private x = 0;
  private y = 0;
  private score = 0;

  /** Après chaque pas du monde. */
  noter(m: Monde): void {
    if (m.fin === 0 && m.t % TOUS_LES === 0 && this.releve.length < PASSAGE_METAL_MAX - 1)
      this.ajouter(m);
  }
  private ajouter(m: Monde): void {
    const { joueur: j } = m;
    const [x, y] = [Math.round(j.x), Math.round(j.y)];
    this.releve.push([x - this.x, y - this.y, coderPose(j), m.score - this.score]);
    [this.x, this.y, this.score] = [x, y, m.score];
  }
  /** La partie est finie : le dernier relevé a les derniers points. */
  conclure(m: Monde): PassageMetal {
    this.ajouter(m);
    const { heros, vie, ko } = m.joueur;
    return { heros, gagne: !ko, vie: Math.max(0, Math.ceil(vie)), t: m.t, releve: this.releve };
  }
}

/** Sans les bonus de la fin. */
const pointsDe = (releve: Releve): number => releve.reduce((s, [, , , points]) => s + points, 0);
export function scoreDefi(p: PassageMetal): number {
  const bonus = p.gagne ? bonusDefi(p.heros, p.vie, p.t) : { vie: 0, vitesse: 0 };
  return pointsDe(p.releve) + bonus.vie + bonus.vitesse;
}

export interface VueAmi extends PoseAmi {
  x: number;
  y: number;
  /** Il bouge au sol. */
  court: boolean;
  score: number;
  /** Sa partie est finie : tombé (son arme reste là), ou arrivé au bout. */
  fini: false | 'tombe' | 'arrive';
}
/** L'ami, au pas `t` : entre deux relevés, il glisse de l'un à l'autre. */
export class Rediffusion {
  private readonly points: { x: number; y: number; pose: number; score: number }[] = [];

  constructor(readonly passage: PassageMetal) {
    let [x, y, score] = [0, 0, 0];
    for (const [dx, dy, pose, points] of passage.releve) {
      [x, y, score] = [x + dx, y + dy, score + points];
      this.points.push({ x, y, pose, score });
    }
  }

  voir(t: number): VueAmi {
    const { points, passage } = this;
    const dernier = points.length - 1;
    const u = borner(t / TOUS_LES - 1, 0, dernier);
    const i = Math.floor(u);
    const a = points[i]!;
    const b = points[Math.min(i + 1, dernier)]!;
    const part = u - i;
    const fini = u >= dernier && (passage.gagne ? 'arrive' : 'tombe');
    return {
      ...lirePose(a.pose),
      x: a.x + (b.x - a.x) * part,
      y: a.y + (b.y - a.y) * part,
      court: Math.abs(b.x - a.x) > 4,
      score: fini ? scoreDefi(passage) : a.score,
      fini,
    };
  }
}

// --- Relire (côté serveur) ------------------------------------------------------------------------

/** Personne ne va plus vite, même poussé ou porté : pixels en un relevé. */
const VITE = 150;

/**
 * Le score d'un passage, ou null s'il n'est pas possible. La partie n'est pas rejouée : les calculs
 * d'angles diffèrent un peu d'un navigateur à l'autre, et tout change ensuite.
 */
export function lirePassage(numero: number, p: PassageMetal): number | null {
  const niveau = NIVEAUX[niveauDefi(numero)];
  if (!niveau) return null;
  const { releve, t } = p;
  if (p.vie > HEROS[p.heros].vie || p.gagne !== p.vie > 0) return null;
  // Un relevé tous les dix pas, puis celui de la fin ; la chute et la fête durent quelques secondes.
  const dure = releve.length * TOUS_LES;
  const plein = releve.length === PASSAGE_METAL_MAX;
  if (t < dure - TOUS_LES || (!plein && t > dure + 600)) return null;
  let x = 0;
  for (const [i, [dx]] of releve.entries()) {
    x += dx;
    // Le relevé est plein : le dernier déplacement porte tout le reste du chemin.
    const reste = plein && i === releve.length - 1;
    if (!reste && Math.abs(dx) > VITE) return null;
    if (x < -200 || x > niveau.longueur + 200) return null;
  }
  // On ne gagne qu'au bout, dans la dernière arène.
  if (p.gagne && x < niveau.arenes.at(-1)!.x - 400) return null;
  const compte = Math.min(t, PASSAGE_METAL_MAX * TOUS_LES);
  return pointsDe(releve) > plafond(numero, compte) ? null : scoreDefi(p);
}

/** Bien plus que tout ce qu'un niveau contient, renforts et écrous compris. */
export function plafond(numero: number, t: number): number {
  const niveau = NIVEAUX[niveauDefi(numero)]!;
  const legumes = [...niveau.apparitions, ...niveau.arenes.flatMap((a) => a.vagues.flat())];
  const points = legumes.reduce((s, { type }) => s + ENNEMIS[type].points, 0);
  return points * 1.5 + 5000 + (t / 60) * 100;
}
