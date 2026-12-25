/** Le décor de la page des jeux suit la saison et l'heure de l'appareil. */
export const SAISONS = ['hiver', 'printemps', 'ete', 'automne'] as const;
export type Saison = (typeof SAISONS)[number];
export type Moment = 'jour' | 'nuit';

/** La nuit tombe plus tôt en hiver ; il fait jour à partir de 7 h. */
const SOIR: Readonly<Record<Saison, number>> = { hiver: 17, printemps: 20, ete: 21, automne: 19 };
const MATIN = 7;

/** Décembre à février : l'hiver, et ainsi de suite. */
export function decorDe(date: Date): { saison: Saison; moment: Moment } {
  const saison = SAISONS[Math.floor(((date.getMonth() + 1) % 12) / 3)]!;
  const heure = date.getHours();
  return { saison, moment: heure < MATIN || heure >= SOIR[saison] ? 'nuit' : 'jour' };
}
