import { JoueurSchema, SessionSchema, type Joueur, type Session } from '@foliii/protocol';
import type { Ferme } from '@foliii/game-core';
import { CLE_SAUVEGARDE, type Stockage } from './sauvegarde';

/**
 * J4 : le compte du joueur sur cet appareil (session, joueur, révision de la ferme connue).
 * Sans compte, rien de tout ça n'existe : le jeu marche comme avant, ferme sur l'appareil.
 */
export const CLE_COMPTE = 'foliii.compte.v1';

/**
 * Copies de secours des fermes écartées lors d'une connexion (« Quelle ferme garder ? ») ou d'un
 * conflit (409 alors qu'une action attendait d'être envoyée) : seules ces deux occasions portent
 * de la progression qui n'est pas sur le serveur. Une simple relecture n'en fait jamais.
 *
 * Les `COPIES_SECOURS_MAX` dernières copies, chacune une ferme en JSON sous une clé numérotée :
 * `CLE_SECOURS_COMPTE` (la plus récente, même clé qu'avant), puis `….2`, `….3` (la plus
 * ancienne). Leurs heures de copie (ms), dans le même ordre, sous `CLE_SECOURS_COMPTE_DATES`
 * (liste JSON ; 0 si inconnue, ex. une copie d'avant cette liste). Rien ne s'efface autrement
 * qu'en poussant une 4e copie : la plus ancienne part.
 */
export const CLE_SECOURS_COMPTE = `${CLE_SAUVEGARDE}.secours-compte`;

/** Nombre de copies de secours gardées. */
export const COPIES_SECOURS_MAX = 3;

/** Clé de la copie n° `i` (0 : la plus récente). */
export const cleSecoursCompte = (i: number) =>
  i === 0 ? CLE_SECOURS_COMPTE : `${CLE_SECOURS_COMPTE}.${i + 1}`;

export const CLE_SECOURS_COMPTE_DATES = `${CLE_SECOURS_COMPTE}.dates`;

export interface CopieSecours {
  /** Heure de la copie (ms ; 0 si inconnue). */
  le: number;
  /** La ferme telle qu'elle était (JSON brut : relue avec `validerFerme` le jour où on la rend). */
  ferme: unknown;
}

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
  /**
   * Heure (ms) de l'entrée dans le compte : reste la même quand les jetons sont rafraîchis,
   * change à chaque nouvelle connexion. Absente d'un compte noté avant le 25 décembre 2026.
   */
  entree?: number;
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
      ...(typeof lu.entree === 'number' ? { entree: lu.entree } : {}),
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

/** Les copies de secours, la plus récente d'abord (les copies illisibles sont sautées). */
export function lireSecours(stockage: Stockage): CopieSecours[] {
  let dates: unknown;
  try {
    dates = JSON.parse(lireBrut(stockage, CLE_SECOURS_COMPTE_DATES) ?? '[]');
  } catch {
    dates = [];
  }
  const copies: CopieSecours[] = [];
  for (let i = 0; i < COPIES_SECOURS_MAX; i++) {
    const brut = lireBrut(stockage, cleSecoursCompte(i));
    if (!brut) continue;
    try {
      const ferme: unknown = JSON.parse(brut);
      const le = Array.isArray(dates) && typeof dates[i] === 'number' ? (dates[i] as number) : 0;
      if (ferme && typeof ferme === 'object') copies.push({ le, ferme });
    } catch {
      // Copie abîmée : sautée (jamais effacée ici).
    }
  }
  return copies;
}

/**
 * Garde une copie de secours de `ferme` avant qu'elle soit écartée (choix de ferme ou conflit).
 * Une ferme neuve n'est pas copiée (elle ne pousserait pas une copie précieuse dehors pour
 * rien) ; la même ferme que la dernière copie n'est pas recopiée. Les `COPIES_SECOURS_MAX`
 * dernières copies sont gardées. Rend vrai si la copie est (déjà) là.
 */
export function copierSecours(stockage: Stockage, ferme: Ferme, le: number): boolean {
  if (!aDeLaProgression(ferme)) return false;
  const json = JSON.stringify(ferme);
  if (lireBrut(stockage, CLE_SECOURS_COMPTE) === json) return true;
  const avant = lireSecours(stockage);
  const suivantes = [{ le, ferme: JSON.parse(json) as unknown }, ...avant].slice(
    0,
    COPIES_SECOURS_MAX,
  );
  try {
    // De la plus ancienne à la plus récente : une coupure en route ne perd que l'ancienne.
    for (let i = suivantes.length - 1; i >= 0; i--) {
      stockage.setItem(cleSecoursCompte(i), JSON.stringify(suivantes[i]!.ferme));
    }
    stockage.setItem(CLE_SECOURS_COMPTE_DATES, JSON.stringify(suivantes.map((c) => c.le)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Parcours automatiques (Playwright) : le compte est obligatoire pour jouer (décision de Fabio,
 * 12 décembre 2026), mais les parcours du jeu lui-même commencent directement à la ferme.
 * Cette clé, posée par `playwright.config.ts`, saute l'accueil et la connexion. Elle ne donne
 * accès à rien sur le serveur : sans session, la ferme reste sur l'appareil.
 */
export const CLE_ESSAI_SANS_COMPTE = 'foliii.essai.sans-compte';

export function essaiSansCompte(stockage: Stockage): boolean {
  return lireBrut(stockage, CLE_ESSAI_SANS_COMPTE) === '1';
}

/**
 * Parcours automatiques : cette clé, posée par `playwright.config.ts` comme la précédente, coupe
 * le tutoriel (premiers pas, proposition et cartes « Nouveau ! ») pour les parcours qui ne le
 * testent pas, avec ou sans compte. Le guide de Piquou reste ouvert. Elle ne donne accès à rien.
 */
export const CLE_ESSAI_SANS_TUTO = 'foliii.essai.sans-tuto';

export function essaiSansTuto(stockage: Stockage): boolean {
  return lireBrut(stockage, CLE_ESSAI_SANS_TUTO) === '1';
}

/**
 * Compte obligatoire : quand une session expire, la ferme du joueur reste sur l'appareil et la
 * page de connexion revient. On garde ici l'identifiant de ce joueur : s'il revient, rien ne
 * change ; si un autre joueur entre ou crée un compte, la ferme du premier part en copie de
 * secours et l'appareil repart d'une ferme neuve (jamais la ferme d'un autre dans son compte).
 */
export const CLE_DERNIER_JOUEUR = `${CLE_COMPTE}.dernier`;

export function lireDernierJoueur(stockage: Stockage): string | null {
  return lireBrut(stockage, CLE_DERNIER_JOUEUR) || null;
}

export function ecrireDernierJoueur(stockage: Stockage, id: string | null): void {
  try {
    if (id !== null) stockage.setItem(CLE_DERNIER_JOUEUR, id);
    else if (stockage.removeItem) stockage.removeItem(CLE_DERNIER_JOUEUR);
    else stockage.setItem(CLE_DERNIER_JOUEUR, '');
  } catch {
    // Rien de grave : sans cette clé, on retombe sur « Quelle ferme garder ? ».
  }
}
