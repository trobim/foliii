/** Générateur pseudo-aléatoire déterministe (mulberry32). La graine est toujours fournie. */
export function creerHasard(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Le n-ième tirage d'un flux de hasard (arrivées, envies…) : un générateur neuf, tiré de la
 * graine, du flux et du numéro. Le même numéro donne toujours les mêmes nombres, quel que soit
 * le découpage du temps.
 */
export function hasardNumero(graine: number, flux: number, numero: number): () => number {
  const melange = Math.imul((graine | 0) ^ Math.imul(flux + 1, 0x85ebca6b), 0x9e3779b1);
  return creerHasard((melange ^ Math.imul(numero + 1, 0xc2b2ae35)) | 0);
}
