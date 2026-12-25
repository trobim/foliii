/**
 * Mini-défis de la naissance (J2). Chaque défi est autonome : il reçoit une graine et rend
 * réussi / raté par `onFini`. Il ne touche jamais à la ferme : la récompense est calculée par
 * game-core (tirerTaillePortee, tirage de rareté). Chiffres : MINI_DEFIS ; textes : TEXTES.
 *
 * Utilisation :
 *   <MiniDefi id={choisirMiniDefi(graine)} graine={graine} onFini={(r) => …} mouvementReduit={…} />
 */
export { MiniDefi, DUREE_MESSAGE_FIN, type PropsMiniDefi } from './MiniDefi';
export { choisirMiniDefi, type MiniDefiId } from './logique';
export { TME } from './textes';
export { Course, type PropsCourse } from './course/Course';
/** L'aventure du Mont Givre : pistes, approche, bon moment (voir aventure/Aventure.tsx). */
export { Aventure, type PropsAventure } from './aventure/Aventure';
export { niveauAventure } from './aventure/logique';
/** Les jeux des mondes d'après la Neige (Volcan…) : voir mondes.ts. */
export { JEUX_MONDES, type PropsAventureMonde, type PropsDefiHeros } from './mondes';

/**
 * Cache-cache avec Chocolat (direction A : la partie se joue dans la ferme 3D).
 *
 * Qui fait quoi :
 * - game-core : `cachettesCacheCache(ferme, graine)` → `PartieCacheCache` { cachettes, bonne }
 *   (cachettes et bottes de paille), puis à la fin l'action `{ type: 'cacheCache', trouvee }`
 *   qui calcule les pièces. Ce module ne touche jamais à la ferme.
 * - ici : `useCacheCache(partie, graine, onFini)` fait tourner la partie ; `CacheCacheHud` est
 *   la seule surcouche 2D (bandeau en haut, minuteur, carottes, fin).
 * - scène : lit `etat` et appelle `toucher(index)` quand on touche une cachette (index dans
 *   `partie.cachettes`).
 *
 * Contrat d'état (`EtatCacheCache`, temps en ms sur l'horloge de la partie `tempsMs`) :
 * - `phase` : 'demo' (CACHE_CACHE.dureeDemoMs) → 'recherche' → 'trouvee' | 'ratee'.
 *   Toucher pendant la démo ou après la fin : ignoré.
 * - `demo.parcours` : cachettes par où Chocolat court (un détour, puis la bonne en dernier) ;
 *   `demo.progression` de 0 à 1 ; `demo.compteARebours` : 3, 2, 1 pendant les
 *   CACHE_CACHE.compteAReboursMs dernières ms (null sinon). Pendant la dernière seconde
 *   (DUREE_FREMISSEMENT_MS), TOUTES les cachettes frémissent ensemble (dans `secousses`).
 * - `statuts[i]` : 'aFouiller' (pastille « ? » + contour doré) ou 'fouilleeVide' (pastille
 *   grise à croix, contour éteint) ; `statutDe(etat, i)`.
 * - Première partie (`premiere`) : `doigt` = cachette montrée par le doigt (jamais la bonne)
 *   pendant CACHE_CACHE.doigtPremierePartieMs au début de la recherche, sinon null ;
 *   `carotteGuidee` : après CACHE_CACHE.delaiCarotteGuideeMs sans trouver, la 1re carotte
 *   clignote et le bandeau dit `bandeaux.carotteGuidee`, jusqu'à une carotte touchée.
 * - `secousses` : [{ index, force: 'forte' | 'legere', jusqua }] en ce moment. Bonne en
 *   'legere' aux indices automatiques (CACHE_CACHE.indicesAutoMs), en 'forte' pendant une
 *   carotte ; mauvaise cachette touchée en 'legere' (tremble « vide »). `secousseDe(etat, i)`.
 * - `couic` : { index (= bonne), jusqua } pendant un indice automatique : bulle « Couic ! ».
 * - `vide` : { index, jusqua } dernière mauvaise cachette touchée : bulle « Personne ! ».
 * - `bout` : une carotte est en cours, on voit un petit bout de Chocolat dans la bonne.
 * - `fouillees` : mauvaises cachettes déjà touchées (à griser ; un nouveau toucher est ignoré).
 * - `restantMs` / `dureeRechercheMs`, `indicesRestants` / `indicesTotal`, `bonne`,
 *   `nbCachettes`.
 * - 'trouvee' : Chocolat jaillit de `bonne`. 'ratee' : elle sort toute seule en riant.
 *
 * Interface :
 *   const { etat, toucher, utiliserIndice } = useCacheCache(partie, graine, (trouvee) => …agir,
 *     { premiere: !nouveauVu(ferme, 'cacheCache') });
 * `premiere` (facultatif, faux par défaut) est lu au lancement de chaque partie (nouvelle
 * graine) : le changer en cours de partie ne la relance pas.
 *   <CacheCacheHud etat={etat} onCarotte={utiliserIndice} pieces={…} onRejouer={…}
 *     onFermer={…} mouvementReduit={…} />
 * « Rejouer » = nouvelle graine (et nouvelle partie game-core) : le hook relance tout, démo
 * comprise. `pieces` : pièces gagnées selon game-core (0 = plus de pièces aujourd'hui).
 */
export {
  avancerCacheCache,
  carottePossible,
  demarrerCacheCache,
  DUREE_FREMISSEMENT_MS,
  DUREE_VIDE_MS,
  secousseDe,
  statutDe,
  toucherCachette,
  utiliserCarotte,
  type BulleCacheCache,
  type DemoCacheCache,
  type EtatCacheCache,
  type ForceSecousse,
  type OptionsCacheCache,
  type PartieMinimale,
  type PhaseCacheCache,
  type ReglageCacheCache,
  type SecousseCacheCache,
  type StatutCachette,
} from './cacheCache';
export { useCacheCache, type CacheCacheEnCours } from './useCacheCache';
export { CacheCacheHud, type PropsCacheCacheHud } from './CacheCacheHud';
