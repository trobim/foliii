import { ACHATS, NIVEAUX } from '@foliii/content';
import type { Evenement } from './types';

/** Le niveau du joueur, lu dans son XP cumulée. */
export interface NiveauJoueur {
  /** 1 à NIVEAUX.length (5 en J3). */
  niveau: number;
  /** XP gagnée depuis le début de ce niveau. */
  xpDansNiveau: number;
  /** XP du niveau entier (de son début au suivant) ; `null` au dernier niveau. */
  xpPourSuivant: number | null;
}

/**
 * Niveau, XP dans le niveau et XP qu'il faut pour le niveau entier (barre d'XP de la carte de
 * Piquou). Ex. 0 → niveau 1 (0 / 75), 75 → niveau 2 (0 / 110), 850 → niveau 7 (dernier du contenu).
 */
export function niveauDe(xp: number): NiveauJoueur {
  const v = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let i = 0;
  while (i + 1 < NIVEAUX.length && v >= NIVEAUX[i + 1]!.xp) i += 1;
  const actuel = NIVEAUX[i]!;
  const suivant = NIVEAUX[i + 1];
  return {
    niveau: actuel.niveau,
    xpDansNiveau: v - actuel.xp,
    xpPourSuivant: suivant ? suivant.xp - actuel.xp : null,
  };
}

/** Un événement `niveauGagne` par niveau franchi entre deux XP (annoncé par Piquou). */
export function evenementsNiveau(xpAvant: number, xpApres: number): Evenement[] {
  const de = niveauDe(xpAvant).niveau;
  const a = niveauDe(xpApres).niveau;
  const evenements: Evenement[] = [];
  for (const n of NIVEAUX) {
    if (n.niveau <= de || n.niveau > a) continue;
    const achat = ACHATS.find((x) => x.id === n.debloque);
    const bientot = achat?.effet.genre === 'bientot';
    evenements.push({
      type: 'niveauGagne',
      niveau: n.niveau,
      debloque: n.debloque,
      message: {
        groupe: 'marche',
        cle: bientot ? 'niveaux.bientot' : 'niveaux.gagne',
        valeurs: { n: n.niveau, nom: achat?.nom ?? '' },
      },
    });
  }
  return evenements;
}
