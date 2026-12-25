import type { Ref } from 'react';
import { TEXTES_MONDES, TEXTES_NEIGE, type MondeAventureId } from '@foliii/content';
import { BoutonRond } from './BoutonAction';
import { placerEnEvitant, pointSurCercle, rectsBoutonRond, type Point } from './geometrie';
import { ICONES_NEIGE } from './Illustrations';
import { HAUT_RESERVE, obstaclesDuMenu } from './MenuCochon';
import { EMBLEMES } from './mondes';

/** Mesures du bouton (px CSS), à garder d'accord avec style.css (.menu-porte). */
const MESURES = { bouton: 64, hauteurLibelle: 30 } as const;
const MARGE_ECRAN = 8;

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
    Math.max(MESURES.bouton, texte),
    false,
    MESURES.bouton,
    MESURES.hauteurLibelle,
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
 * Le petit menu d'un portail : un seul bouton, « Partir » sur la ferme (portail ouvert),
 * « Rentrer » dans l'autre monde. `monde` : le portail d'un monde d'après la Neige.
 */
export function MenuPorte({
  ref,
  sens,
  monde = null,
  onAller,
}: {
  ref: Ref<HTMLDivElement>;
  sens: 'partir' | 'rentrer';
  monde?: MondeAventureId | null;
  onAller: () => void;
}) {
  const r = RAYON_PORTE;
  const p = pointSurCercle(180, r);
  const L = monde ? TEXTES_MONDES[monde].libelles : TEXTES_NEIGE.libelles;
  const portail = monde ? TEXTES_MONDES[monde].libelles.portail : TEXTES_NEIGE.libelles.porte;
  return (
    <div
      ref={ref}
      className="menu-nid menu-porte"
      style={{ width: `${2 * r}px`, height: `${2 * r}px` }}
      role="group"
      aria-label={portail}
    >
      <BoutonRond
        classe={`porte-${monde ?? 'neige'} porte-${sens}`}
        emoji={monde && sens === 'partir' ? EMBLEMES[monde] : ICONES_NEIGE[sens]}
        texte={L[sens]}
        onClick={onAller}
        x={p.x + r}
        y={p.y + r}
      />
    </div>
  );
}
