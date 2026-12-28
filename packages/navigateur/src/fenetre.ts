import { icone, type Icone } from './icones';
import { brancherVolumes, htmlVolumes, type QuoiEntendre, type Volume } from './volumes';

export interface Bouton {
  mot: string;
  fait: () => void;
  gros?: boolean;
  icone?: Icone;
  /** Quitte le jeu : inutile de passer en plein écran à ce toucher. */
  partir?: boolean;
  /** Une carte à image : ce qu'elle dit au lecteur d'écran, et si elle est trop chère. */
  nom?: string;
  cher?: boolean;
}

export type MotsFenetre = Record<
  'menu' | 'fermer' | 'reprendre' | 'rejouer' | 'carte' | 'changer' | QuoiEntendre,
  string
> & {
  /** Pour les jeux qui ont une fenêtre derrière une autre. */
  retour?: string;
};

interface Options {
  mots: MotsFenetre;
  /** Absents : le jeu a ses réglages ailleurs. */
  volumes?: Readonly<Record<QuoiEntendre, Volume>>;
  /** Fige le jeu derrière la fenêtre, puis le relance. */
  figer: (fige: boolean) => void;
  /** Un volume vient de changer ; `fini` : le doigt est levé. */
  regle?: (quoi: QuoiEntendre, fini: boolean) => void;
  /** À chaque toucher dans la fenêtre, avant son effet ; `bouton` : sur un bouton du bas. */
  touche?: (bouton: boolean) => void;
  /** Un toucher qui n'est ni un bouton du bas, ni la croix, ni la flèche. */
  autre?: (cible: Element) => void;
  /** Ce que fait la croix quand elle ferme tout, si ce n'est pas seulement fermer la fenêtre. */
  tout?: () => void;
  /** Jeu couché : vrai quand le téléphone est debout et que la page demande de le tourner. */
  debout?: Pick<MediaQueryList, 'matches'>;
}

interface Allure {
  /** Une croix en haut à droite. Elle fait comme Échap, ou ferme tout s'il y a une flèche. */
  croix?: boolean;
  /** `quitter` mène à la fenêtre d'avant : une flèche en haut à gauche, en plus de la croix. */
  retour?: boolean;
  classe?: string;
}

const rond = (classe: string, quoi: string, nom: string, dessin: string): string =>
  `<button type="button" class="rond ${classe}" data-${quoi} aria-label="${nom}">${dessin}</button>`;

/**
 * La fenêtre d'un jeu : une seule à la fois, le jeu se fige derrière. Même modèle partout (voir
 * docs/decisions/0011-menus-et-navigation.md) ; chaque jeu l'habille dans son `style.css`.
 */
export class Fenetre {
  private actions: readonly Bouton[] = [];
  /** Ce que fait Échap ou le geste retour. */
  private echap: () => void = () => this.fermer();
  private retour = false;
  /** Ouverte par le jeu et pas encore refermée par lui. */
  private voulue = false;
  /**
   * Un doigt qui se lève après avoir ouvert une fenêtre « clique » dedans, sur ce qui est dessous.
   * On n'écoute que ce qui a commencé dans la fenêtre ; le clavier (`detail` à 0) passe toujours.
   */
  private appuye = false;

  constructor(
    readonly dialog: HTMLDialogElement,
    private readonly o: Options,
  ) {
    dialog.addEventListener('pointerdown', () => (this.appuye = true));
    dialog.addEventListener('click', (e) => this.toucher(e));
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      // Téléphone debout, la fenêtre est cachée : la fermer relancerait le jeu sans qu'on le voie.
      if (!o.debout?.matches) this.echap();
    });
    // Échap plusieurs fois de suite : le navigateur ferme de force. Le jeu ne reste pas figé.
    dialog.addEventListener('close', () => {
      if (!dialog.open && this.voulue) this.echap();
    });
    if (o.volumes) brancherVolumes(dialog, o.volumes, o.regle ?? (() => undefined));
  }

  get ouverte(): boolean {
    return this.dialog.open;
  }

  ouvrir(
    html: string,
    boutons: readonly Bouton[],
    quitter: () => void = this.fermer,
    { croix = false, retour = false, classe = '' }: Allure = {},
  ): void {
    const { dialog, o } = this;
    this.actions = boutons;
    this.echap = quitter;
    this.retour = retour;
    this.appuye = false;
    this.voulue = true;
    o.figer(true);
    dialog.className = classe;
    dialog.innerHTML = `${croix || retour ? rond('fermer', 'ferme', o.mots.fermer, '<span class="croix"></span>') : ''}${retour ? rond('retour', 'retour', o.mots.retour ?? '', icone('retour')) : ''}${html}<div class="boutons">${boutons
      .map(
        (b, i) =>
          `<button type="button" class="${b.nom ? 'choix' : b.gros ? 'gros' : 'petit'}" data-i="${i}"${b.nom ? ` aria-label="${b.nom}"` : ''}${b.cher ? ' disabled' : ''}${b.partir ? ' data-partir' : ''}>${b.icone ? icone(b.icone) : ''}${b.mot}</button>`,
      )
      .join('')}</div>`;
    if (!dialog.open) this.poser();
    (
      dialog.querySelector<HTMLElement>('.gros') ??
      dialog.querySelector<HTMLElement>('button:enabled')
    )?.focus();
  }

  readonly fermer = (): void => {
    this.voulue = false;
    if (this.dialog.open) this.dialog.close();
    this.o.figer(false);
  };

  /** Pendant une attente : plus rien à toucher, ni Échap, jusqu'à la prochaine fenêtre. */
  bloquer(): void {
    for (const b of this.dialog.querySelectorAll('button')) b.disabled = true;
    this.echap = () => undefined;
  }

  /** Le téléphone vient de tourner : la fenêtre ouverte se repose comme il faut. */
  reposer(): void {
    if (!this.dialog.open) return;
    this.dialog.close();
    this.poser();
  }

  /** Le menu de la carte : volumes, ce que le jeu propose, puis la seule sortie du jeu. */
  menu(boutons: readonly Bouton[]): void {
    this.ouvrir(
      `<h2>${this.o.mots.menu}</h2>${this.reglages()}`,
      [...boutons, this.changer],
      this.fermer,
      { croix: true },
    );
  }

  /** La pause d'un niveau : ce qu'il faut faire, puis reprendre, rejouer ou retourner à la carte. */
  pause(p: {
    titre: string;
    image: string;
    but: string;
    texte: string;
    rejouer: () => void;
    carte: () => void;
  }): void {
    const { mots } = this.o;
    this.ouvrir(`<h2>${p.titre}</h2>${this.rappel(p)}${this.reglages()}`, [
      this.reprendre,
      { mot: mots.rejouer, icone: 'recommencer', fait: p.rejouer },
      { mot: mots.carte, icone: 'carte', fait: p.carte },
      this.changer,
    ]);
  }

  get reprendre(): Bouton {
    return { mot: this.o.mots.reprendre, icone: 'jouer', gros: true, fait: this.fermer };
  }
  get changer(): Bouton {
    const fait = (): void => location.assign('/');
    return { mot: this.o.mots.changer, icone: 'jeux', partir: true, fait };
  }
  rappel({ image, but, texte }: { image: string; but: string; texte: string }): string {
    return `<div class="rappel">${image}<p><b>${but}</b>${texte}</p></div>`;
  }
  reglages(): string {
    return this.o.volumes ? htmlVolumes(this.o.mots, this.o.volumes) : '';
  }

  /** Debout, la fenêtre cachée ne bloque pas la page : « Changer de jeu » doit répondre. */
  private poser(): void {
    if (this.o.debout?.matches) this.dialog.show();
    else this.dialog.showModal();
  }

  private toucher(e: MouseEvent): void {
    if (e.detail && !this.appuye) return;
    this.appuye = false;
    const cible = e.target as Element;
    const b = cible.closest<HTMLElement>('[data-i]');
    this.o.touche?.(!!b);
    if (b) this.actions[Number(b.dataset.i)]?.fait();
    else if (cible.closest('[data-ferme]'))
      (this.retour ? (this.o.tout ?? this.fermer) : this.echap)();
    else if (cible.closest('[data-retour]')) this.echap();
    else this.o.autre?.(cible);
  }
}
