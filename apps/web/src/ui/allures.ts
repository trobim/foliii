import { ACHATS, type AchatId, type AmeliorableId, type ObjetId } from '@foliii/content';
import { allureObjet, type Ferme } from '@foliii/game-core';
import abreuvoir2 from './images/allure-abreuvoir-2.webp';
import abreuvoir3 from './images/allure-abreuvoir-3.webp';
import abreuvoir4 from './images/allure-abreuvoir-4.webp';
import abreuvoir5 from './images/allure-abreuvoir-5.webp';
import gardeManger2 from './images/allure-gardeManger-2.webp';
import gardeManger3 from './images/allure-gardeManger-3.webp';
import gardeManger4 from './images/allure-gardeManger-4.webp';
import gardeManger5 from './images/allure-gardeManger-5.webp';
import mangeoire2 from './images/allure-mangeoire-2.webp';
import mangeoire3 from './images/allure-mangeoire-3.webp';
import mangeoire4 from './images/allure-mangeoire-4.webp';
import mangeoire5 from './images/allure-mangeoire-5.webp';

/**
 * L'image de chaque allure du garde-manger, de l'abreuvoir et de la mangeoire (384 px, fond
 * transparent), par l'achat qui la donne : captures de la scène
 * (`galerie.html?vue=objet&id=mangeoire&allure=4`).
 */
export const IMAGES_ALLURES: Partial<Record<AchatId, string>> = {
  abreuvoir: abreuvoir2,
  abreuvoir3,
  abreuvoir4,
  abreuvoir5,
  gardeManger2,
  gardeManger3,
  gardeManger4,
  gardeManger5,
  mangeoire: mangeoire2,
  mangeoire3,
  mangeoire4,
  mangeoire5,
};

/** Les objets dont la carte d'amélioration s'ouvre au toucher. */
export const AMELIORABLES: readonly AmeliorableId[] = ['mangeoire', 'abreuvoir'];

/** Vrai pour un objet acheté qui s'améliore en le touchant. */
export const estAmeliorable = (objet: ObjetId | AchatId): objet is AmeliorableId =>
  (AMELIORABLES as readonly string[]).includes(objet);

/** L'achat qui donne à cet objet son allure du moment (l'objet doit être acheté). */
export function achatDAllure(ferme: Ferme, objet: AmeliorableId): AchatId {
  const allure = allureObjet(ferme, objet);
  const id = allure <= 2 ? objet : `${objet}${allure}`;
  return ACHATS.find((a) => a.id === id)?.id ?? objet;
}
