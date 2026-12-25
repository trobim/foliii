/**
 * La langue d'une page (voir index.ts). Chaque `index.html` lance un tout petit `depart.ts` qui
 * appelle `ouvrirEnLangue` : le dictionnaire arrive avant le code du jeu, qui se lit alors
 * directement dans la bonne langue. Une page ne charge que ses propres textes.
 */
import { installer, langue, LANGUES, t, type Dictionnaire, type Langue } from './index';

/** Le choix du joueur, gardé sur l'appareil et commun à tous les jeux. */
export const CLE_LANGUE = 'foliii.langue';

/**
 * Les textes d'une page, donnés par un `import.meta.glob` : `commun` (compte, cadeau…) et ceux du
 * jeu, dans toutes les langues. Seuls ceux de la langue du joueur se chargent.
 */
export type Textes = Readonly<Record<string, () => Promise<Dictionnaire>>>;

const connue = (l: string | null | undefined): l is Langue =>
  (LANGUES as readonly string[]).includes(l ?? '');

/** Le choix du joueur, sinon la langue de son appareil, sinon l'anglais. */
export function langueVoulue(choix: string | null, appareil: readonly string[]): Langue {
  if (connue(choix)) return choix;
  return appareil.map((l) => l.slice(0, 2).toLowerCase()).find(connue) ?? 'en';
}

function lireChoix(): string | null {
  try {
    return localStorage.getItem(CLE_LANGUE);
  } catch {
    return null;
  }
}

/** Change la langue de tous les jeux, et recharge la page dans cette langue. */
export function choisirLangue(l: Langue): void {
  if (l === langue()) return;
  try {
    localStorage.setItem(CLE_LANGUE, l);
  } catch {
    return; // Stockage refusé : le choix se perdrait au rechargement.
  }
  location.reload();
}

function motEcrit(mot: string): HTMLElement {
  const e = document.createElement('span');
  e.className = 'mot-ecrit';
  e.textContent = mot;
  return e;
}

/** Traduit ce qui est écrit dans `index.html` : phrases, noms accessibles, mots dessinés. */
export function traduirePage(racine: ParentNode = document.body): void {
  const textes = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  while (textes.nextNode()) {
    const noeud = textes.currentNode as Text;
    const brut = noeud.data;
    const phrase = brut.trim().replace(/\s+/g, ' ');
    if (!phrase || noeud.parentElement?.closest('script, style')) continue;
    const traduit = t(phrase);
    if (traduit !== phrase) noeud.data = brut.replace(brut.trim(), () => traduit);
  }
  for (const attribut of ['aria-label', 'alt', 'title', 'placeholder'])
    for (const e of racine.querySelectorAll(`[${attribut}]`)) {
      const phrase = e.getAttribute(attribut)!;
      if (phrase) e.setAttribute(attribut, t(phrase));
    }
  // Un mot dessiné dans une image ne vaut que pour ses langues : ailleurs, il s'écrit.
  for (const e of racine.querySelectorAll<HTMLImageElement>('img[data-dessin]'))
    if (!e.dataset.dessin!.split(' ').includes(langue())) e.replaceWith(motEcrit(e.alt));
}

/** Installe la langue, traduit la page, puis lance le jeu. */
export async function ouvrirEnLangue(
  textes: Textes,
  lancer: () => Promise<unknown>,
): Promise<void> {
  const l = langueVoulue(lireChoix(), navigator.languages ?? []);
  if (l !== 'fr') {
    try {
      const lus = await Promise.all(
        Object.entries(textes)
          .filter(([f]) => f.includes(`/${l}/`))
          .map(([, lire]) => lire()),
      );
      installer(l, Object.assign({}, ...lus) as Dictionnaire);
      document.documentElement.lang = l;
      traduirePage();
    } catch {
      // Dictionnaire perdu en route : le jeu s'ouvre en français plutôt que pas du tout.
    }
  }
  await lancer();
}
