import type { Ref } from 'react';
import { CHAMPIGNONS, NOURRITURES, VISAGES, type Nourriture } from '@foliii/content';
import { humeur, type Cochon, type Ferme } from '@foliii/game-core';
import { BoutonRond } from './BoutonAction';
import {
  anglesSurArc,
  basDeLaCarte,
  boiteMenu,
  libelleAuDessus,
  piecesMenu,
  placerEnEvitant,
  pointSurCercle,
  type MesuresMenu,
  type Rect,
} from './geometrie';
import { Jauge } from './Jauge';
import { remplir, TI } from './textes';

/** Les boutons du menu, dans l'ordre des aiguilles d'une montre. */
export type BoutonMenu = Nourriture['id'] | 'eau' | 'calin';

/** Mesures du menu (px CSS), à garder d'accord avec style.css (.menu-cochon). */
export const MESURES_MENU: MesuresMenu = {
  rayon: 116,
  bouton: 64,
  largeurLibelle: 124,
  hauteurLibelle: 28,
  carte: { largeur: 232, hauteur: 168 },
  ecart: 10,
};

/** Six boutons sur le cercle, avec une ouverture en haut pour la fiche (de 60° à 300°). */
export const ANGLES_MENU = anglesSurArc(6, 60, 300);

/**
 * Place de chaque bouton sur le cercle (index dans ANGLES_MENU), dans le sens des aiguilles
 * d'une montre depuis le haut à droite. Les libellés les plus courts (Eau, Câlin) vont en bas,
 * où deux libellés se font face.
 */
export const PLACE_DANS_LE_MENU: Record<BoutonMenu, number> = {
  foin: 0,
  legumes: 1,
  eau: 2,
  calin: 3,
  'champignons-exotiques': 4,
  granules: 5,
};

/** Le centre du cercle est un peu sous le haut de la tête (au milieu du cochon d'Inde). */
const DECALAGE_CENTRE = 22;
/** Marge minimale entre le menu et les bords de l'écran. */
const MARGE_ECRAN = 8;
/** Le menu ne monte pas sur la ligne du haut (Piquou, titre, réglages). */
export const HAUT_RESERVE = 80;

const ID_STOCK = 'stock-champis';

/** Attribut des contrôles fixes que le menu ne doit jamais recouvrir. */
export const EVITE_MENU = 'data-evite-menu';

/** Le menu est une boîte réelle de la taille de l'anneau : son centre est à `RAYON` du coin. */
const RAYON = MESURES_MENU.rayon;

/** Rectangles des contrôles fixes (Piquou, Réglages, cabane, Recentrer, « + »), en px du parent. */
function obstacles(parent: HTMLElement): Rect[] {
  const p = parent.getBoundingClientRect();
  return [...parent.querySelectorAll<HTMLElement>(`[${EVITE_MENU}]`)].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return [];
    return [
      {
        gauche: r.left - p.left,
        droite: r.right - p.left,
        haut: r.top - p.top,
        bas: r.bottom - p.top,
      },
    ];
  });
}

/**
 * Pose le menu (directement dans le DOM, sans rendu React : appelé à chaque image où le cochon
 * d'Inde bouge à l'écran) autour du point donné, recalé pour ne jamais sortir de l'écran ni
 * recouvrir un contrôle fixe. Sans point (pas encore de position), le menu est centré.
 */
export function placerMenu(el: HTMLElement | null, point: { x: number; y: number } | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const carte = el.querySelector<HTMLElement>('.menu-carte');
  const mesures: MesuresMenu = {
    ...MESURES_MENU,
    carte: {
      largeur: carte?.offsetWidth || MESURES_MENU.carte.largeur,
      hauteur: carte?.offsetHeight || MESURES_MENU.carte.hauteur,
    },
  };
  const voulu = point
    ? { x: point.x, y: point.y + DECALAGE_CENTRE }
    : { x: ecran.largeur / 2, y: ecran.hauteur / 2 };
  // Calcul dans un écran qui commence sous la ligne du haut (HAUT_RESERVE).
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - HAUT_RESERVE },
    boiteMenu(ANGLES_MENU, mesures),
    piecesMenu(ANGLES_MENU, mesures),
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstacles(parent).map((o) => ({
      ...o,
      haut: o.haut - HAUT_RESERVE,
      bas: o.bas - HAUT_RESERVE,
    })),
    MARGE_ECRAN,
  );
  el.style.left = `${Math.round(c.x - RAYON)}px`;
  el.style.top = `${Math.round(c.y + HAUT_RESERVE - RAYON)}px`;
}

interface Props {
  ref: Ref<HTMLDivElement>;
  cochon: Cochon;
  ferme: Ferme;
  conseille: BoutonMenu | null;
  onNourrir: (n: Nourriture) => void;
  onEau: () => void;
  onCalin: () => void;
  onFermer: () => void;
}

/** Le stock de champignons en petits champignons pleins ou vides (décoratif : le texte est à part). */
function StockChampis({ n }: { n: number }) {
  return (
    <span className="badge-stock" aria-hidden="true">
      {Array.from({ length: CHAMPIGNONS.stockMax }, (_, i) => (
        <span key={i} className={i < n ? 'champi plein' : 'champi vide'}>
          {i < n ? TI.emojis.champiPlein : ''}
        </span>
      ))}
    </span>
  );
}

/** Menu en cercle autour du cochon d'Inde choisi, avec sa fiche au-dessus. */
export function MenuCochon({
  ref,
  cochon,
  ferme,
  conseille,
  onNourrir,
  onEau,
  onCalin,
  onFermer,
}: Props) {
  const place = (b: BoutonMenu) => {
    const angle = ANGLES_MENU[PLACE_DANS_LE_MENU[b]] ?? 180;
    const p = pointSurCercle(angle, MESURES_MENU.rayon);
    return { x: p.x + RAYON, y: p.y + RAYON, dessus: libelleAuDessus(angle) };
  };
  const nom = cochon.nom;
  return (
    <div
      ref={ref}
      className="menu-cochon"
      style={{ width: `${2 * RAYON}px`, height: `${2 * RAYON}px` }}
      role="group"
      aria-label={remplir(TI.menuCochon, { nom })}
    >
      <div
        className="menu-carte"
        style={{ left: `${RAYON}px`, top: `${RAYON + basDeLaCarte(ANGLES_MENU, MESURES_MENU)}px` }}
      >
        <p className="carte-nom">
          <span aria-hidden="true">{VISAGES[humeur(cochon, ferme)]}</span> {nom}
        </p>
        <button
          type="button"
          className="bouton rond fermer"
          aria-label={TI.fermer}
          onClick={onFermer}
        >
          <span aria-hidden="true">{TI.emojis.fermer}</span>
        </button>
        <Jauge
          nom={remplir(TI.jauges.satiete, { nom })}
          titre={TI.titresJauges.satiete}
          emoji={TI.emojis.satiete}
          valeur={cochon.satiete}
          couleur="satiete"
        />
        <Jauge
          nom={remplir(TI.jauges.eau, { nom })}
          titre={TI.titresJauges.eau}
          emoji={TI.emojis.eau}
          valeur={cochon.hydratation}
          couleur="eau"
        />
        <Jauge
          nom={remplir(TI.jauges.bonheur, { nom })}
          titre={TI.titresJauges.bonheur}
          emoji={TI.emojis.bonheur}
          valeur={cochon.bonheur}
          couleur="bonheur"
        />
      </div>

      {NOURRITURES.map((x) => (
        <BoutonRond
          key={x.id}
          classe={x.rare ? 'nourriture rare' : 'nourriture'}
          emoji={x.emoji}
          texte={x.rare ? TI.champis : x.nom}
          nomAccessible={x.rare ? x.nom : undefined}
          decritPar={x.rare ? ID_STOCK : undefined}
          conseille={conseille === x.id}
          onClick={() => onNourrir(x)}
          {...place(x.id)}
        >
          {x.rare && <StockChampis n={ferme.champignons} />}
        </BoutonRond>
      ))}
      <BoutonRond
        classe="eau"
        emoji={TI.emojis.eau}
        texte={TI.eau}
        conseille={conseille === 'eau'}
        onClick={onEau}
        {...place('eau')}
      />
      <BoutonRond
        classe="calin"
        emoji={TI.emojis.calin}
        texte={TI.calin}
        conseille={conseille === 'calin'}
        onClick={onCalin}
        {...place('calin')}
      />
      <span id={ID_STOCK} className="masque">
        {remplir(TI.enStock, { n: ferme.champignons })}
      </span>
    </div>
  );
}
