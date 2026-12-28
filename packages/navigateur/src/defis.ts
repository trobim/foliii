import { direNombre, direScore, TEXTES_DEFIS } from '@foliii/content/defis';
import { deuxPoints, remplir } from '@foliii/langues';
import {
  batDefi,
  DEFIS,
  DEFIS_POULS_MS,
  DefiSchema,
  ListeDefisSchema,
  NIVEAUX_GARDES_MAX,
  type Defi,
  type EnvoiDefi,
  type JeuDefi,
  type LigneDefi,
  type MoiDefi,
  type ReponseDefi,
  type TraceDefi,
} from '@foliii/protocol';
import { adresseAvatar } from './avatar';
import { ServeurJoueur, type Reponse, type Serveur, type Stockage } from './compte';
import type { Icone } from './icones';

/**
 * Les défis entre amis, les mêmes dans tous les jeux (docs/decisions/0020-defis-entre-amis.md) :
 * choisir un ami, jouer, envoyer, voir le résultat, la revanche. Le jeu prête sa fenêtre, joue la
 * partie qu'on lui donne, puis rend son résultat à `finir`. Le style est dans defis.css.
 */

const T = TEXTES_DEFIS;
/** Les jeux sans score à battre : on invente, l'ami résout. */
const SANS_SCORE: Readonly<Partial<Record<JeuDefi, typeof T.casseTete>>> = {
  machine: T.casseTete,
};
type Phrases = Readonly<Record<keyof typeof T.siege, string>> & {
  /** Dans la liste, quand c'est à moi. */
  readonly aToi?: string;
  /** Ma réponse est partie, et c'est à l'autre de jouer. */
  readonly suite?: string;
  readonly butTexte?: string;
  /** Pourquoi la partie gagnée ne part pas telle quelle. */
  readonly aide?: string;
};
/** Les jeux qui disent certaines choses à leur façon. */
const PHRASES: Readonly<Partial<Record<JeuDefi, Phrases>>> = {
  steam: T.siege,
  farm: T.course,
  guard: T.attaque,
  metal: { ...T, ...T.scene },
};

export interface BoutonDefi {
  mot: string;
  fait: () => void;
  gros?: boolean;
  icone?: Icone;
}

/** Une partie de défi à jouer. Aucune aide : ni cadeau, ni coups en plus. */
export interface PartieDefi<J extends JeuDefi> {
  ami: Pick<LigneDefi, 'id' | 'pseudo' | 'avatar'>;
  niveau: number;
  /** Ce qu'il faut battre ; null : c'est moi qui lance le défi. */
  contre: { numero: number; score: number; trace: TraceDefi<J> } | null;
}

/** Une partie déjà jouée, prête à être envoyée ; sans `resultat`, une aide a servi : à rejouer. */
export interface APartager<J extends JeuDefi> {
  niveau: number;
  resultat: EnvoiDefi<J> | null;
}

export interface JeuAvecDefis<J extends JeuDefi> {
  fenetre: HTMLDialogElement;
  ouvrir(html: string, boutons: BoutonDefi[], quitter?: () => void, croix?: boolean): void;
  /** Lance la partie. */
  jouer(partie: PartieDefi<J>): void;
  /** Le niveau proposé pour un nouveau défi. */
  niveau(): number;
  /** Quand on referme un résultat. */
  carte(): void;
  /** Le détail de mon score, dans la fenêtre qui suit ma partie. */
  bilan?(): string;
  /** Combien de défis attendent le joueur, et le niveau du premier à jouer. */
  attendent(n: number, niveau: number | null): void;
}

const RANGS = { fini: 0, moi: 1, libre: 2, lui: 3 } as const;
/** D'abord ce qui m'attend, puis ceux qui sont là. */
export const ranger = (amis: readonly LigneDefi[]): LigneDefi[] =>
  [...amis].sort(
    (a, b) =>
      RANGS[a.etat] - RANGS[b.etat] ||
      Number(b.la) - Number(a.la) ||
      a.pseudo.localeCompare(b.pseudo),
  );

const avatar = (j: Pick<MoiDefi, 'avatar'>): string =>
  `<img class="defi-avatar" src="${adresseAvatar(j.avatar)}" alt="" />`;

export class Defis<J extends JeuDefi> {
  private readonly autres: typeof T.casseTete | undefined;
  private readonly t: Phrases;
  /** Moi, tel que le serveur me connaît. */
  private moi: MoiDefi | null = null;

  constructor(
    private readonly jeu: J,
    stockage: Stockage,
    leFetch: typeof fetch,
    private readonly hote: JeuAvecDefis<J>,
    private readonly serveur: Serveur = new ServeurJoueur(stockage, leFetch, '/api/defis'),
  ) {
    this.autres = SANS_SCORE[jeu];
    this.t = PHRASES[jeu] ?? T;
  }

  /** Dit au serveur que je suis là et compte ce qui m'attend, tant que le jeu est à l'écran. Rend de quoi arrêter. */
  veiller(): () => void {
    if (!this.serveur.joueurId) return () => undefined;
    const lire = (): void => {
      if (!document.hidden) void this.lister();
    };
    lire();
    const id = setInterval(lire, DEFIS_POULS_MS);
    document.addEventListener('visibilitychange', lire);
    window.addEventListener('online', lire);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', lire);
      window.removeEventListener('online', lire);
    };
  }

  // --- Le serveur -------------------------------------------------------------------------------

  private async lister(): Promise<LigneDefi[] | null> {
    const r = await this.serveur.appel('GET', this.jeu);
    const lu = r?.statut === 200 ? ListeDefisSchema.safeParse(r.json).data : undefined;
    if (!lu) return null;
    this.moi = lu.joueur;
    this.hote.attendent(
      lu.amis.filter((a) => a.etat === 'moi' || a.etat === 'fini').length,
      lu.amis.find((a) => a.etat === 'moi')?.niveau ?? null,
    );
    return ranger(lu.amis);
  }
  private async demander(
    ami: string,
    suite: '' | '/reponse' | '/vu' = '',
    corps?: unknown,
  ): Promise<Defi | 'conflit' | null> {
    const methode = corps === undefined && suite === '' ? 'GET' : 'POST';
    const r: Reponse = await this.serveur.appel(methode, `${this.jeu}/${ami}${suite}`, corps);
    // Trop tard, plus amis, ou un résultat d'une ancienne version du jeu : réessayer n'y changerait rien.
    if (r && [400, 403, 409].includes(r.statut)) return 'conflit';
    return r?.statut === 200 ? (DefiSchema.safeParse(r.json).data ?? null) : null;
  }

  // --- Les fenêtres -----------------------------------------------------------------------------

  /**
   * La liste des amis. `partage` : la partie qu'on vient de gagner, à leur envoyer ; `retour` : la
   * fenêtre d'avant.
   */
  voir(partage: APartager<J> | null = null, retour?: () => void): void {
    this.hote.ouvrir(
      `<h2>${T.titre}</h2>${partage && !partage.resultat ? `<p class="defi-note">${this.t.aide ?? T.aide}</p>` : ''}<div class="defis" role="status"><p>${T.attente}</p></div>`,
      [],
      retour,
      true,
    );
    const place = this.hote.fenetre.querySelector<HTMLElement>('.defis')!;
    if (!this.serveur.joueurId) {
      place.innerHTML = `<p>${T.compte}</p>`;
      return;
    }
    void this.lister().then((amis) => {
      // Fermée, ou remplacée par une autre fenêtre pendant l'attente.
      if (!place.isConnected || !this.hote.fenetre.open) return;
      if (!amis) {
        this.panne(
          () => this.voir(partage, retour),
          T.panne,
          () => (retour ? retour() : this.hote.carte()),
        );
        return;
      }
      if (amis.length === 0) {
        place.innerHTML = `<p>${T.seul}</p>`;
        return;
      }
      place.removeAttribute('role');
      place.innerHTML = `<ul>${amis.map((a) => this.ligne(a, partage)).join('')}</ul>`;
      place.addEventListener('click', (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('[data-ami]');
        const ami = b && amis.find((a) => a.id === b.dataset.ami);
        if (!b || !ami) return;
        for (const autre of place.querySelectorAll('button')) autre.disabled = true;
        this.choisir(ami, partage, retour);
      });
      place.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    });
  }
  private ligne(a: LigneDefi, partage: APartager<J> | null): string {
    const score = (a.score !== null && direScore(this.jeu, a.score)) || '';
    const phrase = {
      fini: T.repondu,
      moi: this.autres?.aToi ?? remplir(this.t.aToi ?? T.aToi, { score }),
      lui: remplir(T.reste, { n: a.jours }),
      libre: a.la ? T.la : T.libre,
    }[a.etat];
    const mot = {
      fini: T.voir,
      moi: T.jouer,
      lui: null,
      libre: partage?.resultat ? T.envoyer : (this.autres?.lancer ?? T.lancer),
    }[a.etat];
    return `<li class="${a.etat}"><span class="defi-tete">${avatar(a)}${a.la ? '<i></i>' : ''}</span><span class="defi-qui"><b>${a.pseudo}</b><small>${phrase}</small></span><span class="defi-score">${a.moi} : ${a.lui}</span>${
      mot
        ? `<button type="button" data-ami="${a.id}" aria-label="${deuxPoints(mot, a.pseudo)}">${mot}</button>`
        : `<em>${T.envoye}</em>`
    }</li>`;
  }

  private choisir(ami: LigneDefi, partage: APartager<J> | null, retour?: () => void): void {
    if (ami.etat !== 'libre') void this.ouvrirDefi(ami, () => this.voir(partage, retour));
    else if (partage?.resultat)
      void this.envoyer({ ami, niveau: partage.niveau, contre: null }, partage.resultat);
    else this.hote.jouer({ ami, niveau: partage?.niveau ?? this.hote.niveau(), contre: null });
  }

  /** Son défi à jouer, ou le résultat à découvrir. */
  private async ouvrirDefi(ami: PartieDefi<J>['ami'], retour: () => void): Promise<void> {
    // La fenêtre d'où l'on vient : fermée ou remplacée pendant l'attente, on ne dérange plus.
    const ici = this.hote.fenetre.querySelector('h2');
    const partie = (): boolean => !this.hote.fenetre.open || !ici?.isConnected;
    const d = await this.demander(ami.id);
    if (partie()) return;
    if (!d || d === 'conflit') this.panne(() => void this.ouvrirDefi(ami, retour), T.panne, retour);
    else if (d.etat === 'fini') {
      const vu = await this.demander(ami.id, '/vu', {});
      void this.lister();
      if (partie()) return;
      this.resultat(vu && vu !== 'conflit' ? vu : d, false);
    } else if (d.etat === 'moi') this.relever(d);
    // Entre-temps, il s'est arrêté.
    else this.tropTard();
  }
  private relever(d: Defi): void {
    const trace = DEFIS[this.jeu].trace.safeParse(d.trace).data as TraceDefi<J> | undefined;
    if (!trace || d.niveau === null || d.score === null) {
      this.tropTard();
      return;
    }
    const contre = { numero: d.numero, score: d.score, trace };
    this.hote.jouer({ ami: d, niveau: d.niveau, contre });
  }

  /**
   * La partie est jouée : elle part chez l'ami, ou répond à son défi. `avant` : ce que le jeu
   * fait une fois qu'elle est bien partie, avant la fenêtre qui le dit. `refuse` : le serveur n'en
   * voudra jamais, la garder ne sert à rien.
   */
  finir(
    partie: PartieDefi<J>,
    resultat: EnvoiDefi<J> | ReponseDefi<J>,
    avant?: () => Promise<void>,
    refuse?: () => void,
  ): void {
    void this.envoyer(partie, resultat, avant, refuse);
  }
  private async envoyer(
    partie: PartieDefi<J>,
    resultat: EnvoiDefi<J> | ReponseDefi<J>,
    avant?: () => Promise<void>,
    refuse?: () => void,
  ): Promise<void> {
    const { ami, niveau, contre } = partie;
    this.hote.ouvrir(`<h2>${T.titre}</h2><p role="status">${T.attente}</p>`, [], () => undefined);
    const ici = this.hote.fenetre.querySelector('h2');
    const d = contre
      ? await this.demander(ami.id, '/reponse', { numero: contre.numero, resultat })
      : await this.demander(ami.id, '', { niveau, resultat });
    const amis = this.lister();
    // Le jeu a changé d'écran pendant l'attente : on ne dérange plus.
    const parti = !ici?.isConnected;
    if (d === 'conflit') refuse?.();
    else if (d !== null) await avant?.();
    if (parti) return;
    if (d === null)
      this.panne(
        () => void this.envoyer(partie, resultat, avant, refuse),
        this.autres?.panneEnvoi ?? T.panneEnvoi,
        () => this.hote.carte(),
      );
    else if (d === 'conflit') {
      const sien = !contre && (await amis)?.some((a) => a.id === ami.id && a.etat === 'moi');
      if (sien) this.dAbord(ami);
      else this.tropTard();
    } else if (contre && d.fin?.numero === contre.numero) this.resultat(d, true);
    else
      this.hote.ouvrir(
        `<div class="defi-parti">${avatar(ami)}</div><h2>${T.parti}</h2>${this.hote.bilan?.() ?? ''}<p>${remplir((contre && this.t.suite) || T.partiTexte, { pseudo: ami.pseudo })}</p>`,
        [{ mot: T.ok, gros: true, fait: () => this.hote.carte() }],
        () => this.hote.carte(),
      );
  }

  /** `releve` : c'est moi qui viens de répondre ; sinon, l'ami a répondu au mien. */
  private resultat(d: Defi, releve: boolean): void {
    const { fin } = d;
    if (!fin) {
      this.tropTard();
      return;
    }
    const { autres } = this;
    const mieux = batDefi(this.jeu, fin.moi, fin.lui);
    const moins = batDefi(this.jeu, fin.lui, fin.moi);
    const titre = (modele: string): string => remplir(modele, { pseudo: d.pseudo });
    const gagne = (releve && autres?.trouve) || titre(autres?.amiPerdu ?? this.t.gagne);
    const perdu = titre((!releve && autres?.amiTrouve) || this.t.perdu);
    const cote = (j: MoiDefi | null, score: number, gagne: boolean): string =>
      `<div class="${gagne ? 'gagne' : ''}">${j ? avatar(j) : ''}<b>${j?.pseudo ?? ''}</b>${autres ? '' : `<strong>${direNombre(this.jeu, score)}</strong>`}</div>`;
    const revanche = (): void => {
      if (d.etat === 'moi') this.relever(d);
      else
        this.hote.jouer({
          ami: d,
          niveau: Math.min(NIVEAUX_GARDES_MAX, fin.niveau + 1),
          contre: null,
        });
    };
    this.hote.ouvrir(
      `<div class="defi-fin">${cote(this.moi, fin.moi, mieux)}${cote(d, fin.lui, moins)}</div>
       <h2>${mieux ? gagne : moins ? perdu : T.egalite}</h2>${(releve && this.hote.bilan?.()) || ''}
       <p>${remplir(T.entre, { moi: d.moi, lui: d.lui })}</p>`,
      [
        // Un autre défi est déjà parti chez lui : on attend sa réponse.
        ...(d.etat === 'lui'
          ? []
          : [{ mot: autres?.revanche ?? T.revanche, gros: true, fait: revanche }]),
        { mot: T.ok, fait: () => this.hote.carte() },
      ],
      () => this.hote.carte(),
    );
  }

  /** Il m'a défié pendant que je préparais le mien : le sien passe avant. */
  private dAbord({ pseudo }: PartieDefi<J>['ami']): void {
    this.hote.ouvrir(
      `<h2>${remplir(T.banniere, { pseudo })}</h2><p>${T.dAbord}</p>`,
      [{ mot: T.ok, gros: true, fait: () => this.voir(null, () => this.hote.carte()) }],
      () => this.hote.carte(),
    );
  }
  private tropTard(): void {
    this.hote.ouvrir(
      `<h2>${T.tropTard}</h2><p>${T.tropTardTexte}</p>`,
      [{ mot: T.ok, gros: true, fait: () => this.voir(null, () => this.hote.carte()) }],
      () => this.hote.carte(),
    );
  }
  private panne(encore: () => void, texte: string, retour: () => void): void {
    this.hote.ouvrir(
      `<h2>${T.titre}</h2><p>${texte}</p>`,
      [
        { mot: T.reessayer, icone: 'recommencer', gros: true, fait: encore },
        { mot: T.ok, fait: retour },
      ],
      retour,
    );
  }

  // --- Pendant la partie ------------------------------------------------------------------------

  /** Ce qu'il faut faire, avant de jouer et en pause. */
  but({ ami, contre }: PartieDefi<J>): { titre: string; texte: string } {
    const { pseudo } = ami;
    return contre
      ? {
          titre: remplir(this.t.but, { pseudo }),
          texte: remplir(this.t.butTexte ?? T.butTexte, {
            score: direScore(this.jeu, contre.score)!,
          }),
        }
      : { titre: this.t.premier, texte: remplir(this.t.premierTexte, { pseudo }) };
  }
  /**
   * Les deux scores, à côté des compteurs du jeu. Quand on lance le défi, rien à montrer ; sauf mon
   * score tout seul, avec `lui` à null.
   */
  compter(ou: HTMLElement, partie: PartieDefi<J> | null, moi: number, lui: number | null): void {
    const seul = !partie?.contre;
    ou.hidden = !partie || (seul && lui !== null);
    if (ou.hidden || !partie) return;
    const mien = direNombre(this.jeu, moi);
    const sien = lui === null ? '' : direNombre(this.jeu, lui);
    const phrase = seul
      ? mien
      : remplir(T.scores, { moi: mien, pseudo: partie.ami.pseudo, lui: sien });
    if (ou.getAttribute('aria-label') === phrase) return;
    ou.setAttribute('aria-label', phrase);
    const qui = seul ? 'moi' : partie.ami.id;
    if (!ou.querySelector('b') || ou.dataset.ami !== qui) {
      ou.dataset.ami = qui;
      ou.innerHTML = `<span>${this.moi ? avatar(this.moi) : ''}<b></b></span>${seul ? '' : `<span class="lui"><b></b>${avatar(partie.ami)}</span>`}`;
    }
    const [a, b] = ou.querySelectorAll('b');
    a!.textContent = mien;
    if (b) b.textContent = sien;
  }
}
