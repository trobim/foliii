import type { Avatar } from '@foliii/protocol';

export interface Rang {
  rang: number;
  pseudo: string;
  avatar: Avatar;
  moi: boolean;
  points: number;
}

/**
 * Un classement entre amis, du plus de points au moins ; à égalité, le même rang. Qui n'a rien n'y
 * est pas : on ne montre pas un zéro à un enfant.
 */
export function classer<L extends { pseudo: string; avatar: Avatar; moi: boolean }>(
  lignes: readonly L[],
  points: (ligne: L) => number,
): Rang[] {
  const joueurs = lignes
    .map((l) => ({ pseudo: l.pseudo, avatar: l.avatar, moi: l.moi, points: points(l) }))
    .filter((j) => j.points > 0)
    .sort((a, b) => b.points - a.points || a.pseudo.localeCompare(b.pseudo, 'fr'));
  return joueurs.map((j) => ({
    ...j,
    rang: 1 + joueurs.filter((x) => x.points > j.points).length,
  }));
}
