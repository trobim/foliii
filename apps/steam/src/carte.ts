import { adresse, paysage } from './images';
import {
  aCitrouille,
  mondeDe,
  NB_MONDES,
  niveauEnCours,
  PAR_MONDE,
  type Progression,
} from './regles';
import { MOTS } from './textes';

/** Un point du paysage étroit, en centièmes de sa largeur et de sa hauteur. */
type Point = readonly [x: number, y: number];
const CADRE = { l: 1000, h: 1792 } as const;
/** Les cinq niveaux de chaque monde peint, sur la voie, de bas en haut. */
const PLACES: readonly (readonly Point[])[] = [
  [
    [47.4, 88.8],
    [22.7, 67.8],
    [24.1, 49.8],
    [71.1, 37.8],
    [36.2, 17.5],
  ],
  [
    [60.3, 92.8],
    [77.0, 74.8],
    [61.7, 55.3],
    [36.2, 38.8],
    [22.7, 20.0],
  ],
  [
    [61.7, 90.8],
    [77.0, 73.5],
    [61.7, 54.8],
    [37.5, 39.8],
    [24.6, 21.0],
  ],
];
/** Popcorn attend sur la voie, près du niveau d'avant ; au tout début du monde, à côté du premier. */
function attente(m: number, i: number): Point {
  const [x, y] = PLACES[m]![i]!;
  const avant = PLACES[m]![i - 1];
  return avant ? [x + (avant[0] - x) * 0.58, y + (avant[1] - y) * 0.58] : [x - 24, y + 4];
}

/** Dès cette largeur, les paysages ont leurs côtés peints et vont d'un bord à l'autre. */
const LARGE = 600;
/** Un paysage aux côtés peints est tant de fois plus large que l'étroit. */
const COTES = 2.4;
/** Ce qu'on voit sous le tout premier niveau : la fin du monde d'avant, sans numéros. */
const SOUS = 90;
/** Mondes fermés qu'on peut déjà aller regarder : deux tours complets. */
const DEVANT = 2 * NB_MONDES;

const monde = (terre: number): number => (terre + NB_MONDES) % NB_MONDES;
const estLarge = (): boolean => window.innerWidth >= LARGE;

/** Les paysages du niveau en cours et du suivant, déjà là quand la carte s'ouvre. */
export async function preparerCarte(niveau: number): Promise<void> {
  const t = mondeDe(niveau);
  await Promise.all(
    [t, t + 1].map(async (terre) => {
      const img = new Image();
      img.src = paysage(monde(terre), estLarge());
      // Sans lui, la carte montre une couleur unie : on peut jouer quand même.
      await img.decode().catch(() => undefined);
    }),
  );
}

/** Les mondes peints, l'un dans l'autre, sans fin : une roue dentée par niveau. */
export class Carte {
  private progression: Progression | null = null;
  /** Les terres dans la page, par numéro ; -1 est celle d'avant le premier niveau. */
  private readonly terres = new Map<number, HTMLElement>();
  /** Hauteur d'une terre et de la page, en pixels. */
  private haut = 0;
  private page = 0;

  constructor(
    private readonly cadre: HTMLElement,
    private readonly etages: HTMLElement,
    private readonly lancer: (niveau: number) => void,
  ) {
    new ResizeObserver(() => {
      if (this.progression) this.montrer(this.progression);
    }).observe(cadre);
    cadre.addEventListener('scroll', () => this.poser(), { passive: true });
    etages.addEventListener('click', (e) => {
      const n = (e.target as Element).closest<HTMLElement>('[data-niveau]')?.dataset.niveau;
      if (n) this.lancer(Number(n));
    });
  }

  montrer(progression: Progression): void {
    this.progression = progression;
    const { clientWidth: l, clientHeight: h } = this.cadre;
    if (!l || !h) return;
    const large = estLarge() ? Math.max(480, Math.ceil(l / COTES)) : l;
    const ici = niveauEnCours(progression);
    const terre = mondeDe(ici);
    this.haut = Math.round((large * CADRE.h) / CADRE.l);
    this.page = SOUS + (terre + 1 + DEVANT) * this.haut;
    this.etages.style.height = `${this.page}px`;
    this.etages.style.setProperty('--l', `${large}px`);
    this.etages.style.setProperty('--k', String(Math.min(1.4, large / 392)));
    this.terres.clear();
    this.etages.replaceChildren();
    // Le niveau en cours arrive au milieu de l'écran.
    const y = PLACES[monde(terre)]![(ici - 1) % PAR_MONDE]![1];
    this.cadre.scrollTop = this.dessus(terre) + (y / 100) * this.haut - h / 2;
    this.poser();
  }

  private dessus(terre: number): number {
    return this.page - SOUS - (terre + 1) * this.haut;
  }

  /** Le voyage n'a pas de fin, la mémoire du téléphone si : seules les terres proches existent. */
  private poser(): void {
    if (!this.haut) return;
    const { scrollTop, clientHeight } = this.cadre;
    const bas = this.page - SOUS;
    const marge = clientHeight;
    const premiere = Math.max(-1, Math.floor((bas - scrollTop - clientHeight - marge) / this.haut));
    const derniere = Math.min(
      Math.round(bas / this.haut) - 1,
      Math.floor((bas - scrollTop + marge) / this.haut),
    );
    for (const [t, e] of this.terres)
      if (t < premiere || t > derniere) {
        e.remove();
        this.terres.delete(t);
      }
    for (let t = premiere; t <= derniere; t++) {
      if (this.terres.has(t)) continue;
      const e = this.terre(t);
      this.terres.set(t, e);
      this.etages.append(e);
    }
  }

  private terre(t: number): HTMLElement {
    const { etoiles } = this.progression!;
    const ici = niveauEnCours(this.progression!);
    const m = monde(t);
    const e = document.createElement('div');
    e.className = `terre terre-${m}`;
    e.style.top = `${this.dessus(t)}px`;
    e.style.height = `${this.haut}px`;
    const large = estLarge();
    const niveaux = t < 0 ? [] : PLACES[m]!;
    e.innerHTML =
      `<img class="paysage${large ? ' large' : ''}" src="${paysage(m, large)}" alt="" decoding="async" />` +
      niveaux
        .map((lieu, i) => {
          const n = t * PAR_MONDE + i + 1;
          const q = etoiles[n - 1] ?? 0;
          const rang = [1, 2, 3]
            .map((r) => `<img src="${adresse(r > q ? 'prix-vide' : 'prix')}" alt="" />`)
            .join('');
          return (
            `<button type="button" class="plaque${n === ici ? ' ici' : ''}" data-niveau="${n}"` +
            ` data-lieu="${lieu}"${n > ici ? ' disabled' : ''}` +
            ` aria-label="${MOTS.niveau(n)}${q ? `, ${MOTS.sur(q, 3)}` : ''}">${n}` +
            `${aCitrouille(n) ? `<img class="boss" src="${adresse('citrouille')}" alt="" />` : ''}` +
            `${q ? `<span class="gagnes">${rang}</span>` : ''}</button>` +
            (n === ici
              ? `<img class="attend" data-lieu="${attente(m, i)}" src="${adresse('popcorn-face-1')}" alt="" />`
              : '')
          );
        })
        .join('');
    // Placés par le code : la sécurité du site (CSP) refuse les `style="…"` écrits dans le HTML.
    for (const o of e.querySelectorAll<HTMLElement>('[data-lieu]')) {
      const [x, y] = o.dataset.lieu!.split(',').map(Number) as [number, number];
      o.style.left = `${x}%`;
      o.style.top = `${y}%`;
    }
    return e;
  }
}
