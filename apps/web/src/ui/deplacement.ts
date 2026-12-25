/**
 * Déplacer les objets de la ferme au doigt (J3, décision de Fabio du 12 décembre 2026) : la
 * logique du geste et du choix des cases, sans écran ni Three.js (testée seule). Le composant
 * GestePlacement (dans le Canvas) branche ces fonctions sur les vrais appuis, et Ecran garde
 * l'état du déplacement. Les règles (case libre, accès des cochons) restent dans game-core.
 *
 * Le geste, pour un enfant : « Appuie longtemps sur un objet, glisse-le, lâche. »
 * - doigt posé sur un objet : on attend PLACEMENT.appuiLongMs, doigt quasi immobile
 *   (TOLERANCE_PX) ; s'il bouge avant, c'est la caméra qui tourne, rien d'autre ;
 * - appui long : l'objet se soulève et suit le doigt ; au lâcher, le toucher court qui suit
 *   (le « click » du navigateur) est avalé : il n'ouvre ni carte d'achat ni fiche ;
 * - objet déjà choisi (mode « posé, ajustable ») : le doigt posé dessus le reprend tout de suite.
 */
import { deuxPoints } from '@foliii/langues';
import {
  ACHATS,
  bornesGrille,
  GRILLE,
  NOURRITURES,
  OBJETS_DEPLACABLES,
  TEXTES,
  TEXTES_MAISON,
  TEXTES_PLACEMENT,
  type ObjetId,
  type Rotation,
} from '@foliii/content';
import {
  casesDe,
  modulesMaison,
  verifierPose,
  type CaseFerme,
  type Ferme,
  type Pose,
  type RectangleCases,
} from '@foliii/game-core';

/** Le doigt peut trembler de tant de px pendant l'appui long sans l'annuler. */
export const TOLERANCE_PX = 10;

/** Clé (appareil) : l'astuce « Appui long pour déplacer. » a déjà été dite. */
export const CLE_ASTUCE_PLACEMENT = 'foliii.astuce-placement.v1';

/** Durée de la petite vibration quand l'objet se soulève (ms). */
export const VIBRATION_MS = 15;

/*
 * Textes du déplacement : tous dans @foliii/content. `ok`, `deplacer` et `objets` ne sont pas
 * encore dans TEXTES_PLACEMENT (demandés à game-designer) : on les y lit dès qu'ils existent, et
 * en attendant on reprend des textes déjà dans le contenu (« OK » de la carte d'absence, noms de
 * la nourriture et des achats).
 */
type TextesEnPlus = Partial<{
  ok: string;
  deplacer: string;
  annuler: string;
  objets: Partial<Record<ObjetId, string>>;
}>;
const EN_PLUS = TEXTES_PLACEMENT as typeof TEXTES_PLACEMENT & TextesEnPlus;

/** Nom d'un objet déplaçable, pris dans le contenu. */
export function nomObjet(objet: ObjetId): string {
  const nom =
    EN_PLUS.objets?.[objet] ??
    ACHATS.find((a) => a.id === objet)?.nom ??
    NOURRITURES.find((n) => n.id === objet)?.nom ??
    (objet === 'biberon' ? TEXTES.miniDefis.biberon.titre : undefined);
  // La gamelle n'a pas encore de nom dans le contenu : premier mot de sa consigne visuelle.
  return nom ?? OBJETS_DEPLACABLES.find((o) => o.id === objet)?.visuel.split(' ')[0] ?? objet;
}

export const TP = {
  ...TEXTES_PLACEMENT,
  ok: EN_PLUS.ok ?? TEXTES.absence.toucher,
  annuler: EN_PLUS.annuler ?? TEXTES.interface.annuler,
  /**
   * Jeton clavier d'un objet : « Déplacer {nom} » quand le contenu l'aura ; en attendant, le nom
   * suivi de l'astuce (« Foin : Appui long pour déplacer. »), jamais le nom seul (le bouton
   * « Foin » du menu d'un cochon d'Inde porte déjà ce nom).
   */
  deplacer: (objet: ObjetId) =>
    EN_PLUS.deplacer
      ? EN_PLUS.deplacer.replaceAll('{nom}', nomObjet(objet))
      : deuxPoints(nomObjet(objet), TEXTES_PLACEMENT.astuce),
} as const;

/* ------------------------------------------------------------------ cases et objets */

/**
 * Taille d'un objet tourné (largeur selon i, profondeur selon j), dans une ferme de côté `taille`
 * (`tailleGrille(ferme)`) : l'emprise de la cabane suit son niveau. Lue dans game-core (`casesDe`).
 */
export function tailleTournee(
  objet: ObjetId,
  rotation: Rotation,
  taille: number = GRILLE.colonnes,
): { largeur: number; profondeur: number } {
  const cases = casesDe(objet, { i: 0, j: 0 }, rotation, taille);
  if (cases.length === 0) return { largeur: 1, profondeur: 1 };
  return {
    largeur: Math.max(...cases.map((c) => c.i)) + 1,
    profondeur: Math.max(...cases.map((c) => c.j)) + 1,
  };
}

/** Centre (x, z) de l'emprise d'un objet ainsi posé (ferme de côté `taille`). */
export function centreEmprise(
  objet: ObjetId,
  pose: Pose,
  taille: number = GRILLE.colonnes,
): { x: number; z: number } {
  const { largeur, profondeur } = tailleTournee(objet, pose.rotation, taille);
  return {
    x: pose.i + largeur / 2 - GRILLE.colonnes / 2,
    z: pose.j + profondeur / 2 - GRILLE.rangees / 2,
  };
}

/**
 * La case de coin d'un objet tourné de `rotation` dont le centre de l'emprise est au plus près
 * de (x, z), ou `null` si ce centre tombe hors de la ferme de côté `taille` (8, 10, 12, 14 :
 * `tailleGrille(ferme)`, x et z de −taille/2 à taille/2). Pour un objet d'une case, c'est la case
 * sous le point ; pour la mangeoire (2 × 1), le coin qui met son milieu au plus près. Les indices
 * suivent le repère des poses (`bornesGrille`) : négatifs permis dans une ferme agrandie.
 */
export function coinDepuisCentre(
  objet: ObjetId,
  rotation: Rotation,
  x: number,
  z: number,
  taille: number = GRILLE.colonnes,
  cases?: RectangleCases,
): CaseFerme | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const r = cases ?? rectangleDeTaille(taille);
  // Bords du rectangle au sol : la case i va de x = i − 4 à i − 3.
  const x0 = r.iMin - GRILLE.colonnes / 2;
  const x1 = r.iMax + 1 - GRILLE.colonnes / 2;
  const z0 = r.jMin - GRILLE.rangees / 2;
  const z1 = r.jMax + 1 - GRILLE.rangees / 2;
  if (x < x0 || x >= x1 || z < z0 || z >= z1) return null;
  const { largeur, profondeur } = tailleTournee(objet, rotation, taille);
  // Collé au bord : une mangeoire tenue par son milieu se pose quand même contre la clôture.
  const borne = (v: number, bas: number, haut: number) => Math.min(Math.max(v, bas), haut);
  return {
    i: borne(Math.floor(x + GRILLE.colonnes / 2 - largeur / 2 + 0.5), r.iMin, r.iMax - largeur + 1),
    j: borne(
      Math.floor(z + GRILLE.rangees / 2 - profondeur / 2 + 0.5),
      r.jMin,
      r.jMax - profondeur + 1,
    ),
  };
}

/** Le rectangle des cases d'une ferme de côté `taille` sans extension (`bornesGrille`). */
function rectangleDeTaille(taille: number): RectangleCases {
  const { min, max } = bornesGrille(taille);
  return { iMin: min, iMax: max, jMin: min, jMax: max };
}

/** Écart (x, z) entre le point du sol sous le doigt et le centre de l'objet au moment de le prendre. */
export interface Ancrage {
  dx: number;
  dz: number;
}

/**
 * L'ancrage du doigt sur l'objet, au moment de l'appui long : l'objet garde cet écart avec le
 * doigt pendant tout le glissé (il ne saute pas sous le doigt, même la mangeoire de deux cases,
 * même touchée par le haut). Écart borné à deux cases (un doigt posé loin de l'objet).
 */
export function ancrage(
  objet: ObjetId,
  pose: Pose,
  sol: { x: number; z: number },
  taille: number = GRILLE.colonnes,
): Ancrage {
  const c = centreEmprise(objet, pose, taille);
  // Borné à deux cases, ou à la demi-emprise pour un grand objet (la cabane touchée par un coin).
  const { largeur, profondeur } = tailleTournee(objet, pose.rotation, taille);
  const limite = Math.max(2, largeur / 2, profondeur / 2);
  const borne = (v: number) => Math.max(-limite, Math.min(limite, v));
  return { dx: borne(sol.x - c.x), dz: borne(sol.z - c.z) };
}

/** La case de coin visée quand le doigt est au-dessus du point du sol (x, z), ferme de côté `taille`. */
export function coinVise(
  objet: ObjetId,
  rotation: Rotation,
  ancre: Ancrage,
  sol: { x: number; z: number } | null,
  taille: number = GRILLE.colonnes,
  cases?: RectangleCases,
): CaseFerme | null {
  if (!sol) return null;
  return coinDepuisCentre(objet, rotation, sol.x - ancre.dx, sol.z - ancre.dz, taille, cases);
}

/** L'objet présent qui occupe cette case (`casesDe` de game-core, ferme de côté `taille`), ou `null`. */
export function objetSurCase(
  c: CaseFerme | null,
  presents: readonly ObjetId[],
  disposition: Readonly<Partial<Record<ObjetId, Pose>>>,
  taille: number = GRILLE.colonnes,
): ObjetId | null {
  if (!c) return null;
  for (const id of presents) {
    const pose = disposition[id];
    if (!pose) continue;
    if (casesDe(id, pose, pose.rotation, taille).some((k) => k.i === c.i && k.j === c.j)) return id;
  }
  return null;
}

/** Même case de coin (ou toutes deux absentes). */
export const memeCase = (a: CaseFerme | null, b: CaseFerme | null): boolean =>
  a === b || (a !== null && b !== null && a.i === b.i && a.j === b.j);

/**
 * La rotation suivante acceptée pour l'objet sur ce coin : un quart de tour, sinon deux, sinon
 * trois (`verifierPose` de game-core). `null` : aucune autre rotation ne va ici.
 */
export function rotationSuivante(
  ferme: Ferme,
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): Rotation | null {
  for (let pas = 1; pas <= 3; pas++) {
    const r = ((rotation + pas) % 4) as Rotation;
    if (verifierPose(ferme, objet, coin, r).ok) return r;
  }
  return null;
}

/**
 * L'objet ne peut pas quitter sa place en ce moment (le nid en pleine sieste, raison
 * 'nidOccupe' de game-core) : le message court à dire, sinon `null` (il peut se soulever).
 */
export function texteRetenu(ferme: Ferme, objet: ObjetId): string | null {
  const ici = ferme.disposition[objet];
  const v = verifierPose(ferme, objet, ici, ici.rotation);
  return !v.ok && v.raison === 'nidOccupe' ? TP.nidOccupe : null;
}

/** La cabane emporte des modules : elle ne bouge et ne tourne qu'avec toute sa maison. */
const cabaneAvecMaison = (ferme: Ferme, objet: ObjetId): boolean =>
  objet === 'cabane' && modulesMaison(ferme).length > 0;

/**
 * Le message d'un refus de pose : « nid occupé » pendant la sieste ; pour la cabane qui porte des
 * modules, TEXTES_MAISON.refus.deplacer (la maison, déplacée ou tournée, ne tient pas là) ; sinon
 * « bloque » si un accès serait coupé, sinon « refuse ».
 */
export function texteRefus(
  ferme: Ferme,
  objet: ObjetId,
  coin: CaseFerme | null,
  r: Rotation,
): string {
  const retenu = texteRetenu(ferme, objet);
  if (retenu) return retenu;
  const maison = cabaneAvecMaison(ferme, objet);
  if (!coin) return maison ? TEXTES_MAISON.refus.deplacer : TP.refuse;
  const v = verifierPose(ferme, objet, coin, r);
  if (!v.ok && v.raison === 'nidOccupe') return TP.nidOccupe;
  if (!v.ok && maison) return TEXTES_MAISON.refus.deplacer;
  return !v.ok && v.raison === 'bloque' ? TP.bloque : TP.refuse;
}

/** « Tourner » sans aucun quart de tour possible : pourquoi (la maison tournée, ou un accès coupé). */
export function texteSansRotation(ferme: Ferme, objet: ObjetId): string {
  return cabaneAvecMaison(ferme, objet) ? TEXTES_MAISON.refus.deplacer : TP.bloque;
}

/** Case voisine pour une flèche du clavier (i vers la droite, j vers la caméra). */
export function caseVoisine(c: CaseFerme, touche: string): CaseFerme | null {
  switch (touche) {
    case 'ArrowLeft':
      return { i: c.i - 1, j: c.j };
    case 'ArrowRight':
      return { i: c.i + 1, j: c.j };
    case 'ArrowUp':
      return { i: c.i, j: c.j - 1 };
    case 'ArrowDown':
      return { i: c.i, j: c.j + 1 };
    default:
      return null;
  }
}

/**
 * La case est-elle dans la ferme : dans le rectangle `cases` (extensions comprises,
 * `rectangleFerme`) s'il est donné, sinon dans la ferme de côté `taille` (`bornesGrille`) ?
 */
export function caseDansFerme(c: CaseFerme, taille: number, cases?: RectangleCases): boolean {
  const r = cases ?? rectangleDeTaille(taille);
  return c.i >= r.iMin && c.j >= r.jMin && c.i <= r.iMax && c.j <= r.jMax;
}

/* ------------------------------------------------------------------ le geste */

/**
 * `leve` : appui long sur un objet qui a des boutons (Bouger, Vendre, Ranger) : il est soulevé
 * sur place, l'anneau de boutons s'affiche ; si le doigt glisse sans se lever, on passe au glissé.
 */
export type PhaseGeste = 'repos' | 'attente' | 'leve' | 'glisse';

/**
 * Ce qu'un mouvement du doigt a changé. `decolle` : l'objet soulevé avec son anneau part avec le
 * doigt (geste rapide d'avant : appui long puis glisser), il suit désormais le doigt.
 */
export type SuiteMouvement = 'rien' | 'annule' | 'suit' | 'decolle';

/**
 * Le geste d'un doigt sur un objet, sans horloge ni DOM (le minuteur de l'appui long est dans le
 * composant, qui appelle `appuiLong()`). Un seul doigt à la fois : un second doigt annule l'attente
 * (pincement pour zoomer), et il est ignoré pendant un glissé.
 */
export class GesteDeplacement<T extends string = ObjetId> {
  phase: PhaseGeste = 'repos';
  objet: T | null = null;
  doigt: number | null = null;
  private x = 0;
  private y = 0;
  private avaler = false;

  /**
   * Doigt posé sur `objet` (ou ailleurs : `null`). `toutDeSuite` : objet déjà choisi, il suit
   * le doigt sans appui long (`true`), ou objet déjà soulevé avec son anneau (`'leve'` : il
   * suivra le doigt dès que celui-ci glisse). Rend vrai si le geste commence (il faut alors lancer
   * le minuteur de l'appui long, sauf `toutDeSuite`).
   */
  poser(
    doigt: number,
    x: number,
    y: number,
    objet: T | null,
    toutDeSuite: boolean | 'leve' = false,
  ): boolean {
    // Un nouvel appui : l'éventuel toucher court avalé est passé.
    this.avaler = false;
    if (this.phase !== 'repos') {
      // Second doigt : l'attente s'annule (pincement), un glissé continue sans lui.
      if (this.phase === 'attente') this.annuler();
      return false;
    }
    if (!objet) return false;
    this.doigt = doigt;
    this.objet = objet;
    this.x = x;
    this.y = y;
    this.phase = toutDeSuite === 'leve' ? 'leve' : toutDeSuite ? 'glisse' : 'attente';
    return true;
  }

  /** Le doigt bouge : pendant l'attente, au-delà de la tolérance, c'est la caméra qui tourne. */
  bouger(doigt: number, x: number, y: number): SuiteMouvement {
    if (doigt !== this.doigt) return 'rien';
    if (this.phase === 'attente') {
      if (Math.hypot(x - this.x, y - this.y) > TOLERANCE_PX) {
        this.annuler();
        return 'annule';
      }
      return 'rien';
    }
    if (this.phase === 'leve') {
      if (Math.hypot(x - this.x, y - this.y) > TOLERANCE_PX) {
        this.phase = 'glisse';
        return 'decolle';
      }
      return 'rien';
    }
    return this.phase === 'glisse' ? 'suit' : 'rien';
  }

  /**
   * Le minuteur de l'appui long est arrivé au bout : l'objet se soulève (vrai) s'il attendait.
   * `anneau` : il reste sur place avec ses boutons (phase `leve`), sinon il suit le doigt.
   */
  appuiLong(anneau = false): boolean {
    if (this.phase !== 'attente') return false;
    this.phase = anneau ? 'leve' : 'glisse';
    return true;
  }

  /**
   * Le doigt se lève. 'lacher' : fin d'un glissé (le toucher court qui suit sera avalé) ;
   * 'anneau' : levé sur place après l'appui long (l'anneau de boutons reste, le toucher court qui
   * suit est avalé) ; 'court' : toucher court sur l'objet (il garde son rôle habituel) ; 'rien' :
   * autre doigt.
   */
  lever(doigt: number): 'lacher' | 'anneau' | 'court' | 'rien' {
    if (doigt !== this.doigt) return 'rien';
    const phase = this.phase;
    this.phase = 'repos';
    this.doigt = null;
    if (phase === 'glisse' || phase === 'leve') {
      this.avaler = true;
      return phase === 'glisse' ? 'lacher' : 'anneau';
    }
    return phase === 'attente' ? 'court' : 'rien';
  }

  /** Abandon (doigt annulé par le navigateur, second doigt, menu ouvert). */
  annuler(): void {
    this.phase = 'repos';
    this.doigt = null;
    this.objet = null;
  }

  /** Le « click » qui arrive : à avaler s'il suit la fin d'un glissé (une seule fois). */
  avalerClic(): boolean {
    const oui = this.avaler;
    this.avaler = false;
    return oui;
  }

  /** Après un glissé, le prochain « click » sera avalé (toucher ailleurs qui ferme le mode). */
  avalerLeProchainClic(): void {
    this.avaler = true;
  }
}
