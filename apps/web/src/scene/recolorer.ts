/**
 * Recoloration du pelage du modèle Meshy de référence (Popcorn : corps blanc, taches gris-bleu).
 * Un seul modèle 3D pour tous les cochons d'Inde : on ne change que les couleurs de la texture.
 * - blanc → couleur du pelage, gris-bleu → couleur des taches, en gardant le relief du duvet ;
 * - les roses (oreilles, nez, joues, pattes) et le noir des yeux ne bougent pas.
 */

/** Luminance de référence du blanc et du gris-bleu dans la texture de Popcorn (mesurées). */
export const REF = { blanc: 0.9, gris: 0.4 } as const;

export type Rvb = readonly [number, number, number];

export function hexVersRvb(hex: string): Rvb {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function lisse(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Nouvelle couleur (0-1) d'un pixel de la texture de référence. */
export function recolorerPixel(r: number, g: number, b: number, pelage: Rvb, taches: Rvb): Rvb {
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  const rose = r > b + 0.06 && r > g + 0.04;
  if (rose || l < 0.2) return [r, g, b];
  // t = 1 dans le blanc, 0 dans le gris-bleu, fondu doux à la frontière.
  const t = lisse(0.55, 0.72, l);
  const ref = REF.gris + (REF.blanc - REF.gris) * t;
  const relief = l / ref; // le grain du duvet, autour de 1
  const c = (k: 0 | 1 | 2) =>
    Math.min(1, Math.max(0, ((taches[k] ?? 0) * (1 - t) + (pelage[k] ?? 0) * t) * relief));
  return [c(0), c(1), c(2)];
}

/** Pixel sombre (pupille, contour des yeux) : jamais recoloré. */
function sombre(px: Uint8ClampedArray, i: number): boolean {
  return 0.299 * (px[i] ?? 0) + 0.587 * (px[i + 1] ?? 0) + 0.114 * (px[i + 2] ?? 0) < 0.2 * 255;
}

/** Alpha des pixels à ne pas couvrir de taches (yeux, reflets, roses). Le modèle reste opaque. */
export const ALPHA_GARDE = 250;

/** Au-delà de cette taille (px), une zone claire n'est pas un reflet dans l'œil. */
const TAILLE_MAX_REFLET = 4000;

/**
 * Reflets des yeux : petites zones claires entièrement entourées de sombre (le point blanc dans
 * la pupille). Elles doivent rester blanches. Renvoie un masque (1 = garder tel quel).
 */
export function refletsDesYeux(
  px: Uint8ClampedArray,
  largeur: number,
  hauteur: number,
): Uint8Array {
  const n = largeur * hauteur;
  const vu = new Uint8Array(n);
  const garder = new Uint8Array(n);
  const pile: number[] = [];
  const zone: number[] = [];
  for (let depart = 0; depart < n; depart++) {
    if (vu[depart] || sombre(px, depart * 4)) continue;
    pile.length = 0;
    zone.length = 0;
    pile.push(depart);
    vu[depart] = 1;
    let entoure = true;
    while (pile.length) {
      const k = pile.pop() ?? 0;
      zone.push(k);
      const x = k % largeur;
      const y = (k - x) / largeur;
      if (x === 0 || y === 0 || x === largeur - 1 || y === hauteur - 1) entoure = false;
      for (const v of [k - 1, k + 1, k - largeur, k + largeur]) {
        if (v < 0 || v >= n || vu[v] || sombre(px, v * 4)) continue;
        vu[v] = 1;
        pile.push(v);
      }
    }
    if (entoure && zone.length <= TAILLE_MAX_REFLET) for (const k of zone) garder[k] = 1;
  }
  return garder;
}

/** Recolore en place des pixels RVBA (Uint8ClampedArray d'un canvas). */
export function recolorerPixels(
  px: Uint8ClampedArray,
  pelage: string,
  taches: string,
  largeur = px.length / 4,
  hauteur = 1,
): void {
  const p = hexVersRvb(pelage);
  const t = hexVersRvb(taches);
  const garder = refletsDesYeux(px, largeur, hauteur);
  for (let i = 0; i < px.length; i += 4) {
    // L'alpha sert de masque pour les taches ajoutées (variation.ts) : 255 = duvet, 250 = à garder.
    px[i + 3] = ALPHA_GARDE;
    if (garder[i / 4]) continue;
    const lum = 0.299 * (px[i] ?? 0) + 0.587 * (px[i + 1] ?? 0) + 0.114 * (px[i + 2] ?? 0);
    const rose = (px[i] ?? 0) > (px[i + 2] ?? 0) + 15 && (px[i] ?? 0) > (px[i + 1] ?? 0) + 10;
    if (!rose && lum >= 0.2 * 255) px[i + 3] = 255;
    const [r, g, b] = recolorerPixel(
      (px[i] ?? 0) / 255,
      (px[i + 1] ?? 0) / 255,
      (px[i + 2] ?? 0) / 255,
      p,
      t,
    );
    px[i] = Math.round(r * 255);
    px[i + 1] = Math.round(g * 255);
    px[i + 2] = Math.round(b * 255);
  }
}
