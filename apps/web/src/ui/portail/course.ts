import { JEUX, POINTS_CHAMPIONS, POINTS_METAL, type JeuId } from '@foliii/content';
import type { LigneChampions } from '@foliii/protocol';

/** Un joueur dans la course : son rang, ses points par jeu (ordre de la page des jeux), son total. */
export interface Coureur {
  pseudo: string;
  moi: boolean;
  /** 1 = premier ; à égalité de points, même rang. */
  rang: number;
  points: { jeu: JeuId; points: number }[];
  total: number;
  /** Chemin parcouru, de 0 à 1 : le premier est au bout de la piste. */
  avance: number;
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

/** Compte les points et range les joueurs, le premier en tête. Un jeu inconnu est ignoré. */
export function courseDesChampions(lignes: readonly LigneChampions[]): Coureur[] {
  const joueurs = lignes
    .map(({ pseudo, moi, niveaux }) => {
      const points = JEUX.map(({ id }) => ({
        jeu: id,
        points: pointsDe(id, niveaux),
      }));
      return { pseudo, moi, points, total: points.reduce((n, p) => n + p.points, 0) };
    })
    .sort((a, b) => b.total - a.total || a.pseudo.localeCompare(b.pseudo, 'fr'));
  const max = joueurs[0]?.total ?? 0;
  return joueurs.map((j) => ({
    ...j,
    rang: joueurs.findIndex((x) => x.total === j.total) + 1,
    avance: max === 0 ? 0 : j.total / max,
  }));
}
