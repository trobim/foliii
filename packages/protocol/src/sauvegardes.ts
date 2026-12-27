import { SAUVEGARDE_CANNON } from './cannon';
import { SAUVEGARDE_GUARD } from './guard';
import { SAUVEGARDE_ETOILES, type Sauvegarde } from './jeu';

/**
 * Les jeux dont l'API garde la progression et le classement par le chemin commun. Popcorn Farm,
 * Metal, Pop et Machine ont encore le leur.
 */
export const SAUVEGARDES = {
  guard: SAUVEGARDE_GUARD,
  tricycle: SAUVEGARDE_ETOILES,
  steam: SAUVEGARDE_ETOILES,
  cannon: SAUVEGARDE_CANNON,
} satisfies Record<string, Sauvegarde<unknown>>;
export type JeuGarde = keyof typeof SAUVEGARDES;
export const JEUX_GARDES = Object.keys(SAUVEGARDES) as readonly JeuGarde[];
