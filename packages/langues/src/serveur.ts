/**
 * Côté serveur : une phrase dans la langue d'un appareil (notifications). Contrairement aux pages,
 * le serveur parle à des joueurs de langues différentes : rien n'est installé pour tous.
 */
import de from './textes/de/commun.json' with { type: 'json' };
import en from './textes/en/commun.json' with { type: 'json' };
import pt from './textes/pt/commun.json' with { type: 'json' };
import tr from './textes/tr/commun.json' with { type: 'json' };
import { remplir, type Dictionnaire, type Langue } from './index';

const DICTIONNAIRES: Readonly<Record<Langue, Dictionnaire>> = { fr: {}, en, de, pt, tr };

/** Sans pluriel : `remplir` les choisit dans la langue de la page. */
export function dansLaLangue(
  langue: Langue,
  phrase: string,
  valeurs: Readonly<Record<string, string | number>> = {},
): string {
  const d = DICTIONNAIRES[langue];
  return remplir(Object.hasOwn(d, phrase) ? d[phrase]! : phrase, valeurs);
}
