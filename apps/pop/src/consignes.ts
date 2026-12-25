import type { Stockage } from '@foliii/navigateur/compte';
import type { Mission } from './regles';

const cle = (joueur: string) => `popcorn-pop.missions.${joueur}`;

/**
 * Vrai la première fois que ce joueur rencontre cette mission sur cet appareil, quel que soit son
 * niveau : la consigne se lit une fois, pas à chaque nouvel essai.
 */
export function aExpliquer(s: Stockage, joueur: string | null, mission: Mission): boolean {
  const vues = (s.getItem(cle(joueur ?? 'appareil')) ?? '').split(',');
  if (vues.includes(mission)) return false;
  try {
    s.setItem(cle(joueur ?? 'appareil'), [...vues.filter(Boolean), mission].join(','));
  } catch {
    // Plus de place : la consigne reviendra, rien de grave.
  }
  return true;
}
