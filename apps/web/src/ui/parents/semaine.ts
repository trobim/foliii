import { PARENTS, TEXTES_PARENTS } from '@foliii/content';
import { langue, LOCALES, remplir } from '@foliii/langues';
import type { PageParents } from '@foliii/protocol';

const T = TEXTES_PARENTS;
type Temps = PageParents['temps'];

const deux = (n: number) => String(n).padStart(2, '0');
export const jourDe = (d: Date) =>
  `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

const enMinutes = (secondes: number) => (secondes > 0 ? Math.max(1, Math.round(secondes / 60)) : 0);

/** « 45 min », « 2 h », « 1 h 05 ». */
export function duree(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return remplir(T.minutes, { n: m });
  return m === 0 ? remplir(T.heures, { h }) : remplir(T.heuresMinutes, { h, m: deux(m) });
}

/** Les sept derniers jours, aujourd'hui à la fin, et les jeux du plus joué au moins joué. */
export function semaine(temps: Temps, maintenant = new Date()) {
  const nomJour = new Intl.DateTimeFormat(LOCALES[langue()], { weekday: 'short' });
  const jours = Array.from({ length: PARENTS.jours }, (_, i) => {
    const d = new Date(maintenant);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (PARENTS.jours - 1 - i));
    const jour = jourDe(d);
    const secondes = temps.filter((t) => t.jour === jour).reduce((n, t) => n + t.secondes, 0);
    const nom = i === PARENTS.jours - 1 ? T.aujourdhui : nomJour.format(d);
    return { jour, nom, secondes, minutes: enMinutes(secondes) };
  });
  const montres = new Set(jours.map((j) => j.jour));
  const jeux = new Map<string, number>();
  for (const t of temps)
    if (montres.has(t.jour) && t.secondes > 0) jeux.set(t.jeu, (jeux.get(t.jeu) ?? 0) + t.secondes);
  return {
    jours,
    total: enMinutes(jours.reduce((n, j) => n + j.secondes, 0)),
    jeux: [...jeux]
      .sort((a, b) => b[1] - a[1])
      .map(([jeu, secondes]) => ({ jeu, minutes: enMinutes(secondes) })),
  };
}
