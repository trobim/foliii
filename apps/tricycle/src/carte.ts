import { adresse, type Planche } from './images';
import { Decor, ombre, type Monde } from './jeu/decor';
import { DERNIER_NIVEAU, milieu, niveauEnCours, type Progression } from './regles';
import { MOTS } from './textes';

/** La route de la carte tourne plus que celle des niveaux. */
const MONDE: Monde = { graine: 377, virages: 96 };
/** Le premier niveau, puis l'écart entre deux, en pas. */
const DEPART = 900;
const ECART = 142;
const BAS = 150;
const HAUT = 170;
const LARGE = 412;

/** Le village vu de haut : la même route que dans le jeu, une pierre par niveau. */
export class Carte {
  private progression: Progression | null = null;
  constructor(
    private readonly cadre: HTMLElement,
    private readonly etages: HTMLElement,
    private readonly images: Planche,
    private readonly lancer: (niveau: number) => void,
  ) {
    new ResizeObserver(() => {
      if (this.progression) this.montrer(this.progression);
    }).observe(cadre);
    etages.addEventListener('click', (e) => {
      const n = (e.target as Element).closest<HTMLElement>('[data-niveau]')?.dataset.niveau;
      if (n) this.lancer(Number(n));
    });
  }

  montrer(progression: Progression): void {
    this.progression = progression;
    const { clientWidth: l, clientHeight: h } = this.cadre;
    if (!l || !h) return;
    // Sur une tablette, tout le village tient presque à l’écran.
    const k = Math.min(
      1.35,
      l / LARGE,
      Math.max(1, h / (BAS + ECART * (DERNIER_NIVEAU - 1) + HAUT)),
    );
    const haut = Math.max(h, (BAS + ECART * (DERNIER_NIVEAU - 1) + HAUT) * k);
    const bas =
      DEPART - BAS - Math.max(0, haut / k - BAS - HAUT - ECART * (DERNIER_NIVEAU - 1)) / 2;
    const toile = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    toile.width = Math.round(l * dpr);
    toile.height = Math.round(haut * dpr);
    const ctx = toile.getContext('2d')!;
    ctx.scale(k * dpr, k * dpr);
    ctx.translate(l / k / 2, haut / k + bas);
    const decor = new Decor(MONDE, this.images, ctx);
    const vue = [bas - 4, bas + haut / k + 4, l / k / 2 + 2] as const;
    decor.sol(ctx, ...vue);
    decor.village(ctx, ...vue);

    const ici = niveauEnCours(progression);
    // Le tricycle attend à côté du niveau à jouer.
    const la = DEPART + (ici - 1) * ECART;
    ctx.drawImage(ombre, milieu(MONDE, la) - 100, -la - 34, 78, 92);
    ctx.drawImage(this.images.prendre('avant'), milieu(MONDE, la) - 92, -la - 50, 52, 75);
    ctx.drawImage(this.images.prendre('carriole'), milieu(MONDE, la) - 98, -la + 12, 64, 38);
    const pierres = Array.from({ length: DERNIER_NIVEAU }, (_, i) => {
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
    this.etages.replaceChildren(toile, ...pierres);
    // Le niveau en cours arrive au milieu de l'écran.
    this.cadre.scrollTop = parseFloat(pierres[ici - 1]!.style.top) - h / 2;
  }
}
