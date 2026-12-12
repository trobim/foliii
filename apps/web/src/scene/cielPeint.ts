/**
 * Fond de la Prairie : un simple dégradé vertical, du ciel (en haut) jusqu'à un sol pastel loin
 * sous l'île (en bas), qui se fond dans le ciel à l'horizon. La texture couvre deux écrans de
 * haut ; l'écran en montre la moitié, qui glisse selon l'inclinaison de la caméra : vue basse, le
 * ciel ; vue de départ, l'horizon ; vue de dessus, seulement le sol. Aucun nuage, aucun maillage :
 * une texture de 2 × 512 pixels posée en fond (retours de Fabio du 12 décembre 2026).
 */

export const HAUTEUR_FOND = 512;
/** Part de la texture montrée à l'écran (la fenêtre glisse dans le reste). */
export const FENETRE_FOND = 0.5;
/** Hauteur de l'horizon dans la texture (0 = haut) : au-dessus le ciel, en dessous le sol. */
export const HORIZON = 0.42;

export interface CouleursFond {
  cielHaut: string;
  cielMilieu: string;
  cielBas: string;
  horizon: string;
  solLoin: string;
  solLoinFonce: string;
}

/** Étapes du dégradé (position de 0 = haut à 1 = bas, couleur). */
export function etapesFond(c: CouleursFond): Array<[number, string]> {
  return [
    [0, c.cielHaut],
    [0.2, c.cielMilieu],
    [HORIZON - 0.06, c.cielBas],
    [HORIZON, c.horizon],
    [HORIZON + 0.14, c.solLoin],
    [1, c.solLoinFonce],
  ];
}

/** Dessine le dégradé dans un canvas 2D (largeur quelconque, HAUTEUR_FOND de haut). */
export function peindreFond(ctx: CanvasRenderingContext2D, largeur: number, c: CouleursFond) {
  const g = ctx.createLinearGradient(0, 0, 0, HAUTEUR_FOND);
  for (const [p, couleur] of etapesFond(c)) g.addColorStop(p, couleur);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, largeur, HAUTEUR_FOND);
}

/**
 * Fenêtre de la texture montrée à l'écran (`texture.repeat.y` et `texture.offset.y`, v = 0 en
 * bas). `plongee` = 0 : caméra au plus bas (le haut de la texture, le ciel) ; 1 : caméra au plus
 * près de la verticale (le bas de la texture, le sol).
 */
export function cadrageFond(plongee: number): { repetitionY: number; decalageY: number } {
  const p = Math.min(1, Math.max(0, plongee));
  return { repetitionY: FENETRE_FOND, decalageY: (1 - p) * (1 - FENETRE_FOND) };
}
