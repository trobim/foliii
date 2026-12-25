/**
 * Appui long sur un objet de la ferme (décision de Fabio, 19 décembre 2026, rendu OBJ-A-anneau) :
 * la logique de l'anneau de boutons, sans écran (testée seule). Ce que chaque objet permet vient
 * de game-core (`gestesObjet`) ; ce fichier ne fait que le traduire en boutons.
 *
 * - Toucher court sur un objet sans vraie action (jouets, cachettes, plantes, mangeoire…) : aucun
 *   menu, l'objet frétille (`fretilleAuToucher`).
 * - Appui long : l'objet se soulève et reste, avec « Bouger », « Vendre +N » et « Ranger » au-dessus
 *   (seulement ceux qui s'appliquent) ; pour un objet qui ne fait que bouger, pas d'anneau :
 *   l'appui long le fait suivre le doigt, comme avant (`aUnAnneau`).
 */
import { GESTES_OBJETS, TEXTES_RESERVE, type ObjetId } from '@foliii/content';
import { gestesObjet, type Ferme } from '@foliii/game-core';
import { remplir } from './textes';

export type IdBoutonAnneau = 'bouger' | 'vendre' | 'ranger';

export interface BoutonAnneau {
  id: IdBoutonAnneau;
  /** Le mot sous le bouton (TEXTES_RESERVE.boutons). */
  texte: string;
  /** « Vendre » : les pièces rendues, écrites dans le disque (« +15 »). */
  prix?: string;
}

/** Les boutons de l'anneau, dans l'ordre de l'arc (gauche → droite) ; vide : pas d'anneau. */
export function boutonsAnneau(ferme: Ferme, objet: ObjetId): BoutonAnneau[] {
  const g = gestesObjet(ferme, objet);
  // Pas posé (rangé dans la réserve), ou qui ne fait que bouger : pas d'anneau (l'appui long
  // déplace directement).
  if (!g.bouger || (!g.ranger && g.vendre === null)) return [];
  const b = TEXTES_RESERVE.boutons;
  const liste: BoutonAnneau[] = [];
  liste.push({ id: 'bouger', texte: b.bouger });
  if (g.vendre !== null) {
    liste.push({
      id: 'vendre',
      texte: b.vendre,
      prix: remplir(TEXTES_RESERVE.prix, { n: g.vendre }),
    });
  }
  if (g.ranger) liste.push({ id: 'ranger', texte: b.ranger });
  return liste;
}

/** L'appui long sur cet objet ouvre-t-il l'anneau (sinon : déplacement direct, comme avant) ? */
export const aUnAnneau = (ferme: Ferme, objet: ObjetId): boolean =>
  boutonsAnneau(ferme, objet).length > 0;

/**
 * Toucher court : cet objet n'a pas d'autre rôle que d'être là (son toucher n'ouvrait qu'une
 * carte d'info ou d'achat) ; il frétille, sans menu. Ce sont les objets revendables ou
 * rangeables (GESTES_OBJETS) : jouets, cachettes, tunnel, sol doux, aire de jeu, mangeoire,
 * abreuvoir et petites plantes. Les autres (cabane, nids, Piquou, boîte, course, cultures,
 * garde-manger, foin, gamelle, biberon) gardent leur toucher.
 */
export const fretilleAuToucher = (objet: ObjetId): boolean => GESTES_OBJETS[objet] !== 'bouger';

/** Écart (px) entre le haut de l'objet projeté et le bas de l'anneau, et marge aux bords. */
const AU_DESSUS = 12;
const MARGE = 12;

/**
 * Place (coin haut-gauche, px CSS) de l'anneau de boutons, de taille `l` × `h`, centré au-dessus
 * du point (ox, oy) de l'écran (haut de l'objet soulevé) ; en dessous de `oyBas` (pied de l'objet)
 * s'il n'a pas la place en haut ; toujours entier dans l'écran.
 */
export function placeAnneau(
  ox: number,
  oy: number,
  oyBas: number,
  l: number,
  h: number,
  ecran: { width: number; height: number },
): { x: number; y: number } {
  const x = Math.min(Math.max(ox - l / 2, MARGE), Math.max(MARGE, ecran.width - l - MARGE));
  let y = oy - AU_DESSUS - h;
  if (y < MARGE) y = oyBas + AU_DESSUS;
  y = Math.min(Math.max(y, MARGE), Math.max(MARGE, ecran.height - h - MARGE));
  return { x, y };
}
