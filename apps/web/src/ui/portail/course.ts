import { JEUX, POINTS_CHAMPIONS, POINTS_METAL, type JeuId } from '@foliii/content';
import type { Avatar, LigneChampions } from '@foliii/protocol';

/** Un joueur du classement, tous jeux ensemble ou dans un seul. */
export interface Classe {
  pseudo: string;
  avatar: Avatar;
  moi: boolean;
  /** 1 = premier ; à égalité de points, même rang. */
  rang: number;
  points: number;
}

function pointsDe(jeu: JeuId, niveaux: LigneChampions['niveaux']): number {
  const points = (niveaux[jeu] ?? 0) * POINTS_CHAMPIONS[jeu];
  if (jeu !== 'metal') return points;
  const { facile, moyen, difficile } = POINTS_METAL;
  return (
    points +
    (niveaux.metalFacile ?? 0) * (facile - moyen) +
    (niveaux.metalDifficile ?? 0) * (difficile - moyen)
  );
}

/**
 * Compte les points de tous les jeux (ou du seul `jeu`) et range les joueurs, le premier en tête.
 * Un jeu inconnu est ignoré. Dans un seul jeu, on ne montre que ceux qui y ont des points, et moi.
 */
export function classerChampions(lignes: readonly LigneChampions[], jeu?: JeuId): Classe[] {
  const jeux = jeu ? [jeu] : JEUX.map(({ id }) => id);
  const joueurs = lignes
    .map(({ pseudo, avatar, moi, niveaux }) => ({
      pseudo,
      avatar,
      moi,
      points: jeux.reduce((n, id) => n + pointsDe(id, niveaux), 0),
    }))
    .filter((j) => !jeu || j.moi || j.points > 0)
    .sort((a, b) => b.points - a.points || a.pseudo.localeCompare(b.pseudo, 'fr'));
  return joueurs.map((j) => ({
    ...j,
    rang: joueurs.findIndex((x) => x.points === j.points) + 1,
  }));
}
