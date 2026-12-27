import { HEROS } from './reglages';
import type { Heros } from './types';

export interface Ameliorations {
  murs: number;
  taille: number;
  canon: number;
  munitions: number;
}
export type Amelioration = keyof Ameliorations;
export const AMELIORATIONS_VIDES: Ameliorations = { murs: 0, taille: 0, canon: 0, munitions: 0 };
export const AMELIORATIONS: Record<Amelioration, { max: number; prix: number }> = {
  murs: { max: 5, prix: 60 },
  taille: { max: 4, prix: 90 },
  canon: { max: 4, prix: 80 },
  munitions: { max: 4, prix: 50 },
};
export interface Progression {
  /** Le prochain niveau à gagner. */
  niveau: number;
  etoiles: Record<number, number>;
  pieces: number;
  ameliorations: Ameliorations;
  equipe: Heros[];
  /** Le dernier cadeau du jour reçu. */
  cadeau: number;
}
export const DEBUT: Progression = {
  niveau: 1,
  etoiles: {},
  pieces: 0,
  ameliorations: AMELIORATIONS_VIDES,
  equipe: ['popcorn', 'chocolat'],
  cadeau: 0,
};

/** L'équipe d'un duel : les deux de sa base ; s'il n'en a gardé qu'un, un autre vient l'aider. */
export const aDeux = (equipe: readonly Heros[]): Heros[] =>
  [...new Set([...equipe, ...HEROS])].slice(0, 2);

export const prixDe = (a: Ameliorations, quoi: Amelioration): number | null => {
  const { max, prix } = AMELIORATIONS[quoi];
  return a[quoi] >= max ? null : Math.round((prix * 1.7 ** a[quoi]) / 10) * 10;
};
/** Tout ce que ces améliorations ont coûté. */
export const depenseDe = (a: Ameliorations): number =>
  (Object.keys(AMELIORATIONS) as Amelioration[]).reduce((total, quoi) => {
    for (let k = 0; k < a[quoi]; k++) total += prixDe({ ...a, [quoi]: k }, quoi) ?? 0;
    return total;
  }, 0);
export function acheter(p: Progression, quoi: Amelioration): Progression {
  const prix = prixDe(p.ameliorations, quoi);
  if (prix === null || prix > p.pieces) return p;
  return {
    ...p,
    pieces: p.pieces - prix,
    ameliorations: { ...p.ameliorations, [quoi]: p.ameliorations[quoi] + 1 },
  };
}
/** Les pièces d'une victoire : bien plus la première fois, et selon les étoiles. */
export const gainDe = (numero: number, etoiles: number, deja: boolean): number =>
  Math.round((deja ? 0.4 : 1) * (40 + Math.min(numero, 30) * 4 + etoiles * 10));
/** Perdre rapporte un peu : on revient plus fort. */
export const CONSOLATION = 20;

export function noter(p: Progression, numero: number, etoiles: number): [Progression, number] {
  if (!etoiles) return [{ ...p, pieces: p.pieces + CONSOLATION }, CONSOLATION];
  const gain = gainDe(numero, etoiles, (p.etoiles[numero] ?? 0) > 0);
  return [
    {
      ...p,
      niveau: Math.max(p.niveau, numero + 1),
      etoiles: { ...p.etoiles, [numero]: Math.max(p.etoiles[numero] ?? 0, etoiles) },
      pieces: p.pieces + gain,
    },
    gain,
  ];
}
