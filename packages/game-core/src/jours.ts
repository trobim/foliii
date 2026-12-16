/**
 * Les jours du calendrier dans un fuseau (« aujourd'hui » des limites par jour : cadeaux des
 * copains, parties récompensées du cache-cache). Pur : l'heure est toujours passée en paramètre.
 */

const FORMATS = new Map<string, Intl.DateTimeFormat>();

/** Le jour (AAAA-MM-JJ) de l'instant `t` (ms) dans le fuseau `fuseau` (ex. 'Europe/Zurich'). */
export function jourDansFuseau(t: number, fuseau: string): string {
  let format = FORMATS.get(fuseau);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone: fuseau,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    FORMATS.set(fuseau, format);
  }
  const p = Object.fromEntries(format.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Un jour écrit AAAA-MM-JJ (forme rendue par `jourDansFuseau`). */
export const estJour = (x: unknown): x is string =>
  typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
