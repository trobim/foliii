import {
  ACHATS,
  AGRANDISSEMENTS_GARDE_MANGER,
  FRUITS,
  GARDE_MANGER,
  LEGUMES,
  NOURRITURES,
  SORTES_STOCK,
  type AchatId,
  type SorteEnvie,
  type SorteStock,
} from '@foliii/content';
import { enPhrase } from '@foliii/langues';
import { jourDansFuseau } from './jours';
import type { Ferme, Message, Stock, Valeurs } from './types';

/*
 * Le garde-manger (19 décembre 2026, règle de Fabio : « on ne donne que ce qu'on a en stock ») :
 * un seul stock pour les granulés et toutes les récoltes (SORTES_STOCK), avec une capacité TOTALE
 * (GARDE_MANGER.placesDepart, puis les achats d'effet `gardeManger`). Le foin n'y est pas
 * (gratuit, à volonté) ; les champignons gardent leur stock à recharge (`ferme.champignons`).
 *
 * Invariants : `ferme.stock` est fait d'entiers ≥ 1 (une sorte à 0 n'y est pas) ; une récolte,
 * une cueillette ou un sac n'entre que s'il reste la place (`placesLibres`) : le total ne passe
 * jamais au-dessus de la capacité par le jeu. Seule une vieille sauvegarde (ancien panier de 20
 * par sorte) peut être au-dessus : rien n'est jamais retiré.
 */

type Resultat = { ok: boolean; ferme: Ferme; message: Message };

const message = (cle: Extract<Message, { groupe: 'cultures' }>['cle'], valeurs: Valeurs = {}) =>
  ({ groupe: 'cultures', cle, valeurs }) as Message;

/** Vrai pour une sorte rangée dans le garde-manger (pas le foin, pas les champignons). */
export const estSorteStock = (x: unknown): x is SorteStock =>
  (SORTES_STOCK as readonly unknown[]).includes(x);

/** Combien de cette sorte dans le garde-manger (0 si aucune). */
export function stockDe(ferme: Ferme, sorte: SorteStock): number {
  return ferme.stock[sorte] ?? 0;
}

/**
 * Places du garde-manger, toutes sortes confondues : le plus grand `places` des achats d'effet
 * `gardeManger` faits, sinon GARDE_MANGER.placesDepart.
 */
export function capaciteGardeManger(ferme: Ferme): number {
  let places: number = GARDE_MANGER.placesDepart;
  for (const a of ACHATS) {
    if (a.effet.genre === 'gardeManger' && ferme.achats.includes(a.id)) {
      places = Math.max(places, a.effet.places);
    }
  }
  return places;
}

/** La plus grande capacité possible (tous les agrandissements) : borne de chaque sorte relue. */
export function capaciteMaxPossible(): number {
  let places: number = GARDE_MANGER.placesDepart;
  for (const a of ACHATS)
    if (a.effet.genre === 'gardeManger') places = Math.max(places, a.effet.places);
  return places;
}

/** Places prises : la somme de toutes les sortes. */
export function placesUtilisees(ferme: Ferme): number {
  let n = 0;
  for (const s of SORTES_STOCK) n += stockDe(ferme, s);
  return n;
}

/** Places encore libres (0 si plein ou au-dessus). */
export function placesLibres(ferme: Ferme): number {
  return Math.max(0, capaciteGardeManger(ferme) - placesUtilisees(ferme));
}

/** Le stock avec `n` de plus (ou de moins) de cette sorte ; une sorte à 0 en sort. */
export function ajouterStock(stock: Stock, sorte: SorteStock, n: number): Stock {
  const v = (stock[sorte] ?? 0) + n;
  const res: Stock = { ...stock };
  if (v > 0) res[sorte] = v;
  else delete res[sorte];
  return res;
}

/** Le nom d'une sorte (garde-manger ou foin), en minuscules, pour les messages ({type}). */
export function nomSorte(sorte: SorteEnvie): string {
  const x =
    NOURRITURES.find((n) => n.id === sorte) ??
    LEGUMES.find((l) => l.id === sorte) ??
    FRUITS.find((f) => f.id === sorte);
  return x ? enPhrase(x.nom) : sorte;
}

/** Ce qu'une sorte rend à un cochon d'Inde qui la mange (satiété, bonheur), ou `undefined`. */
export function effetSorte(sorte: unknown): { rassasie: number; bonheur: number } | undefined {
  return (
    NOURRITURES.find((n) => n.id === sorte) ??
    LEGUMES.find((l) => l.id === sorte) ??
    FRUITS.find((f) => f.id === sorte)
  );
}

/**
 * Le conseil quand une sorte est à 0 (toucher un bouton grisé du menu) : où en trouver.
 * Granulés : « Achètes-en au garde-manger » ; fruit : « Cueille-en au verger » ; légume :
 * « Plante-en dans un pot ».
 */
export function conseilStockVide(sorte: SorteStock): Message {
  const cle =
    sorte === 'granules'
      ? 'panier.videGranules'
      : FRUITS.some((f) => f.id === sorte)
        ? 'panier.videFruit'
        : 'panier.vide';
  return message(cle, { type: nomSorte(sorte) });
}

/** Une sorte du garde-manger et son compteur (0 compris). */
export interface SorteEnStock {
  sorte: SorteStock;
  n: number;
}

/** Ce qu'on peut faire du bouton « Granulés » de la carte du garde-manger. */
export type EtatSacGranules =
  | { etat: 'disponible'; prix: number; quantite: number }
  /** Le sac offert du jour attend (il remplace le sac à acheter jusqu'à ce qu'on le prenne). */
  | { etat: 'offert'; quantite: number }
  /** Pas la place pour tout le sac (`libres` places). */
  | { etat: 'pasDePlace'; libres: number; offerts?: number }
  /** Il manque `manque` pièces. */
  | { etat: 'pasAssez'; manque: number };

/** La carte du garde-manger (rendu PLANT-3). */
export interface VueGardeManger {
  /** Toutes les sortes, dans l'ordre de SORTES_STOCK, 0 compris (l'interface grise). */
  sortes: SorteEnStock[];
  /** Places prises (« 26 / 40 places » : 26). */
  places: number;
  /** Capacité (« 26 / 40 places » : 40). */
  max: number;
  /** Champignons exotiques, à part (hors places). */
  champignons: number;
  /** Le bouton « Granulés ». */
  sac: EtatSacGranules;
  /** Le prochain agrandissement à proposer (bouton « Agrandir »), `null` s'il n'y en a plus. */
  agrandissement: AchatId | null;
}

/** Les sortes du garde-manger avec leur compteur, 0 compris, dans l'ordre de SORTES_STOCK. */
export function panier(ferme: Ferme): SorteEnStock[] {
  return SORTES_STOCK.map((sorte) => ({ sorte, n: stockDe(ferme, sorte) }));
}

/** Granulés offerts qui attendent aujourd'hui (jour de `ferme.majLe`) ; 0 : aucun, ou déjà pris. */
export function granulesOfferts(ferme: Ferme): number {
  let n = 0;
  for (const a of ACHATS) {
    if (a.effet.genre === 'gardeManger' && ferme.achats.includes(a.id)) {
      n = Math.max(n, a.effet.granulesParJour ?? 0);
    }
  }
  return ferme.granulesOffertsLe === jourDansFuseau(ferme.majLe, GARDE_MANGER.fuseau) ? 0 : n;
}

/**
 * L'état du bouton « Granulés » : le sac offert du jour d'abord (tant qu'il ne tient pas, « pas de
 * place » : on ne vend rien à sa place), puis un sac à acheter : place (rien ne se perd), puis pièces.
 */
export function etatSacGranules(ferme: Ferme): EtatSacGranules {
  const { quantite, prix } = GARDE_MANGER.sacGranules;
  const libres = placesLibres(ferme);
  const offerts = granulesOfferts(ferme);
  if (offerts > 0 && offerts <= libres) return { etat: 'offert', quantite: offerts };
  if (offerts > 0) return { etat: 'pasDePlace', libres, offerts };
  if (libres < quantite) return { etat: 'pasDePlace', libres };
  if (ferme.pieces < prix) return { etat: 'pasAssez', manque: prix - ferme.pieces };
  return { etat: 'disponible', prix, quantite };
}

/** Tout ce que montre la carte du garde-manger. */
export function gardeManger(ferme: Ferme): VueGardeManger {
  return {
    sortes: panier(ferme),
    places: placesUtilisees(ferme),
    max: capaciteGardeManger(ferme),
    champignons: ferme.champignons,
    sac: etatSacGranules(ferme),
    agrandissement: AGRANDISSEMENTS_GARDE_MANGER.find((a) => !ferme.achats.includes(a)) ?? null,
  };
}

/**
 * Achète un sac de granulés (GARDE_MANGER.sacGranules) : refusé sans rien payer s'il n'y a pas la
 * place pour tout le sac, ou s'il manque des pièces. Achat répétable, pas une amélioration (ni
 * quête « acheter », ni XP).
 */
export function acheterGranules(ferme: Ferme): Resultat {
  const e = etatSacGranules(ferme);
  if (e.etat === 'pasDePlace') {
    return { ok: false, ferme, message: message('gardeManger.pasDePlace', { n: e.libres }) };
  }
  if (e.etat === 'pasAssez') {
    return { ok: false, ferme, message: message('gardeManger.pasAssez', { n: e.manque }) };
  }
  const paye =
    e.etat === 'offert'
      ? { granulesOffertsLe: jourDansFuseau(ferme.majLe, GARDE_MANGER.fuseau) }
      : { pieces: ferme.pieces - e.prix };
  return {
    ok: true,
    ferme: {
      ...ferme,
      ...paye,
      stock: ajouterStock(ferme.stock, 'granules', e.quantite),
    },
    message: message('gardeManger.achete', { n: e.quantite }),
  };
}

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/**
 * Un stock relu : seulement des sortes connues, en entiers ≥ 1 (arrondis vers le bas), au plus
 * `capaciteMaxPossible()` chacune (aucune partie ne peut en avoir plus). Rien d'autre n'est retiré,
 * même au-dessus de la capacité de la ferme.
 */
export function lireStock(x: unknown): Stock {
  const lu = estObjet(x) ? x : {};
  const max = capaciteMaxPossible();
  const stock: Stock = {};
  for (const s of SORTES_STOCK) {
    const v = lu[s];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const n = Math.min(max, Math.floor(v));
    if (n > 0) stock[s] = n;
  }
  return stock;
}

/**
 * Le stock d'un joueur qui avait déjà une ferme avant le garde-manger : son ancien panier
 * (`recoltes`), plus GARDE_MANGER.cadeauMigration, sorte par sorte tant qu'il reste de la place
 * (rien n'est jamais retiré, même au-dessus de la capacité).
 */
export function stockMigre(ferme: Ferme, ancienPanier: unknown): Stock {
  let g: Ferme = { ...ferme, stock: lireStock(ancienPanier) };
  for (const s of SORTES_STOCK) {
    const cadeau = GARDE_MANGER.cadeauMigration[s] ?? 0;
    const n = Math.min(cadeau, placesLibres(g));
    if (n > 0) g = { ...g, stock: ajouterStock(g.stock, s, n) };
  }
  return g.stock;
}
