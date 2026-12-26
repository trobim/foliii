import type { JeuFerme } from '@foliii/protocol';

/**
 * Les jeux que l'admin a fermés à ce joueur. La page des jeux le demande au serveur et le note sur
 * l'appareil ; chaque jeu le relit avant de s'ouvrir (une adresse gardée, un retour en arrière) et
 * renvoie à la page des jeux, qui redemande. Une partie déjà commencée continue.
 */
const CLE_FERMES = 'foliii.jeux-fermes.v1';
/** Le compte de l'appareil (voir compte.ts, sans le charger : ce code passe avant tout le jeu). */
const CLE_COMPTE = 'foliii.compte.v1';

type Stockage = Pick<Storage, 'getItem' | 'setItem'>;
/** `pause` : tout le compte est en pause. */
export type JeuxFermes = Readonly<Record<string, JeuFerme | 'pause'>>;

export const compteEnPause = (fermes: JeuxFermes) => Object.values(fermes).includes('pause');

export function garderFermes(stockage: Stockage, joueurId: string, fermes: JeuxFermes): void {
  try {
    stockage.setItem(CLE_FERMES, JSON.stringify({ joueurId, fermes }));
  } catch {
    // Stockage refusé : la page des jeux sait quand même quoi montrer.
  }
}

export function lireFermes(stockage: Stockage, joueurId: string): JeuxFermes {
  try {
    const note = JSON.parse(stockage.getItem(CLE_FERMES) ?? 'null') as {
      joueurId?: unknown;
      fermes?: JeuxFermes;
    } | null;
    return note?.joueurId === joueurId ? (note.fermes ?? {}) : {};
  } catch {
    return {};
  }
}

/** À appeler avant d'ouvrir le jeu. Vrai : il est fermé, la page des jeux prend sa place. */
export function renvoyerSiFerme(jeu: string): boolean {
  try {
    const compte = JSON.parse(localStorage.getItem(CLE_COMPTE) ?? 'null') as {
      joueur?: { id?: unknown };
    } | null;
    const joueurId = compte?.joueur?.id;
    if (typeof joueurId !== 'string' || !lireFermes(localStorage, joueurId)[jeu]) return false;
  } catch {
    return false;
  }
  location.replace('/');
  return true;
}
