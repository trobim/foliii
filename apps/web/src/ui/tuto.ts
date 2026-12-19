import {
  GUIDE,
  NOMBRE_ETAPES_TUTO,
  NOUVEAUTES,
  TEXTES_TUTO,
  type CibleTuto,
  type CibleUiTuto,
  type EtapeTuto,
  type IdNouveau,
  type TuileGuide,
} from '@foliii/content';
import { nouveauVu, type Action, type Ferme } from '@foliii/game-core';
import type { NomRepere } from '../scene/reperesTuto';
import { remplir } from './textes';

/**
 * Le tutoriel côté interface : quelle consigne, quelle cible pour le doigt, selon l'étape (donnée
 * par game-core) et ce qui est ouvert à l'écran. Les règles (ce qui fait avancer une étape)
 * restent dans game-core ; ici, seulement ce qu'on montre.
 */

/** Ce que le doigt montre à l'écran. */
export type CibleEcran =
  { genre: 'scene'; nom: NomRepere } | { genre: 'ui'; id: CibleUiTuto } | { genre: 'geste' };

/** La cible du contenu, en cible d'écran. */
export function cibleEcran(c: CibleTuto | null): CibleEcran | null {
  if (!c) return null;
  if (c.genre === 'scene') return { genre: 'scene', nom: c.id };
  if (c.genre === 'ui') return { genre: 'ui', id: c.id };
  return { genre: 'geste' };
}

/** Ce qui est ouvert à l'écran (pour savoir si l'étape est à son 2e temps). */
export interface ContexteTutoUi {
  /** Id du cochon d'Inde dont la fiche est ouverte (null : aucune). */
  fiche: string | null;
  cabane: boolean;
  nid: boolean;
  /** Le « + » est ouvert. */
  plus: boolean;
  /** Le « + » a été ouvert pendant cette étape (achat : le doigt passe à la mangeoire). */
  plusDejaOuvert: boolean;
  /** Mode confier (villageois touché). */
  confier: boolean;
  /** La carte « Confier … ? » est ouverte. */
  confirmation: boolean;
  /** Un cochon d'Inde qu'on peut confier au villageois (pour le doigt), ou null. */
  cochonAConfier: string | null;
}

export const CONTEXTE_VIDE: ContexteTutoUi = {
  fiche: null,
  cabane: false,
  nid: false,
  plus: false,
  plusDejaOuvert: false,
  confier: false,
  confirmation: false,
  cochonAConfier: null,
};

/** Vrai si l'étape est à son 2e temps (sa `suite`) : la première cible a été touchée. */
export function enSuite(etape: EtapeTuto, ctx: ContexteTutoUi): boolean {
  if (!etape.suite) return false;
  switch (etape.id) {
    case 'nourrir':
    case 'boire':
      // La fiche du cochon d'Inde montré (sinon le doigt le montre encore).
      return etape.cible.genre === 'scene' ? ctx.fiche === etape.cible.id : ctx.fiche !== null;
    case 'nettoyer':
      return ctx.cabane;
    case 'nid':
      return ctx.nid;
    case 'carnet':
      return ctx.plus;
    case 'villageois':
      return ctx.confier || ctx.confirmation;
    case 'achat':
      return ctx.plus || ctx.plusDejaOuvert;
    default:
      return false;
  }
}

export interface VueTuto {
  /** Texte du bandeau. */
  consigne: string;
  /** Ce que le doigt montre (null : pas de doigt ni de voile). */
  cible: CibleEcran | null;
  /** Compteur « n/8 ». */
  compteur: string;
  /** L'étape attend (personne n'a faim, pas encore de bébé…) : texte d'attente, sans doigt. */
  attente: boolean;
}

/** Ce que le bandeau et le doigt montrent pour cette étape. */
export function vueTuto(etape: EtapeTuto, enAttente: boolean, ctx: ContexteTutoUi): VueTuto {
  const compteur = remplir(TEXTES_TUTO.bandeau.compteur, {
    n: etape.numero,
    total: NOMBRE_ETAPES_TUTO,
  });
  if (enAttente && etape.attente) {
    return { consigne: etape.attente, cible: null, compteur, attente: true };
  }
  if (enSuite(etape, ctx) && etape.suite) {
    let cible = cibleEcran(etape.suite.cible);
    // Villageois : on touche d'abord un cochon d'Inde à confier, puis « Oui » sur la carte.
    if (etape.id === 'villageois' && !ctx.confirmation) {
      cible = ctx.cochonAConfier ? { genre: 'scene', nom: `cochon:${ctx.cochonAConfier}` } : null;
    }
    // Achat : le « + » encore ouvert cache la scène derrière l'éventail : on le montre d'abord fermé.
    return { consigne: etape.suite.consigne, cible, compteur, attente: false };
  }
  return { consigne: etape.consigne, cible: cibleEcran(etape.cible), compteur, attente: false };
}

/** Le coin qui reste affiché pendant les premiers pas (le reste est effacé), ou null. */
export function coinGarde(etape: EtapeTuto): 'plus' | null {
  const cibles = [etape.cible, etape.suite?.cible];
  return cibles.some((c) => c?.genre === 'ui' && (c.id === 'plus' || c.id === 'carnet'))
    ? 'plus'
    : null;
}

/** La carte « Nouveau ! » d'un id. */
export function carteNouveau(id: IdNouveau) {
  const c = NOUVEAUTES.find((x) => x.id === id);
  if (!c) throw new Error(`Carte « Nouveau ! » inconnue : ${id}`);
  return c;
}

/** Tuile du guide verrouillée (niveau pas atteint). */
export const tuileVerrouillee = (t: TuileGuide, niveau: number): boolean => niveau < t.niveau;

export { GUIDE };

/**
 * Typographie française : une espace insécable avant « ? ! : ; » (le signe ne part jamais seul
 * à la ligne), et un trait d'union insécable (« cache-cache » ne se coupe pas).
 */
export const typo = (texte: string): string =>
  texte.replace(/ ([?!:;»])/g, '\u00a0$1').replaceAll('-', '\u2011');

/** Une carte « Nouveau ! » ouverte ; `avantJeu` : carte de règles avant la 1re partie. */
export interface CarteNouveauOuverte {
  id: IdNouveau;
  avantJeu: boolean;
}

/** Ce qui suit la fermeture d'une carte « Nouveau ! ». */
export type SuiteNouveau =
  | { genre: 'rien' }
  | { genre: 'cacheCache'; premiere: boolean }
  | { genre: 'course' }
  | { genre: 'doigt'; cible: CibleEcran };

/**
 * Ferme une carte « Nouveau ! » (`parBouton` : son bouton d'un mot, sinon la croix).
 * - Carte de règles avant la 1re partie de cache-cache, fermée par la croix : la partie n'est pas
 *   lancée et la carte n'est PAS marquée vue (elle reviendra au prochain « Jouer »).
 * - Sinon `tutoVu` part (sans message à l'écran). `premiere` (première partie guidée) est lu
 *   AVANT l'envoi de `tutoVu` : la partie lancée juste après reste guidée.
 * - Bouton « Jouer » du cache-cache (si Chocolat peut jouer) ou de la course : le jeu se lance.
 *   Sinon le doigt montre l'objet de la carte quelques secondes (s'il y en a un).
 */
export function fermerCarteNouveau(
  ferme: Ferme,
  carte: CarteNouveauOuverte,
  parBouton: boolean,
  faire: (action: Action) => unknown,
  peutJouerCacheCache: boolean,
): SuiteNouveau {
  if (carte.avantJeu && !parBouton) return { genre: 'rien' };
  const premiere = !nouveauVu(ferme, 'cacheCache');
  faire({ type: 'tutoVu', id: carte.id });
  if (parBouton && carte.id === 'cacheCache' && peutJouerCacheCache) {
    return { genre: 'cacheCache', premiere };
  }
  if (parBouton && carte.id === 'course') return { genre: 'course' };
  const cible = cibleEcran(carteNouveau(carte.id).cible);
  return cible ? { genre: 'doigt', cible } : { genre: 'rien' };
}

/**
 * « Jouer » dans la fiche de Chocolat (ou « Rejouer ») : la carte de règles d'abord tant qu'elle
 * n'a pas été vue, sinon la partie (pas guidée). Tuto coupé (parcours automatiques) : la partie.
 */
export function lancementCacheCache(
  ferme: Ferme,
  sansTuto: boolean,
): { genre: 'carte' } | { genre: 'partie'; premiere: false } {
  return !sansTuto && !nouveauVu(ferme, 'cacheCache')
    ? { genre: 'carte' }
    : { genre: 'partie', premiere: false };
}

/** Ouvrir le carnet pendant l'étape « carnet » la termine (`tutoSuivant`). */
export const actionOuvertureCarnet = (ferme: Ferme): Action | null =>
  ferme.tuto?.etape === 'carnet' ? { type: 'tutoSuivant' } : null;
