import type { Ref } from 'react';
import type { ActionNid, ApparenceNid } from '@foliii/game-core';
import { BoutonRond } from './BoutonAction';
import {
  anglesSurArc,
  libelleAuDessus,
  placerEnEvitant,
  pointSurCercle,
  rectsMenu,
  type Boite,
  type MesuresMenu,
  type Point,
  type Rect,
} from './geometrie';
import { HAUT_RESERVE, obstaclesDuMenu } from './MenuCochon';
import { TI } from './textes';

/**
 * Mesures du menu du nid (px CSS), à garder d'accord avec style.css (.menu-nid) : un anneau
 * clair autour du nid, comme celui du cochon d'Inde, mais plus petit et sans fiche.
 */
export const MESURES_NID: MesuresMenu = {
  rayon: 76,
  bouton: 64,
  largeurLibelle: 170,
  hauteurLibelle: 30,
  carte: { largeur: 0, hauteur: 0 },
  ecart: 0,
};

/** Marge minimale entre le menu et les bords de l'écran (comme le menu du cochon d'Inde). */
const MARGE_ECRAN = 8;

/**
 * Angles des boutons autour du nid (degrés, 0 = en haut) : une seule action au-dessus du nid ;
 * deux, au-dessus et au-dessous (côte à côte, leurs longs libellés se toucheraient).
 */
export function anglesNid(n: number): number[] {
  return n === 1 ? [0] : anglesSurArc(n, 0, 180);
}

/** Les boutons du menu du nid et leurs angles, dans l'ordre donné par `actionsNid` (game-core). */
export function dispositionNid(actions: readonly ActionNid[]) {
  const angles = anglesNid(actions.length);
  return actions.map((action, i) => ({ action, angle: angles[i] ?? 0 }));
}

/** Rectangles des boutons (disque et libellé) autour du centre du nid. */
function piecesNid(angles: readonly number[], largeurs?: readonly number[]): Rect[] {
  return rectsMenu(angles, MESURES_NID, largeurs).map(({ disque, libelle }) => ({
    gauche: Math.min(disque.gauche, libelle.gauche),
    droite: Math.max(disque.droite, libelle.droite),
    haut: Math.min(disque.haut, libelle.haut),
    bas: Math.max(disque.bas, libelle.bas),
  }));
}

/** Encombrement du menu du nid autour de son centre : l'anneau et chaque bouton entier. */
export function boiteNid(angles: readonly number[], largeurs?: readonly number[]): Boite {
  const r = MESURES_NID.rayon;
  const pieces = piecesNid(angles, largeurs);
  return {
    gauche: Math.max(r, ...pieces.map((p) => -p.gauche)),
    droite: Math.max(r, ...pieces.map((p) => p.droite)),
    haut: Math.max(r, ...pieces.map((p) => -p.haut)),
    bas: Math.max(r, ...pieces.map((p) => p.bas)),
  };
}

/** Centre du menu du nid : au point touché, recalé dans l'écran et loin des contrôles fixes. */
export function centreMenuNid(
  voulu: Point,
  angles: readonly number[],
  ecran: { largeur: number; hauteur: number },
  obstacles: readonly Rect[],
  largeurs?: readonly number[],
): Point {
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - HAUT_RESERVE },
    boiteNid(angles, largeurs),
    piecesNid(angles, largeurs),
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstacles.map((o) => ({ ...o, haut: o.haut - HAUT_RESERVE, bas: o.bas - HAUT_RESERVE })),
    MARGE_ECRAN,
  );
  return { x: c.x, y: c.y + HAUT_RESERVE };
}

/**
 * Pose le menu du nid (dans le DOM) autour du point touché, sans sortir de l'écran ni couvrir un
 * contrôle fixe. Sans point (ouvert au clavier) : au milieu de l'écran.
 */
export function placerMenuNid(el: HTMLElement | null, point: Point | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const boutons = [...el.querySelectorAll<HTMLElement>(':scope > .bouton-rond')];
  const angles = anglesNid(boutons.length);
  const largeurs = boutons.map((b) =>
    Math.max(MESURES_NID.bouton, b.querySelector<HTMLElement>('.rond-texte')?.offsetWidth ?? 0),
  );
  const voulu = point ?? { x: ecran.largeur / 2, y: ecran.hauteur / 2 };
  const c = centreMenuNid(voulu, angles, ecran, obstaclesDuMenu(parent), largeurs);
  el.style.left = `${Math.round(c.x - MESURES_NID.rayon)}px`;
  el.style.top = `${Math.round(c.y - MESURES_NID.rayon)}px`;
}

const BOUTONS: Record<ActionNid, { classe: string; emoji: string; texte: string }> = {
  preparerNid: { classe: 'preparer-nid', emoji: TI.emojis.preparerNid, texte: TI.preparerNid },
  defaireNid: { classe: 'defaire-nid', emoji: TI.emojis.defaireNid, texte: TI.defaireNid },
};

interface Props {
  ref: Ref<HTMLDivElement>;
  /** `actionsNid(ferme)` de game-core (jamais vide : sans action, pas de menu). */
  actions: readonly ActionNid[];
  /** `apparenceNid(ferme)` : nom accessible du groupe. */
  apparence: ApparenceNid;
  onAction: (action: ActionNid) => void;
}

/** Menu en cercle autour du nid douillet : le même anneau et les mêmes boutons que le cochon. */
export function MenuNid({ ref, actions, apparence, onAction }: Props) {
  const r = MESURES_NID.rayon;
  return (
    <div
      ref={ref}
      className="menu-nid"
      style={{ width: `${2 * r}px`, height: `${2 * r}px` }}
      role="group"
      aria-label={TI.etatsNid[apparence]}
    >
      {dispositionNid(actions).map(({ action, angle }) => {
        const p = pointSurCercle(angle, r);
        const b = BOUTONS[action];
        return (
          <BoutonRond
            key={action}
            classe={b.classe}
            emoji={b.emoji}
            texte={b.texte}
            onClick={() => onAction(action)}
            tuto={action === 'preparerNid' ? 'preparerNid' : undefined}
            x={p.x + r}
            y={p.y + r}
            dessus={libelleAuDessus(angle)}
          />
        );
      })}
    </div>
  );
}
