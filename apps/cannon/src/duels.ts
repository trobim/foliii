import type { DuelCannon, LigneDuelCannon } from '@foliii/protocol';
import { element } from '@foliii/navigateur';
import { dessin, herosDuCopain } from './classement';
import type { Compte, TirEnRoute } from './compte';
import type { Stockage } from '@foliii/navigateur/compte';
import type { Heros, TirDuel } from './regles';
import { DUELS, RANGS } from './textes';

/** D'abord ce qui m'attend, puis ce que j'attends, puis qui je peux défier. */
const ORDRE: Record<LigneDuelCannon['etat'], number> = { fini: 0, moi: 0, lui: 1, libre: 2 };
export const aMonTour = (l: LigneDuelCannon): boolean => l.etat === 'moi' || l.etat === 'fini';
export const scoreDe = (l: Pick<LigneDuelCannon, 'moi' | 'lui'>): string => `${l.moi} : ${l.lui}`;

/** Il est dans le jeu et rien ne l'occupe : on peut l'inviter à jouer en direct. */
export const enDirect = (l: LigneDuelCannon): boolean =>
  l.etat !== 'fini' && (l.ici === 'menu' || l.ici === 'niveau');

const phrase = (l: LigneDuelCannon): string =>
  l.etat === 'libre'
    ? DUELS[l.ici ?? 'absent']
    : l.etat === 'moi'
      ? DUELS[l.dernier]
      : DUELS[l.etat === 'lui' ? 'vise' : 'fini'];

/** L'écran des duels : une ligne par ami. */
export class ListeDuels {
  private lignes: LigneDuelCannon[] | null = null;

  constructor(
    private readonly liste: HTMLElement,
    private readonly etat: HTMLElement,
    choisir: (l: LigneDuelCannon) => void,
  ) {
    liste.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button[data-ami]');
      const l = this.lignes?.find((x) => x.id === b?.dataset.ami);
      if (l) choisir(l);
    });
  }
  herosDe(pseudo: string): Heros {
    return herosDuCopain(pseudo, this.lignes?.map((l) => l.pseudo) ?? [pseudo]);
  }
  dire(texte: string): void {
    this.etat.textContent = texte;
  }
  /** null : injoignable ; ce qui est déjà à l'écran y reste. */
  montrer(lignes: LigneDuelCannon[] | null): void {
    if (!lignes) {
      this.dire(DUELS.panne);
      return;
    }
    // Rien n'a bougé : le doigt garde son bouton.
    const pareil = JSON.stringify(lignes) === JSON.stringify(this.lignes);
    this.lignes = lignes;
    this.dire(lignes.length ? '' : RANGS.seul);
    if (pareil && this.liste.childElementCount) return;
    const rangees = [...lignes].sort(
      (a, b) =>
        ORDRE[a.etat] - ORDRE[b.etat] ||
        Number(enDirect(b)) - Number(enDirect(a)) ||
        a.pseudo.localeCompare(b.pseudo),
    );
    this.liste.replaceChildren(...rangees.map((l) => this.rangee(l)));
  }
  private rangee(l: LigneDuelCannon): HTMLElement {
    const li = element('li', aMonTour(l) ? 'a-moi' : '');
    const qui = element('div', 'qui');
    qui.append(element('b', 'pseudo', l.pseudo), element('p', '', phrase(l)));
    const score = element('span', 'score', scoreDe(l));
    score.setAttribute('aria-label', DUELS.score(l.moi, l.lui));
    score.setAttribute('role', 'img');
    const portrait = element('div', 'portrait');
    portrait.append(dessin(`heros/grand-${this.herosDe(l.pseudo)}-calme`, 'cochon'));
    if (l.ici) {
      const point = element('i', 'point');
      point.setAttribute('role', 'img');
      point.setAttribute('aria-label', DUELS.la);
      portrait.append(point);
    }
    li.append(portrait, qui, score);
    if (l.etat === 'lui' && !enDirect(l)) {
      // On peut quand même aller voir : son tir arrivera sous nos yeux.
      const b = element('button', 'petit attends', DUELS.attends);
      b.type = 'button';
      b.dataset.ami = l.id;
      li.append(b);
      return li;
    }
    const mot = enDirect(l)
      ? DUELS.direct
      : { moi: DUELS.jouer, fini: DUELS.voir, libre: DUELS.defier, lui: DUELS.attends }[l.etat];
    const b = element('button', aMonTour(l) || enDirect(l) ? 'gros' : 'petit', mot);
    b.type = 'button';
    b.dataset.ami = l.id;
    li.append(b);
    return li;
  }
}

/**
 * Mes tirs partent dans l'ordre, et aucun ne se perd : ils restent sur l'appareil jusqu'à ce que
 * le serveur réponde, même si l'on ferme le jeu juste après avoir tiré.
 */
export class Facteur {
  private file: TirEnRoute[];
  private enRoute: Promise<boolean> | null = null;
  private readonly cle: string;

  constructor(
    private readonly compte: Pick<Compte, 'envoyerTir' | 'joueurId'>,
    private readonly stockage: Stockage,
    /** Le serveur a répondu ; null : il a refusé, il faut relire le duel. */
    private readonly recu: (ami: string, d: DuelCannon | null) => void,
  ) {
    this.cle = `popcorn-cannon.tirs.${compte.joueurId ?? 'appareil'}`;
    try {
      const lu = JSON.parse(stockage.getItem(this.cle) ?? '[]') as TirEnRoute[];
      this.file = Array.isArray(lu) ? lu : [];
    } catch {
      this.file = [];
    }
  }
  poster(ami: string, numero: number, rang: number, tir: TirDuel): Promise<boolean> {
    this.file.push({ ami, numero, rang, tir });
    this.ranger();
    return this.envoyer();
  }
  /** true : tout est parti. */
  envoyer(): Promise<boolean> {
    return (this.enRoute ??= this.vider().finally(() => (this.enRoute = null)));
  }
  private async vider(): Promise<boolean> {
    while (this.file[0]) {
      const lettre = this.file[0];
      const r = await this.compte.envoyerTir(lettre);
      if (r === null) return false;
      this.file.shift();
      // Refusé : ses suivants dans le même duel n'ont plus de sens.
      if (r === 'refuse') this.file = this.file.filter((t) => t.ami !== lettre.ami);
      this.ranger();
      this.recu(lettre.ami, r === 'refuse' ? null : r);
    }
    return true;
  }
  private ranger(): void {
    try {
      this.stockage.setItem(this.cle, JSON.stringify(this.file));
    } catch {
      // Plus de place sur l'appareil : il partira quand même maintenant.
    }
  }
}
