import { JEUX, type JeuId } from '@foliii/content';
import { NIVEAUX_METAL, type LigneChampions } from '@foliii/protocol';
import type { Stockage } from '../sauvegarde';

/** Le niveau où l'on en est dans chaque jeu ; absent : rien de gagné encore, pas de pastille. */
export type Niveaux = Partial<Record<JeuId, number>>;

/** Les niveaux gagnés deviennent le niveau où l'on joue ; Popcorn Metal a un dernier niveau. */
export function niveauxDe(gagnes: LigneChampions['niveaux']): Niveaux {
  const niveaux: Niveaux = {};
  for (const { id } of JEUX) {
    const n = gagnes[id] ?? 0;
    if (n > 0) niveaux[id] = id === 'metal' ? Math.min(n + 1, NIVEAUX_METAL.length) : n + 1;
  }
  return niveaux;
}

/** Ceux de la dernière visite servent sans réseau. Une clé par joueur : la tablette se partage. */
const cle = (joueurId: string) => `foliii.niveaux.v1.${joueurId}`;

export function lireNiveaux(stockage: Stockage, joueurId: string): Niveaux {
  try {
    return Object(JSON.parse(stockage.getItem(cle(joueurId)) ?? '{}')) as Niveaux;
  } catch {
    return {};
  }
}
export function garderNiveaux(stockage: Stockage, joueurId: string, niveaux: Niveaux): void {
  try {
    stockage.setItem(cle(joueurId), JSON.stringify(niveaux));
  } catch {
    // Stockage refusé : pas de pastilles sans réseau, rien d'autre ne manque.
  }
}

// --- La bannière des défis -----------------------------------------------------------------------

/** L'heure du défi le plus récent quand le joueur a fermé la bannière ; -1 : jamais fermée. */
const cleBanniere = (joueurId: string) => `foliii.defis-fermes.v1.${joueurId}`;

export function banniereFermee(stockage: Stockage, joueurId: string): number {
  try {
    const lu: unknown = JSON.parse(stockage.getItem(cleBanniere(joueurId)) ?? '-1');
    return typeof lu === 'number' ? lu : -1;
  } catch {
    return -1;
  }
}
export function fermerBanniere(stockage: Stockage, joueurId: string, depuis: number): void {
  try {
    stockage.setItem(cleBanniere(joueurId), JSON.stringify(depuis));
  } catch {
    // Stockage refusé : elle reviendra à la prochaine visite.
  }
}

// --- « Nouveau ! » --------------------------------------------------------------------------------

/** Les nouveautés déjà vues sur cet appareil, jeu par jeu : leur mot (`Jeu.nouveau`). */
const CLE_NOUVEAU = 'foliii.nouveau-vu.v1';

export function nouveautesVues(stockage: Stockage): Record<string, unknown> {
  try {
    return Object(JSON.parse(stockage.getItem(CLE_NOUVEAU) ?? '{}')) as Record<string, unknown>;
  } catch {
    return {};
  }
}
export function noterNouveauteVue(stockage: Stockage, jeu: JeuId, mot: string): void {
  try {
    stockage.setItem(CLE_NOUVEAU, JSON.stringify({ ...nouveautesVues(stockage), [jeu]: mot }));
  } catch {
    // Stockage refusé : le bandeau reste, sans gêner.
  }
}
