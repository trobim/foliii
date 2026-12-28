import { HEROS, SORTES } from './reglages';
import type { Heros } from './types';

/** Ce qui s'achète, par rayon de la boutique. */
export const RAYONS = {
  chateau: ['murs', 'taille', 'bouclier', 'cave', 'reparation', 'ventilateur'],
  canons: ['canon', 'canons', 'munitions', 'vigie'],
  obus: SORTES,
  equipe: HEROS,
} as const;
export type Amelioration = (typeof RAYONS)[keyof typeof RAYONS][number];
export type Ameliorations = Record<Amelioration, number>;
export const TOUTES: readonly Amelioration[] = Object.values(RAYONS).flat();
export const AMELIORATIONS_VIDES = Object.fromEntries(TOUTES.map((q) => [q, 0])) as Ameliorations;

interface Tarif {
  /** Infinity : ça ne s'arrête jamais. */
  max: number;
  prix: number;
  /** Les premiers niveaux multiplient le prix par 1,7 ; ensuite, il monte de `pas`. */
  vite: number;
  pas: number;
}
const tarif = (max: number, prix: number, vite: number, pas: number): Tarif => ({
  max,
  prix,
  vite,
  pas,
});
const obus = tarif(9, 150, 0, 70);
const ami = tarif(9, 180, 0, 65);
export const AMELIORATIONS: Record<Amelioration, Tarif> = {
  murs: tarif(Infinity, 60, 4, 90),
  taille: tarif(8, 90, 3, 160),
  bouclier: tarif(3, 300, 0, 400),
  cave: tarif(3, 250, 0, 325),
  reparation: tarif(3, 300, 0, 350),
  ventilateur: tarif(3, 400, 0, 400),
  canon: tarif(Infinity, 80, 3, 90),
  canons: tarif(2, 400, 0, 800),
  munitions: tarif(8, 50, 3, 90),
  vigie: tarif(4, 150, 0, 200),
  boulet: obus,
  mortier: obus,
  grappe: obus,
  foreuse: obus,
  rebond: obus,
  fusee: obus,
  guide: obus,
  popcorn: ami,
  chocolat: ami,
  mimou: ami,
  poupi: ami,
};

/** L'habillage : rien que pour le plaisir, et les amis le voient en duel. */
export const HABILLAGES = ['drapeau', 'toit', 'murs', 'canon'] as const;
export type Habillage = (typeof HABILLAGES)[number];
export type Style = Record<Habillage, number>;
export const STYLE_DE_DEPART: Style = { drapeau: 0, toit: 0, murs: 0, canon: 0 };
/** Six choix par habillage ; les trois premiers sont offerts. */
export const PRIX_STYLES: readonly number[] = [0, 0, 0, 300, 350, 400];
/** Un habillage acheté, tel que le compte le garde : `toit-3`. */
export const cleStyle = (h: Habillage, n: number): string => `${h}-${n}`;

export interface Progression {
  /** Le prochain niveau à gagner. */
  niveau: number;
  etoiles: Record<number, number>;
  pieces: number;
  ameliorations: Ameliorations;
  style: Style;
  /** Les habillages achetés. */
  styles: string[];
  equipe: Heros[];
  /** Le dernier cadeau du jour reçu. */
  cadeau: number;
}
export const DEBUT: Progression = {
  niveau: 1,
  etoiles: {},
  pieces: 0,
  ameliorations: AMELIORATIONS_VIDES,
  style: STYLE_DE_DEPART,
  styles: [],
  equipe: ['popcorn', 'chocolat'],
  cadeau: 0,
};

/** L'équipe d'un duel : les deux de sa base ; s'il n'en a gardé qu'un, un autre vient l'aider. */
export const aDeux = (equipe: readonly Heros[]): Heros[] =>
  [...new Set([...equipe, ...HEROS])].slice(0, 2);

const dizaine = (n: number): number => Math.round(n / 10) * 10;
/** Le prix du niveau suivant ; null : c'est le dernier. */
export const prixDe = (a: Ameliorations, quoi: Amelioration): number | null => {
  const { max, prix, vite, pas } = AMELIORATIONS[quoi];
  const n = a[quoi];
  return n >= max ? null : dizaine(prix * 1.7 ** Math.min(n, vite) + Math.max(0, n - vite) * pas);
};
export const prixStyle = (p: Pick<Progression, 'styles'>, h: Habillage, n: number): number =>
  p.styles.includes(cleStyle(h, n)) ? 0 : PRIX_STYLES[n]!;
/** Tout ce que ces achats ont coûté. */
export const depenseDe = (p: Pick<Progression, 'ameliorations' | 'styles'>): number =>
  TOUTES.reduce((total, quoi) => {
    for (let k = 0; k < p.ameliorations[quoi]; k++)
      total += prixDe({ ...p.ameliorations, [quoi]: k }, quoi) ?? 0;
    return total;
  }, 0) + p.styles.reduce((total, s) => total + (PRIX_STYLES[Number(s.split('-')[1])] ?? 0), 0);

/** Ces achats, sans dépasser ce que la boutique vend : une sauvegarde trafiquée ne passe pas en duel. */
export const permises = (a: Ameliorations): Ameliorations =>
  Object.fromEntries(TOUTES.map((q) => [q, Math.min(a[q], AMELIORATIONS[q].max)])) as Ameliorations;

/** En duel, le plus petit château vaut au moins cette part du plus grand, en pièces dépensées. */
export const PART_RENFORT = 0.7;
/**
 * Ce château, avec le renfort qu'il reçoit face à un plus grand : ce qui lui manque le plus d'abord,
 * jamais plus que l'autre. Le même objet : il n'en a pas besoin.
 */
export function renforcer(
  a: Ameliorations,
  autre: Ameliorations,
  part = PART_RENFORT,
): Ameliorations {
  const total = (x: Ameliorations): number => depenseDe({ ameliorations: x, styles: [] });
  const but = total(autre) * part;
  let vaut = total(a);
  if (vaut >= but) return a;
  const n = { ...a };
  while (vaut < but) {
    const manque = TOUTES.filter((q) => n[q] < autre[q]);
    if (!manque.length) break;
    const q = manque.reduce((m, x) => (n[x] / autre[x] < n[m] / autre[m] ? x : m));
    vaut += prixDe(n, q) ?? 0;
    n[q]++;
  }
  return n;
}

export function acheter(p: Progression, quoi: Amelioration): Progression {
  const prix = prixDe(p.ameliorations, quoi);
  if (prix === null || prix > p.pieces) return p;
  return {
    ...p,
    pieces: p.pieces - prix,
    ameliorations: { ...p.ameliorations, [quoi]: p.ameliorations[quoi] + 1 },
  };
}
/** Met cet habillage, en l'achetant s'il le faut. */
export function habiller(p: Progression, h: Habillage, n: number): Progression {
  const prix = prixStyle(p, h, n);
  if (prix > p.pieces) return p;
  return {
    ...p,
    pieces: p.pieces - prix,
    styles: prix ? [...p.styles, cleStyle(h, n)].sort() : p.styles,
    style: { ...p.style, [h]: n },
  };
}

/** Les pièces d'une victoire : bien plus la première fois, et selon les étoiles. */
export const gainDe = (numero: number, etoiles: number, deja: boolean): number =>
  Math.round(
    (deja ? 0.4 : 1) *
      (40 + Math.min(numero, 30) * 4 + Math.max(0, numero - 30) * 2 + etoiles * 10),
  );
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
