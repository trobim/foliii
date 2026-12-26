/**
 * Des calculs qui donnent exactement le même résultat sur tous les appareils. Les navigateurs
 * n'arrondissent pas tous pareil `Math.sin`, `Math.hypot` ou `**` ; les quatre opérations et la
 * racine carrée, si. Un duel se rejoue chez l'autre joueur et sur le serveur : tout doit coïncider.
 */
export const longueur = (x: number, y: number): number => Math.sqrt(x * x + y * y);

/** Somme des x^n / n! de deux en deux : le sinus depuis 1, le cosinus depuis 0. */
function serie(x: number, depart: 0 | 1): number {
  let terme = depart ? x : 1;
  let total = terme;
  for (let n = depart + 1; n < 28; n += 2) {
    terme *= (-x * x) / (n * (n + 1));
    total += terme;
  }
  return total;
}
/** Pour les angles d'un canon (moins d'un tour). */
export const sinus = (x: number): number => serie(x, 1);
export const cosinus = (x: number): number => serie(x, 0);

/** x puissance n / 8, pour x positif. */
export function huitiemes(x: number, n: number): number {
  const demi = Math.sqrt(x);
  const quart = Math.sqrt(demi);
  let r = 1;
  for (let k = n; k >= 8; k -= 8) r *= x;
  if (n & 4) r *= demi;
  if (n & 2) r *= quart;
  if (n & 1) r *= Math.sqrt(quart);
  return r;
}
