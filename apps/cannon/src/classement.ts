import { ClassementAmis, element } from '@foliii/navigateur';
import { etoile } from './ecrans';
import { adresse } from './images';
import { HEROS, type Heros } from './regles';
import { RANGS } from './textes';

/** À chaque copain son héros dans les duels, toujours le même. */
export function herosDuCopain(pseudo: string, copains: readonly string[]): Heros {
  const autres = HEROS.filter((h) => h !== 'popcorn');
  return autres[[...copains].sort().indexOf(pseudo) % autres.length]!;
}

export const dessin = (nom: Parameters<typeof adresse>[0], classe: string): HTMLImageElement => {
  const img = element('img', classe);
  img.src = adresse(nom);
  img.alt = '';
  return img;
};

/** Le classement entre amis : trois tours, puis la liste. */
export class Classement extends ClassementAmis {
  constructor(ecran: HTMLElement) {
    super(ecran, RANGS, etoile(true));
  }
}
