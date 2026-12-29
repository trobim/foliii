/**
 * Les 5 allures du garde-manger, de l'abreuvoir et de la mangeoire (28 décembre 2026), achetées en
 * touchant l'objet. Un bonus de temps est fixé au départ (graine plantée, bébé né) : améliorer,
 * ranger ou vendre l'objet ensuite ne fait jamais reculer ce qui pousse ou grandit déjà.
 */
import {
  ACHATS,
  AGRANDISSEMENTS_GARDE_MANGER,
  AMELIORATIONS,
  REPRODUCTION,
  type AchatId,
  type AmeliorableId,
  type EffetAchat,
} from '@foliii/content';
import { achatsInstalles } from './placement';
import type { Ferme } from './types';

/** Combien d'allures a chacun de ces objets. */
export const ALLURES_MAX = 5;

/** Les améliorations de cet objet, dans l'ordre (aucune s'il ne s'améliore pas). */
export const ameliorationsDe = (objet: string): readonly AchatId[] =>
  Object.hasOwn(AMELIORATIONS, objet) ? AMELIORATIONS[objet as AmeliorableId] : [];

/** L'allure de l'objet, de 1 (à la main, ou le petit buffet) à ALLURES_MAX. */
export function allureObjet(ferme: Ferme, objet: AmeliorableId | 'gardeManger'): number {
  const suite: readonly AchatId[] =
    objet === 'gardeManger' ? AGRANDISSEMENTS_GARDE_MANGER : [objet, ...AMELIORATIONS[objet]];
  const manque = suite.findIndex((a) => !ferme.achats.includes(a));
  return 1 + (manque === -1 ? suite.length : manque);
}

/** La prochaine amélioration de cet objet, ou `null` quand il a tout. */
export const prochaineAmelioration = (ferme: Ferme, objet: AmeliorableId): AchatId | null =>
  AMELIORATIONS[objet].find((a) => !ferme.achats.includes(a)) ?? null;

/** Les effets de la suite d'un objet posé dans la ferme (rangé, il ne donne rien). */
function effets(ferme: Ferme, objet: AmeliorableId): EffetAchat[] {
  if (!achatsInstalles(ferme).includes(objet)) return [];
  const faites = AMELIORATIONS[objet].slice(0, Math.max(0, allureObjet(ferme, objet) - 2));
  return ACHATS.filter((a) => (faites as readonly AchatId[]).includes(a.id)).map((a) => a.effet);
}

/** De combien (en %) l'abreuvoir raccourcit la pousse des légumes plantés maintenant. */
export function pousseEnMoins(ferme: Ferme): number {
  return Math.max(
    0,
    ...effets(ferme, 'abreuvoir').map((e) => (e.genre === 'pousseRapide' ? e.pourcent : 0)),
  );
}

/** En combien de minutes un bébé né maintenant devient grand. */
export function minutesPourGrandir(ferme: Ferme): number {
  return Math.min(
    REPRODUCTION.adulteMinutes,
    ...effets(ferme, 'mangeoire').map((e) =>
      e.genre === 'croissanceRapide' ? e.minutes : REPRODUCTION.adulteMinutes,
    ),
  );
}
