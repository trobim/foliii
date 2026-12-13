import { satisfaction, type Cochon, type Ferme } from '@foliii/game-core';
import { borner } from './Jauge';

/**
 * Valeur de la petite barre au-dessus d'un cochon d'Inde : sa santé globale, ou son besoin le
 * plus bas s'il est plus bas encore (demande de Fabio, 13 décembre 2026 : un bonheur trop bas
 * doit aussi se voir dans la scène). La barre se montre et se colore alors comme le « ! » de la
 * fiche (Jauge, seuil SOINS.humeur.content) : faim, soif ou bonheur bas suffit.
 */
export function santeBarre(cochon: Cochon, ferme: Ferme): number {
  return Math.min(
    satisfaction(cochon, ferme),
    // Arrondis comme la fiche (borner) : la barre et le « ! » s'allument ensemble.
    borner(cochon.satiete),
    borner(cochon.hydratation),
    borner(cochon.bonheur),
  );
}
