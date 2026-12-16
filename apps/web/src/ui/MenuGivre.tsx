import type { Ref } from 'react';
import { TEXTES_NEIGE, type GesteId, type Nourriture } from '@foliii/content';
import { BoutonRond } from './BoutonAction';
import {
  placerEnEvitant,
  pointSurCercle,
  rectsBoutonRond,
  type Boite,
  type Point,
  type Rect,
} from './geometrie';
import { ICONES_NEIGE } from './Illustrations';
import { HAUT_RESERVE, obstaclesDuMenu } from './MenuCochon';
import { anglesGivre, GESTES_MENU } from './neige';
import { TI } from './textes';

/**
 * Mesures du menu autour d'un Givre (px CSS), à garder d'accord avec style.css (.menu-givre) :
 * l'anneau clair du menu du nid, un peu plus grand pour entourer le Givre, boutons de 64 px avec
 * leur libellé toujours dessous (rendu NEIGE-C).
 */
export const MESURES_GIVRE = {
  rayon: 92,
  bouton: 64,
  largeurLibelle: 110,
  hauteurLibelle: 30,
} as const;

/** Le centre de l'anneau est un peu sous le haut de la tête (au milieu du Givre). */
const DECALAGE_CENTRE = 26;
const MARGE_ECRAN = 8;

/** Rectangles des boutons (disque et libellé dessous) autour du centre. */
function piecesGivre(angles: readonly number[], largeurs?: readonly number[]): Rect[] {
  const m = MESURES_GIVRE;
  return angles.map((a, i) => {
    const { disque, libelle } = rectsBoutonRond(
      pointSurCercle(a, m.rayon),
      largeurs?.[i] ?? m.largeurLibelle,
      false,
      m.bouton,
      m.hauteurLibelle,
    );
    return {
      gauche: Math.min(disque.gauche, libelle.gauche),
      droite: Math.max(disque.droite, libelle.droite),
      haut: disque.haut,
      bas: libelle.bas,
    };
  });
}

/** Encombrement du menu autour de son centre : l'anneau entier et chaque bouton. */
export function boiteGivre(angles: readonly number[], largeurs?: readonly number[]): Boite {
  const r = MESURES_GIVRE.rayon;
  const pieces = piecesGivre(angles, largeurs);
  return {
    gauche: Math.max(r, ...pieces.map((p) => -p.gauche)),
    droite: Math.max(r, ...pieces.map((p) => p.droite)),
    haut: Math.max(r, ...pieces.map((p) => -p.haut)),
    bas: Math.max(r, ...pieces.map((p) => p.bas)),
  };
}

/** Centre du menu : sur le Givre, recalé dans l'écran (sous la ligne du haut) et loin des coins. */
export function centreMenuGivre(
  tete: Point | null,
  angles: readonly number[],
  ecran: { largeur: number; hauteur: number },
  obstacles: readonly Rect[],
  largeurs?: readonly number[],
): Point {
  const voulu = tete
    ? { x: tete.x, y: tete.y + DECALAGE_CENTRE }
    : { x: ecran.largeur / 2, y: ecran.hauteur / 2 };
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - HAUT_RESERVE },
    boiteGivre(angles, largeurs),
    piecesGivre(angles, largeurs),
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstacles.map((o) => ({ ...o, haut: o.haut - HAUT_RESERVE, bas: o.bas - HAUT_RESERVE })),
    MARGE_ECRAN,
  );
  return { x: c.x, y: c.y + HAUT_RESERVE };
}

/**
 * Pose le menu (dans le DOM, sans rendu React : appelé à chaque image où le Givre bouge à
 * l'écran) autour de sa tête. Sans position connue : au milieu de l'écran.
 */
export function placerMenuGivre(el: HTMLElement | null, tete: Point | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const boutons = [...el.querySelectorAll<HTMLElement>(':scope > .bouton-rond')];
  const angles = anglesGivre(boutons.length);
  const largeurs = boutons.map((b) =>
    Math.max(MESURES_GIVRE.bouton, b.querySelector<HTMLElement>('.rond-texte')?.offsetWidth ?? 0),
  );
  const c = centreMenuGivre(tete, angles, ecran, obstaclesDuMenu(parent), largeurs);
  el.style.left = `${Math.round(c.x - MESURES_GIVRE.rayon)}px`;
  el.style.top = `${Math.round(c.y - MESURES_GIVRE.rayon)}px`;
}

const LIBELLES_GESTES: Record<GesteId, string> = {
  parler: TEXTES_NEIGE.libelles.parler,
  offrir: TEXTES_NEIGE.libelles.offrir,
  attendre: TEXTES_NEIGE.libelles.attendre,
};

interface Props {
  ref: Ref<HTMLDivElement>;
  /** Nom accessible du groupe (« Apprivoiser le Givre », « Apprivoiser Poupi »). */
  nom: string;
  /** La jauge de flocons, pour les lecteurs d'écran (à l'œil, elle est au-dessus de sa tête). */
  jauge: { nom: string; valeur: number; max: number };
  /** Sous-menu d'Offrir ouvert : les nourritures à la place des gestes. */
  nourritures: readonly Nourriture[] | null;
  /** Geste en cours (NEIGE.tempo) : ce bouton s'anime, les autres attendent. */
  enCours: GesteId | null;
  onGeste: (geste: GesteId) => void;
  onOffrir: (n: Nourriture) => void;
}

/**
 * Menu en cercle autour d'un Givre sauvage ou de Poupi (rendu NEIGE-C) : Parler, Offrir,
 * Attendre sur l'arc du bas ; Offrir ouvre le choix de la nourriture au même endroit.
 */
export function MenuGivre({ ref, nom, jauge, nourritures, enCours, onGeste, onOffrir }: Props) {
  const r = MESURES_GIVRE.rayon;
  const occupe = enCours !== null;
  const items = nourritures
    ? nourritures.map((n) => ({
        cle: n.id,
        classe: n.rare ? 'nourriture rare' : 'nourriture',
        emoji: n.emoji,
        texte: n.rare ? TI.champis : n.nom,
        nomAccessible: n.rare ? n.nom : undefined,
        onClick: () => onOffrir(n),
        actif: false,
      }))
    : GESTES_MENU.map((g) => ({
        cle: g,
        classe: `geste-neige geste-${g}`,
        emoji: ICONES_NEIGE[g],
        texte: LIBELLES_GESTES[g],
        nomAccessible: undefined,
        onClick: () => onGeste(g),
        actif: g === enCours,
      }));
  const angles = anglesGivre(items.length);
  return (
    <div
      ref={ref}
      className={`menu-nid menu-givre${occupe ? ' occupe' : ''}`}
      style={{ width: `${2 * r}px`, height: `${2 * r}px` }}
      role="group"
      aria-label={nom}
      aria-busy={occupe}
    >
      <span
        className="masque"
        role="meter"
        aria-label={jauge.nom}
        aria-valuemin={0}
        aria-valuemax={jauge.max}
        aria-valuenow={jauge.valeur}
        aria-valuetext={`${jauge.valeur} / ${jauge.max}`}
      />
      {items.map((it, i) => {
        const p = pointSurCercle(angles[i] ?? 180, r);
        return (
          <BoutonRond
            key={it.cle}
            classe={`${it.classe}${it.actif ? ' en-cours' : ''}`}
            emoji={it.emoji}
            texte={it.texte}
            nomAccessible={it.nomAccessible}
            onClick={() => {
              if (!occupe) it.onClick();
            }}
            x={p.x + r}
            y={p.y + r}
            desactive={occupe}
          />
        );
      })}
    </div>
  );
}

/** Rayon du petit anneau de la porte de glace (un seul bouton dessous). */
const RAYON_PORTE = 60;

/** Pose le menu de la porte autour du point touché (au milieu de l'écran au clavier). */
export function placerMenuPorte(el: HTMLElement | null, point: Point | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const texte = el.querySelector<HTMLElement>('.rond-texte')?.offsetWidth ?? 0;
  const { disque, libelle } = rectsBoutonRond(
    pointSurCercle(180, RAYON_PORTE),
    Math.max(MESURES_GIVRE.bouton, texte),
    false,
    MESURES_GIVRE.bouton,
    MESURES_GIVRE.hauteurLibelle,
  );
  const piece = {
    gauche: Math.min(disque.gauche, libelle.gauche),
    droite: Math.max(disque.droite, libelle.droite),
    haut: disque.haut,
    bas: libelle.bas,
  };
  const boite = {
    gauche: Math.max(RAYON_PORTE, -piece.gauche),
    droite: Math.max(RAYON_PORTE, piece.droite),
    haut: RAYON_PORTE,
    bas: Math.max(RAYON_PORTE, piece.bas),
  };
  const voulu = point ?? { x: ecran.largeur / 2, y: ecran.hauteur / 2 };
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - HAUT_RESERVE },
    boite,
    [piece],
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstaclesDuMenu(parent).map((o) => ({
      ...o,
      haut: o.haut - HAUT_RESERVE,
      bas: o.bas - HAUT_RESERVE,
    })),
    MARGE_ECRAN,
  );
  el.style.left = `${Math.round(c.x - RAYON_PORTE)}px`;
  el.style.top = `${Math.round(c.y + HAUT_RESERVE - RAYON_PORTE)}px`;
}

/**
 * Le petit menu de la porte de glace : un seul bouton, « Partir » sur la ferme (porte ouverte),
 * « Rentrer » au Mont Givre.
 */
export function MenuPorte({
  ref,
  sens,
  onAller,
}: {
  ref: Ref<HTMLDivElement>;
  sens: 'partir' | 'rentrer';
  onAller: () => void;
}) {
  const r = RAYON_PORTE;
  const p = pointSurCercle(180, r);
  return (
    <div
      ref={ref}
      className="menu-nid menu-porte"
      style={{ width: `${2 * r}px`, height: `${2 * r}px` }}
      role="group"
      aria-label={TEXTES_NEIGE.libelles.porte}
    >
      <BoutonRond
        classe={`porte-neige porte-${sens}`}
        emoji={ICONES_NEIGE[sens]}
        texte={TEXTES_NEIGE.libelles[sens]}
        onClick={onAller}
        x={p.x + r}
        y={p.y + r}
      />
    </div>
  );
}
