import { JoueurSchema, SessionSchema, type Joueur, type Session } from '@foliii/protocol';
import type { Ferme } from '@foliii/game-core';
import { CLE_SAUVEGARDE, type Stockage } from './sauvegarde';

/**
 * J4 : le compte du joueur sur cet appareil (session, joueur, révision de la ferme connue).
 * Sans compte, rien de tout ça n'existe : le jeu marche comme avant, ferme sur l'appareil.
 */
export const CLE_COMPTE = 'foliii.compte.v1';

/**
 * Copie de secours de la ferme remplacée lors d'une connexion ou d'un conflit (l'autre ferme
 * n'est jamais effacée). Une seule copie : la plus récente, réécrite seulement si elle change.
 */
export const CLE_SECOURS_COMPTE = `${CLE_SAUVEGARDE}.secours-compte`;

export interface CompteLocal {
  session: Session;
  joueur: Joueur;
  /**
   * Dernière révision de la ferme du serveur que cet appareil connaît. `null` : connecté mais
   * pas encore rattaché (choix de ferme en attente) ; rien n'est envoyé tant qu'elle est nulle.
   */
  revision: number | null;
  /** Une action du joueur n'a pas encore été envoyée (survit à un rechargement). */
  enAttente: boolean;
}

function lireBrut(stockage: Stockage, cle: string): string | null {
  try {
    return stockage.getItem(cle);
  } catch {
    return null;
  }
}

/** Relit le compte de l'appareil ; `null` sans compte ou si la valeur est abîmée. */
export function lireCompte(stockage: Stockage): CompteLocal | null {
  const brut = lireBrut(stockage, CLE_COMPTE);
  if (!brut) return null;
  try {
    const lu = JSON.parse(brut) as Record<string, unknown>;
    const session = SessionSchema.safeParse(lu.session);
    const joueur = JoueurSchema.safeParse(lu.joueur);
    if (!session.success || !joueur.success) return null;
    const r = lu.revision;
    const revision = typeof r === 'number' && Number.isInteger(r) && r >= 0 ? r : null;
    return {
      session: session.data,
      joueur: joueur.data,
      revision,
      enAttente: lu.enAttente === true,
    };
  } catch {
    return null;
  }
}

export function ecrireCompte(stockage: Stockage, compte: CompteLocal): void {
  try {
    stockage.setItem(CLE_COMPTE, JSON.stringify(compte));
  } catch {
    // Stockage refusé : le compte vaut pour cette partie seulement.
  }
}

/** « Sortir » : la session est effacée, la ferme de l'appareil reste. */
export function effacerCompte(stockage: Stockage): void {
  try {
    if (stockage.removeItem) stockage.removeItem(CLE_COMPTE);
    else stockage.setItem(CLE_COMPTE, '');
  } catch {
    // Rien de grave : une valeur illisible vaut « pas de compte ».
  }
}

/**
 * La ferme a-t-elle de la progression (le joueur y a fait quelque chose) ? Une ferme « neuve »
 * (le duo de départ, rien de gagné ni d'acheté) ne mérite pas la question « Quelle ferme
 * garder ? » : on prend celle du compte.
 */
export function aDeLaProgression(ferme: Ferme): boolean {
  return (
    ferme.pieces > 0 ||
    ferme.xp > 0 ||
    ferme.cochons.length > 2 ||
    ferme.achats.length > 0 ||
    ferme.voyages.length > 0 ||
    ferme.carnet.recettes.length > 0 ||
    ferme.prochainId > 1 ||
    ferme.quete.index > 0 ||
    ferme.quete.progres > 0 ||
    ferme.nid.etat !== 'vide'
  );
}

/**
 * Garde une copie de secours de `ferme` avant qu'elle soit remplacée. Une ferme neuve n'est pas
 * copiée (elle n'écraserait pas une copie précieuse pour rien) ; la copie n'est réécrite que si
 * elle change. Rend vrai si la copie est (déjà) là.
 */
export function copierSecours(stockage: Stockage, ferme: Ferme): boolean {
  if (!aDeLaProgression(ferme)) return false;
  const json = JSON.stringify(ferme);
  try {
    if (stockage.getItem(CLE_SECOURS_COMPTE) !== json) stockage.setItem(CLE_SECOURS_COMPTE, json);
    return true;
  } catch {
    return false;
  }
}
