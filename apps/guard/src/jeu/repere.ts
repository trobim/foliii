/**
 * Téléphone debout, la page entière est couchée d'un quart de tour (voir style.css). Le navigateur,
 * lui, compte toujours dans l'écran tel qu'on le tient : ici, on passe de l'un à l'autre.
 */
const couche = matchMedia('(orientation: portrait) and (max-width: 600px)');

/** Un point de l'écran, dans le repère du jeu. */
export function versJeu(x: number, y: number): [number, number] {
  return couche.matches ? [y, window.innerWidth - x] : [x, y];
}
/** Un point du jeu, à l'écran. */
export function versPage(x: number, y: number): [number, number] {
  return couche.matches ? [window.innerWidth - y, x] : [x, y];
}
/** La place d'un élément, dans le repère du jeu. */
export function cadre(e: Element): { gauche: number; haut: number; bas: number } {
  const r = e.getBoundingClientRect();
  return couche.matches
    ? { gauche: r.top, haut: window.innerWidth - r.right, bas: window.innerWidth - r.left }
    : { gauche: r.left, haut: r.top, bas: r.bottom };
}
