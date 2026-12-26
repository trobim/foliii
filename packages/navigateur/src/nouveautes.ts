import type { Stockage } from './compte';

const cle = (jeu: string) => `foliii.nouveautes-vues.v1.${jeu}`;

/**
 * La fenêtre « Du nouveau ! » d'un jeu : à chaque mise à jour, montrée une seule fois par appareil
 * à qui y jouait déjà (règle de Fabio, 26 décembre 2026, voir docs/decisions/0011). Le jeu donne
 * `nouveauDe(jeu)` de `@foliii/content/jeux`, ses images et son style ; ici, on sait s'il faut la
 * montrer. Un nouveau joueur découvre tout en jouant : `noter()` dès sa première partie.
 */
export class Nouveautes {
  constructor(
    private readonly stockage: Stockage,
    private readonly jeu: string,
    private readonly mot: string | undefined,
  ) {}

  aMontrer(aDejaJoue: boolean): boolean {
    return aDejaJoue && !!this.mot && this.stockage.getItem(cle(this.jeu)) !== this.mot;
  }

  noter(): void {
    if (!this.mot) return;
    try {
      this.stockage.setItem(cle(this.jeu), this.mot);
    } catch {
      // Plus de place sur l'appareil : on la remontrera.
    }
  }
}

/** Le contenu de la fenêtre : quelques images et leur titre, puis une phrase. Au jeu de l'habiller. */
export const pageNouveautes = (
  titre: string,
  images: readonly { image: string; titre: string }[],
  texte: string,
): string =>
  `<h2>${titre}</h2><div class="nouveautes">${images
    .map((i) => `<div>${i.image}<b>${i.titre}</b></div>`)
    .join('')}</div><p>${texte}</p>`;
