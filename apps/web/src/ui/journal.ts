import { NOUVEAUTES, TEXTES_COURRIER, TYPES, type IdNouveau } from '@foliii/content';
import type { Evenement } from '@foliii/game-core';
import type { Stockage } from './sauvegarde';
import { remplir } from './textes';

/*
 * Le petit journal de Piquou : ce qui s'est passé à la ferme (naissances, adoptions, pages du
 * carnet, nouveautés du guide), pour le « Quoi de neuf ? » de sa carte et la bulle à icône
 * au-dessus de Piquou. game-core ne garde pas d'historique : l'interface le tient, sur
 * l'appareil, par compte et par ferme (20 entrées au plus, chacune « vue » ou non).
 */

/** Préfixe de la clé du journal (suivie du joueur : un journal par compte sur l'appareil). */
export const CLE_JOURNAL = 'foliii.journal.v1';
/** Entrées gardées au plus (les plus anciennes partent). */
export const JOURNAL_MAX = 20;
/** Lignes montrées au plus dans « Quoi de neuf ? » (récompenses à prendre comprises). */
export const LIGNES_QUOI_DE_NEUF = 5;

export type EntreeJournal =
  | { genre: 'naissance'; nom: string; n: number; quand: number; vu: boolean }
  | { genre: 'adoption'; prenom: string; nom: string; pieces: number; quand: number; vu: boolean }
  | { genre: 'page'; type: string; quand: number; vu: boolean }
  | { genre: 'nouveaute'; id: IdNouveau; quand: number; vu: boolean };

/** Ce qu'on ajoute (le journal note l'heure et « pas vu »). */
export type NouvelleEntree = DistributiveOmit<EntreeJournal, 'quand' | 'vu'>;
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** Le journal d'une ferme (`ferme` : son `creeLe`, une autre ferme repart à vide). */
interface JournalStocke {
  ferme: number;
  entrees: EntreeJournal[];
}

/** La clé d'un compte (`null` : pas de compte, parcours d'essai). */
export function cleJournal(joueurId: string | null): string {
  return `${CLE_JOURNAL}.${joueurId ?? 'local'}`;
}

function estEntree(x: unknown): x is EntreeJournal {
  if (typeof x !== 'object' || x === null) return false;
  const e = x as Record<string, unknown>;
  if (typeof e.quand !== 'number' || typeof e.vu !== 'boolean') return false;
  switch (e.genre) {
    case 'naissance':
      return typeof e.nom === 'string' && typeof e.n === 'number';
    case 'adoption':
      return (
        typeof e.prenom === 'string' && typeof e.nom === 'string' && typeof e.pieces === 'number'
      );
    case 'page':
      return typeof e.type === 'string';
    case 'nouveaute':
      return NOUVEAUTES.some((c) => c.id === e.id);
    default:
      return false;
  }
}

/** Lit le journal de cette ferme (vide s'il manque, s'il est abîmé ou d'une autre ferme). */
export function lireJournal(stockage: Stockage, joueurId: string | null, ferme: number) {
  try {
    const lu: unknown = JSON.parse(stockage.getItem(cleJournal(joueurId)) ?? 'null');
    const j = lu as Partial<JournalStocke> | null;
    if (!j || j.ferme !== ferme || !Array.isArray(j.entrees)) return [];
    return j.entrees.filter(estEntree).slice(0, JOURNAL_MAX);
  } catch {
    return [];
  }
}

export function ecrireJournal(
  stockage: Stockage,
  joueurId: string | null,
  ferme: number,
  entrees: readonly EntreeJournal[],
) {
  try {
    const j: JournalStocke = { ferme, entrees: entrees.slice(0, JOURNAL_MAX) };
    stockage.setItem(cleJournal(joueurId), JSON.stringify(j));
  } catch {
    // Stockage refusé : le journal vit le temps de la partie, rien de grave.
  }
}

/** Ajoute des entrées en tête (la plus récente d'abord), 20 au plus. */
export function ajouterAuJournal(
  journal: readonly EntreeJournal[],
  nouvelles: readonly NouvelleEntree[],
  quand: number,
): EntreeJournal[] {
  if (nouvelles.length === 0) return [...journal];
  const ajout = nouvelles.map((e) => ({ ...e, quand, vu: false }) as EntreeJournal).reverse();
  return [...ajout, ...journal].slice(0, JOURNAL_MAX);
}

/** Toutes les entrées vues (la carte de Piquou a été ouverte). */
export function toutVu(journal: readonly EntreeJournal[]): EntreeJournal[] {
  return journal.every((e) => e.vu) ? [...journal] : journal.map((e) => ({ ...e, vu: true }));
}

/** Les entrées tirées des annonces de game-core (naissances et pages du carnet). */
export function entreesDesEvenements(evenements: readonly Evenement[]): NouvelleEntree[] {
  const entrees: NouvelleEntree[] = [];
  for (const e of evenements) {
    if (e.type === 'naissance') {
      const nom = e.message.valeurs.nom;
      entrees.push({
        genre: 'naissance',
        nom: typeof nom === 'string' ? nom : '',
        n: e.bebes.length,
      });
    } else if (e.type === 'nouvellePage') {
      // L'identifiant, pas le nom : le journal reste juste si le joueur change de langue.
      entrees.push({ genre: 'page', type: e.typeId });
    }
  }
  return entrees;
}

const TC = TEXTES_COURRIER.carte;

/** Le texte d'une ligne du journal (textes de packages/content). */
export function texteEntree(e: EntreeJournal): string {
  switch (e.genre) {
    case 'naissance':
      return e.n > 1 || e.nom === ''
        ? remplir(TC.naissancePlusieurs, { n: e.n })
        : remplir(TC.naissanceUn, { nom: e.nom });
    case 'adoption':
      return remplir(TC.adoption, { prenom: e.prenom, nom: e.nom });
    case 'page':
      return remplir(TC.page, { type: TYPES.find((x) => x.id === e.type)?.nom ?? e.type });
    case 'nouveaute':
      return remplir(TC.nouveaute, {
        titre: NOUVEAUTES.find((c) => c.id === e.id)?.titre ?? '',
      });
  }
}

/** L'icône de la bulle au-dessus de Piquou. */
export type IconeBulle = 'etoile' | 'bebe' | 'livre';

/**
 * Ce que montre la bulle au-dessus de Piquou, une seule icône par ordre de priorité : l'étoile
 * (une récompense de quête attend), le bébé (une naissance pas encore vue dans la carte), le
 * livre (une nouveauté du guide pas encore vue, ou une carte « Nouveau ! » qui attend). Rien
 * sinon.
 */
export function iconeBulle({
  recompense,
  journal,
  nouveauteDue,
}: {
  recompense: boolean;
  journal: readonly EntreeJournal[];
  nouveauteDue: boolean;
}): IconeBulle | null {
  if (recompense) return 'etoile';
  if (journal.some((e) => !e.vu && e.genre === 'naissance')) return 'bebe';
  if (nouveauteDue || journal.some((e) => !e.vu && e.genre === 'nouveaute')) return 'livre';
  return null;
}
