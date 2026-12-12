import { creerFerme, migrerFerme, nouvelleVisite, type Ferme } from '@foliii/game-core';
import { FermeSchema } from '@foliii/protocol';

/**
 * Clé de la sauvegarde locale (contrat d'écran J1). Gardée depuis : une ferme plus ancienne (v1 à
 * v4) qui s'y trouve est migrée à la lecture (`migrerFerme`, jusqu’à la v6 (placement libre)), puis
 * réécrite dans la dernière version à la première sauvegarde.
 */
export const CLE_SAUVEGARDE = 'foliii.ferme.v1';

/** Copie d'une sauvegarde illisible, gardée avant de la remplacer par une ferme neuve. */
export const CLE_SECOURS = `${CLE_SAUVEGARDE}.secours`;

/** Le duo de départ, toujours présent (les bébés vont et viennent). */
const COCHONS_OBLIGATOIRES = ['popcorn', 'chocolat'];

/** Ce dont la sauvegarde a besoin : `localStorage` ou un faux stockage pour les tests. */
export interface Stockage {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
  /** Facultatif (J4 : « Sortir » efface la session) ; sinon la clé reçoit une valeur vide. */
  removeItem?(cle: string): void;
}

/** Stockage en mémoire, quand le navigateur refuse `localStorage` (navigation privée). */
export function stockageEnMemoire(): Stockage {
  const valeurs = new Map<string, string>();
  return {
    getItem: (cle) => valeurs.get(cle) ?? null,
    setItem: (cle, valeur) => {
      valeurs.set(cle, valeur);
    },
    removeItem: (cle) => {
      valeurs.delete(cle);
    },
  };
}

export function stockageNavigateur(): Stockage {
  try {
    const s = window.localStorage;
    if (s) return s;
  } catch {
    // Accès refusé : on joue quand même, sans sauvegarde durable.
  }
  return stockageEnMemoire();
}

/**
 * Décode une sauvegarde (toute version connue) en ferme de la dernière version ; `null` si illisible, abîmée, hors schéma ou
 * sans Popcorn et Chocolat.
 */
export function decoderFerme(brut: string | null): Ferme | null {
  if (brut === null) return null;
  try {
    return validerFerme(JSON.parse(brut));
  } catch {
    return null;
  }
}

/**
 * Une ferme reçue (sauvegarde décodée, ferme du serveur) en ferme de la dernière version ;
 * `null` si hors schéma ou sans Popcorn et Chocolat.
 */
export function validerFerme(donnees: unknown): Ferme | null {
  try {
    const ferme = migrerFerme(donnees);
    if (!ferme || !FermeSchema.safeParse(ferme).success) return null;
    const ids = new Set(ferme.cochons.map((c) => c.id));
    if (ids.size !== ferme.cochons.length) return null;
    if (!COCHONS_OBLIGATOIRES.every((id) => ids.has(id))) return null;
    return ferme;
  } catch {
    return null;
  }
}

function lireBrut(stockage: Stockage, cle: string): string | null {
  try {
    return stockage.getItem(cle);
  } catch {
    return null;
  }
}

/** Relit la ferme sauvegardée ; `null` si absente ou illisible. */
export function lireFerme(stockage: Stockage): Ferme | null {
  return decoderFerme(lireBrut(stockage, CLE_SAUVEGARDE));
}

/**
 * Ouvre la ferme au chargement : la sauvegarde comptée comme une nouvelle visite,
 * ou une ferme neuve. N'écrit rien (sûr à appeler deux fois) : voir `ecrireFerme`.
 */
export function ouvrirFerme(stockage: Stockage, maintenant: number): Ferme {
  const lue = lireFerme(stockage);
  return lue ? nouvelleVisite(lue, maintenant) : creerFerme(maintenant);
}

/** La ferme lue (autre onglet) si elle est plus récente que la nôtre, sinon la nôtre. */
export function laPlusRecente(notre: Ferme, lue: Ferme | null): Ferme {
  return lue && lue.majLe > notre.majLe ? lue : notre;
}

/**
 * Sauvegarde la ferme et rend celle à garder.
 * - Si un autre onglet a écrit une ferme plus récente, on ne l'écrase pas : on la rend.
 * - Une sauvegarde illisible est d'abord copiée sous `CLE_SECOURS`.
 * Une erreur (stockage plein, refusé) ne casse jamais le jeu.
 */
export function ecrireFerme(stockage: Stockage, ferme: Ferme): Ferme {
  const brut = lireBrut(stockage, CLE_SAUVEGARDE);
  const lue = decoderFerme(brut);
  const gardee = laPlusRecente(ferme, lue);
  if (gardee !== ferme) return gardee;
  try {
    // Ne remplace jamais une copie de secours déjà faite.
    if (brut !== null && lue === null && lireBrut(stockage, CLE_SECOURS) === null) {
      stockage.setItem(CLE_SECOURS, brut);
    }
    stockage.setItem(CLE_SAUVEGARDE, JSON.stringify(ferme));
  } catch {
    // Tant pis : le jeu continue.
  }
  return ferme;
}

/**
 * J4 : la ferme du compte remplace celle de l'appareil. Écrite de force (sans `laPlusRecente`) :
 * c'est le serveur qui fait foi. La synchro lui donne déjà un `majLe` plus récent que la ferme
 * sauvegardée (`fermeAdoptee`), pour que le tic suivant et les autres onglets la gardent.
 */
export function ecrireFermeForcee(stockage: Stockage, ferme: Ferme): void {
  try {
    stockage.setItem(CLE_SAUVEGARDE, JSON.stringify(ferme));
  } catch {
    // Tant pis : le jeu continue avec la ferme en mémoire.
  }
}
