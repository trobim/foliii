import { NOURRITURES, TEMPS, type NourritureId } from '@foliii/content';

export interface Cochon {
  id: string;
  nom: string;
  /** 0 = affamé, 100 = rassasié. */
  faim: number;
  /** 0 = triste, 100 = très heureux. */
  bonheur: number;
  /** Heure de la dernière mise à jour, en millisecondes. */
  majLe: number;
}

const HEURE = 3_600_000;
const borne = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Fait avancer un cochon d'Inde de sa dernière mise à jour jusqu'à `maintenant`.
 * Le temps écoulé est plafonné (TEMPS.plafondHeures).
 */
export function avancer(cochon: Cochon, maintenant: number): Cochon {
  const ecoule = Math.max(0, maintenant - cochon.majLe);
  const heures = Math.min(ecoule / HEURE, TEMPS.plafondHeures);
  const faim = borne(cochon.faim - heures * TEMPS.faimParHeure);
  const bonheur = faim < TEMPS.seuilFaim ? borne(cochon.bonheur - heures * 2) : cochon.bonheur;
  return { ...cochon, faim, bonheur, majLe: Math.max(cochon.majLe, maintenant) };
}

/** Donne à manger. Avance d'abord le temps, puis applique la nourriture. */
export function nourrir(cochon: Cochon, nourriture: NourritureId, maintenant: number): Cochon {
  const n = NOURRITURES.find((x) => x.id === nourriture);
  if (!n) throw new Error(`Nourriture inconnue : ${nourriture}`);
  const c = avancer(cochon, maintenant);
  return { ...c, faim: borne(c.faim + n.rassasie), bonheur: borne(c.bonheur + n.bonheur) };
}

/** Satisfaction globale (0 à 100) : bien nourri et heureux. */
export function satisfaction(cochon: Cochon): number {
  return Math.round((cochon.faim + cochon.bonheur) / 2);
}
