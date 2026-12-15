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
