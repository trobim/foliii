import { adresse, type Planche } from './images';
import { Decor, ombre, type Monde } from './jeu/decor';
import { mondeDe, NB_MONDES, PAR_MONDE } from './jeu/mondes';
import { FAITS_MAIN, milieu, niveauEnCours, type Progression } from './regles';
import { MOTS } from './textes';

/** La route de la carte tourne plus que celle des niveaux. */
const MONDE: Monde = { graine: 377, virages: 96 };
/** Le premier niveau, puis l'écart entre deux, en pas. */
const DEPART = 900;
const ECART = 142;
const BAS = 150;
const HAUT = 170;
const LARGE = 412;
/** Niveaux fermés qu'on voit encore après celui à jouer. */
const DEVANT = 4;
/** Hauteur d'une tranche de décor, en pixels de la page. */
const TRANCHE = 420;

/** Demi-longueur du fondu entre deux mondes. */
const FONDU = 90;
/** Où commence un monde sur le chemin : à mi-distance entre deux niveaux. */
const frontiere = (m: number): number => DEPART + (m * PAR_MONDE - 0.5) * ECART;
const mondeEn = (s: number): number =>
  Math.max(0, mondeDe(Math.floor((s - DEPART) / ECART + 0.5) + 1));

interface Vue {
  /** Un décor par monde, tous sur la même route. */
  readonly decors: readonly Decor[];
  /** Pixels de la page par pas, et le chemin tout en bas de la page. */
  readonly k: number;
  readonly bas: number;
  readonly large: number;
  readonly haut: number;
}

/** Le village vu de haut : la même route que dans le jeu, une pierre par niveau. */
export class Carte {
  private progression: Progression | null = null;
  private vue: Vue | null = null;
  /** Les tranches peintes, par numéro depuis le haut. */
  private readonly tranches = new Map<number, HTMLCanvasElement>();
  constructor(
    private readonly cadre: HTMLElement,
    private readonly etages: HTMLElement,
    private readonly images: Planche,
    private readonly lancer: (niveau: number) => void,
  ) {
    new ResizeObserver(() => {
      if (this.progression) this.montrer(this.progression);
    }).observe(cadre);
    cadre.addEventListener('scroll', () => this.peindre(), { passive: true });
    etages.addEventListener('click', (e) => {
      const n = (e.target as Element).closest<HTMLElement>('[data-niveau]')?.dataset.niveau;
      if (n) this.lancer(Number(n));
    });
  }

  montrer(progression: Progression): void {
    this.progression = progression;
    const { clientWidth: l, clientHeight: h } = this.cadre;
    if (!l || !h) return;
    const ici = niveauEnCours(progression);
    const total = Math.max(FAITS_MAIN, ici + DEVANT);
    const chemin = BAS + ECART * (total - 1) + HAUT;
    // Au début, sur une tablette, tout le chemin tient presque à l’écran.
    const k = Math.min(1.35, l / LARGE, Math.max(1, h / chemin));
    const haut = Math.max(h, chemin * k);
    const bas = DEPART - BAS - Math.max(0, haut / k - chemin) / 2;
    const ctx = document.createElement('canvas').getContext('2d')!;
    const decors = Array.from(
      { length: NB_MONDES },
      (_, m) => new Decor(MONDE, this.images, ctx, [], m),
    );
    this.vue = { decors, k, bas, large: l, haut };
    this.tranches.clear();

    const pierres = Array.from({ length: total }, (_, i) => {
      const n = i + 1;
      const s = DEPART + i * ECART;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = n === ici ? 'pierre ici' : 'pierre';
      b.dataset.niveau = String(n);
      b.disabled = n > ici;
      const e = progression.etoiles[i] ?? 0;
      b.setAttribute('aria-label', MOTS.niveau(n) + (e ? `, ${MOTS.sur(e, 3)}` : ''));
      b.textContent = String(n);
      b.style.left = `${l / 2 + milieu(MONDE, s) * k}px`;
      b.style.top = `${haut - (s - bas) * k}px`;
      if (e) {
        const rang = document.createElement('span');
        rang.className = 'etoiles';
        rang.innerHTML = [1, 2, 3]
          .map((q) => `<img src="${adresse(q > e ? 'etoile-vide' : 'etoile')}" alt="" />`)
          .join('');
        b.append(rang);
      }
      return b;
    });
    this.etages.style.height = `${haut}px`;
    this.etages.replaceChildren(...pierres);
    // Le niveau en cours arrive au milieu de l'écran.
    this.cadre.scrollTop = parseFloat(pierres[ici - 1]!.style.top) - h / 2;
    this.peindre();
  }

  /**
   * La route n'a pas de fin, la mémoire du téléphone si : on ne peint que les tranches autour de
   * l'écran, et celles qu'on laisse loin derrière resservent.
   */
  private peindre(): void {
    if (!this.vue || !this.progression) return;
    const { k, bas, large, haut } = this.vue;
    const { scrollTop, clientHeight } = this.cadre;
    const premiere = Math.max(0, Math.floor(scrollTop / TRANCHE) - 1);
    const derniere = Math.min(
      Math.ceil(haut / TRANCHE) - 1,
      Math.floor((scrollTop + clientHeight) / TRANCHE) + 1,
    );
    const loin = [...this.tranches.keys()].filter((n) => n < premiere || n > derniere);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const la = DEPART + (niveauEnCours(this.progression) - 1) * ECART;
    for (let n = premiere; n <= derniere; n++) {
      if (this.tranches.has(n)) continue;
      const libre = loin.pop();
      const toile =
        libre === undefined ? document.createElement('canvas') : this.tranches.get(libre)!;
      if (libre !== undefined) this.tranches.delete(libre);
      this.tranches.set(n, toile);
      const dessus = n * TRANCHE;
      const grand = Math.min(TRANCHE, haut - dessus);
      toile.width = Math.round(large * dpr);
      toile.height = Math.round(grand * dpr);
      toile.style.top = `${dessus}px`;
      toile.style.height = `${grand}px`;
      const ctx = toile.getContext('2d', { alpha: false })!;
      ctx.scale(k * dpr, k * dpr);
      // Le chemin tout en haut de la page, et celui en bas de cette tranche.
      const sommet = bas + haut / k;
      ctx.translate(large / k / 2, sommet - dessus / k);
      const vue = [
        sommet - (dessus + grand) / k - 2,
        sommet - dessus / k + 2,
        large / k / 2 + 2,
      ] as const;
      this.monde(ctx, vue);
      // Le tricycle attend à côté du niveau à jouer.
      if (la + 60 > vue[0] && la - 60 < vue[1]) {
        const x = milieu(MONDE, la);
        ctx.drawImage(ombre, x - 100, -la - 34, 78, 92);
        ctx.drawImage(this.images.prendre('avant'), x - 92, -la - 50, 52, 75);
        ctx.drawImage(this.images.prendre('carriole'), x - 98, -la + 12, 64, 38);
      }
      if (!toile.isConnected) this.etages.prepend(toile);
    }
  }
  /** Peint le chemin entre `bas` et `haut` ; à une frontière, les deux mondes se fondent. */
  private monde(
    ctx: CanvasRenderingContext2D,
    [bas, haut, demi]: readonly [number, number, number],
  ): void {
    const { decors } = this.vue!;
    const decor = (m: number): Decor => decors[m % NB_MONDES]!;
    const premier = mondeEn(bas - FONDU);
    const dernier = mondeEn(haut + FONDU);
    decor(premier).sol(ctx, bas, haut, demi);
    for (let m = premier + 1; m <= dernier; m++) {
      // Le sol du monde suivant, de plus en plus présent autour de la frontière.
      const voile = document.createElement('canvas');
      voile.width = ctx.canvas.width;
      voile.height = ctx.canvas.height;
      const v = voile.getContext('2d')!;
      v.setTransform(ctx.getTransform());
      decor(m).sol(v, bas, haut, demi);
      const f = frontiere(m);
      const d = v.createLinearGradient(0, -f + FONDU, 0, -f - FONDU);
      d.addColorStop(0, 'rgba(0, 0, 0, 0)');
      d.addColorStop(1, '#000');
      v.globalCompositeOperation = 'destination-in';
      v.fillStyle = d;
      v.fillRect(-demi - 2, -haut - 2, 2 * demi + 4, haut - bas + 4);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(voile, 0, 0);
      ctx.restore();
    }
    // Du plus loin au plus près : le monde du haut d'abord.
    for (let m = mondeEn(haut); m >= mondeEn(bas - 260); m--)
      decor(m).village(ctx, bas, haut, demi, [m ? frontiere(m) : -Infinity, frontiere(m + 1)]);
  }
}
