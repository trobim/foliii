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

/**
 * Nouvelle couleur (0-1) d'un pixel de la texture de référence. `flou` = luminance moyenne
 * autour du pixel : elle choisit la zone (pelage ou taches), et l'écart du pixel à cette
 * moyenne donne le grain du duvet. Sans flou, pas de grain (couleur unie).
 */
export function recolorerPixel(
  r: number,
  g: number,
  b: number,
  pelage: Rvb,
  taches: Rvb,
  flou?: number,
): Rvb {
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  const rose = r > b + 0.06 && r > g + 0.04;
  if (rose || l < 0.2) return [r, g, b];
  const moyenne = flou ?? l;
  // t = 1 dans le blanc, 0 dans le gris-bleu, fondu doux à la frontière.
  const t = lisse(0.55, 0.72, moyenne);
  // Grain du duvet autour de 1 ; la frontière blanc/gris, elle, ne fait plus de liseré clair.
  // Les petits écarts (grain du poil) sont gardés ; les grands (bord d'une zone) sont effacés.
  const ecart = l - moyenne;
  const grain = ecart * Math.exp(-((ecart / ECART_GRAIN) ** 2));
  const relief = 1 + grain / Math.max(moyenne, 0.05);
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

/** Écart de luminance typique du grain du duvet ; au-delà, c'est un bord de zone. */
const ECART_GRAIN = 0.07;

/** Rayon (px) de la moyenne locale qui sépare le grain du duvet des grandes zones de couleur. */
const RAYON_FLOU = 5;

/**
 * Luminance moyenne (0-1) du duvet autour de chaque pixel, sur un carré de rayon `rayon`
 * (images intégrales). Les yeux et les roses n'entrent pas dans la moyenne.
 */
export function luminanceFloue(
  px: Uint8ClampedArray,
  largeur: number,
  hauteur: number,
  rayon = RAYON_FLOU,
): Float32Array {
  const W = largeur + 1;
  const integrale = new Float64Array(W * (hauteur + 1));
  const poids = new Float64Array(W * (hauteur + 1));
  const lum = new Float32Array(largeur * hauteur);
  for (let y = 0; y < hauteur; y++) {
    let ligne = 0;
    let lignePoids = 0;
    for (let x = 0; x < largeur; x++) {
      const i = (y * largeur + x) * 4;
      const r = px[i] ?? 0;
      const g = px[i + 1] ?? 0;
      const b = px[i + 2] ?? 0;
      const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      lum[y * largeur + x] = l;
      const duvet = l >= 0.2 && !(r > b + 15 && r > g + 10) ? 1 : 0;
      ligne += l * duvet;
      lignePoids += duvet;
      integrale[(y + 1) * W + x + 1] = (integrale[y * W + x + 1] ?? 0) + ligne;
      poids[(y + 1) * W + x + 1] = (poids[y * W + x + 1] ?? 0) + lignePoids;
    }
  }
  const boite = (t: Float64Array, x0: number, y0: number, x1: number, y1: number) =>
    (t[y1 * W + x1] ?? 0) - (t[y0 * W + x1] ?? 0) - (t[y1 * W + x0] ?? 0) + (t[y0 * W + x0] ?? 0);
  const sortie = new Float32Array(largeur * hauteur);
  for (let y = 0; y < hauteur; y++) {
    const y0 = Math.max(0, y - rayon);
    const y1 = Math.min(hauteur, y + rayon + 1);
    for (let x = 0; x < largeur; x++) {
      const x0 = Math.max(0, x - rayon);
      const x1 = Math.min(largeur, x + rayon + 1);
      const n = boite(poids, x0, y0, x1, y1);
      sortie[y * largeur + x] =
        n > 0 ? boite(integrale, x0, y0, x1, y1) / n : (lum[y * largeur + x] ?? 0);
    }
  }
  return sortie;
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
  const flou = luminanceFloue(px, largeur, hauteur);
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
      flou[i / 4],
    );
    px[i] = Math.round(r * 255);
    px[i + 1] = Math.round(g * 255);
    px[i + 2] = Math.round(b * 255);
  }
}
