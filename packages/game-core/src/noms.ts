import { NOMS_BEBES, REGLES_NOM } from '@foliii/content';
import { creerHasard } from './hasard';
import type { Ferme } from './types';

export type VerdictNom = 'ok' | 'nomInvalide' | 'nomReserve';

const pareil = (a: string) => a.normalize('NFC').toLocaleLowerCase('fr');

/** Nom proposé par le joueur, sans les espaces autour. */
export const nettoyerNom = (nom: string) => nom.trim().normalize('NFC');

/** Vérifie un nom selon REGLES_NOM (verdict = clé de TEXTES.reproduction, ou « ok »). */
export function validerNom(nom: string): VerdictNom {
  const n = nettoyerNom(nom);
  const longueur = [...n].length;
  if (longueur < REGLES_NOM.longueurMin || longueur > REGLES_NOM.longueurMax) return 'nomInvalide';
  if (!REGLES_NOM.motif.test(n)) return 'nomInvalide';
  if (REGLES_NOM.reserves.some((r) => pareil(r) === pareil(n))) return 'nomReserve';
  return 'ok';
}

/** Un nom de NOMS_BEBES pas encore porté dans la ferme (s'ils le sont tous, un nom au hasard). */
export function nomAuHasard(graine: number, ferme: Pick<Ferme, 'cochons'>): string {
  const pris = new Set(ferme.cochons.map((c) => pareil(c.nom)));
  const libres = NOMS_BEBES.filter((n) => !pris.has(pareil(n)));
  const liste = libres.length > 0 ? libres : NOMS_BEBES;
  const i = Math.floor(creerHasard(graine)() * liste.length);
  return liste[i] ?? liste[0] ?? '';
}
