import { CONSTRUCTIONS, type ConstructionId } from '@foliii/content';
import aireJeu from './images/construire-aireJeu.webp';
import cachetteFoin from './images/construire-cachetteFoin.webp';
import cachetteMaison from './images/construire-cachetteMaison.webp';
import enclos from './images/construire-enclos.webp';
import jouets from './images/construire-jouets.webp';
import solDoux from './images/construire-solDoux.webp';
import tunnel from './images/construire-tunnel.webp';

/** Vignettes des constructions (rendus Gemini choisis par Fabio, 256 px, fond transparent). */
export const VIGNETTES_CONSTRUCTION: Record<ConstructionId, string> = {
  cachetteMaison,
  cachetteFoin,
  jouets,
  tunnel,
  solDoux,
  aireJeu,
  enclos,
};

/** Vrai pour un achat (ou objet) qui est une construction de « + » → Construire. */
export function estConstruction(id: string): id is ConstructionId {
  return (CONSTRUCTIONS as readonly string[]).includes(id);
}
