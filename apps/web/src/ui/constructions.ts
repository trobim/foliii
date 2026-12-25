import { CONSTRUCTIONS, type ConstructionId } from '@foliii/content';
import aireJeu from './images/construire-aireJeu.webp';
import cachetteFoin from './images/construire-cachetteFoin.webp';
import cachetteMaison from './images/construire-cachetteMaison.webp';
import jouets from './images/construire-jouets.webp';
import fontaine from './images/construire-fontaine.webp';
import grandeRoue from './images/construire-grandeRoue.webp';
import serre from './images/construire-serre.webp';
import solDoux from './images/construire-solDoux.webp';
import tunnel from './images/construire-tunnel.webp';

/**
 * Vignettes des constructions (256 px, fond transparent) : rendus Gemini choisis par Fabio, et pour
 * les grands objets une capture de leur modèle en code (`galerie.html?vue=objet&id=…`).
 */
export const VIGNETTES_CONSTRUCTION: Record<ConstructionId, string> = {
  cachetteMaison,
  cachetteFoin,
  jouets,
  tunnel,
  solDoux,
  aireJeu,
  fontaine,
  grandeRoue,
  serre,
};

/** Vrai pour un achat (ou objet) qui est une construction de « + » → Construire. */
export function estConstruction(id: string): id is ConstructionId {
  return (CONSTRUCTIONS as readonly string[]).includes(id);
}
