import { adresse, paysage } from './images';
import { mondeDe, NB_MONDES, PAR_MONDE } from './jeu/mondes';
import { niveauEnCours, type Progression } from './regles';
import { MOTS } from './textes';

/** Un point du paysage étroit, dans un cadre de 392 sur 702. */
type Point = readonly [x: number, y: number];
const CADRE = { l: 392, h: 702 } as const;
/**
 * Un paysage peint par monde, de bas en haut : ses cinq niveaux sur la route, et l'endroit de la
 * route, juste avant chacun, où le tricycle attend.
 */
const PLACES: readonly (readonly (readonly [niveau: Point, tricycle: Point])[])[] = [
  [
    [
      [240, 560],
      [212, 640],
    ],
    [
      [108, 420],
      [172, 480],
    ],
    [
      [110, 268],
      [190, 318],
    ],
    [
      [308, 180],
      [236, 236],
    ],
    [
      [165, 95],
      [236, 146],
    ],
  ],
  [
    [
      [292, 570],
      [218, 640],
    ],
    [
      [110, 440],
      [200, 488],
    ],
    [
      [252, 374],
      [178, 382],
    ],
    [
      [305, 195],
      [220, 248],
    ],
    [
      [122, 90],
      [205, 116],
    ],
  ],
  [
    [
      [255, 555],
      [228, 640],
    ],
    [
      [115, 425],
      [190, 482],
    ],
    [
      [252, 320],
      [184, 376],
    ],
    [
      [310, 185],
      [240, 248],
    ],
    [
      [150, 105],
      [232, 138],
    ],
  ],
  [
    [
      [262, 560],
      [222, 640],
    ],
    [
      [105, 425],
      [204, 478],
    ],
    [
      [98, 290],
      [178, 336],
    ],
    [
      [290, 158],
      [276, 226],
    ],
    [
      [156, 112],
      [222, 144],
    ],
  ],
  [
    [
      [280, 612],
      [212, 664],
    ],
    [
      [288, 452],
      [300, 520],
    ],
    [
      [190, 338],
      [245, 398],
    ],
    [
      [90, 190],
      [128, 262],
    ],
    [
      [172, 42],
      [110, 106],
    ],
  ],
];

/** Dès cette largeur, les paysages ont leurs côtés peints et vont d'un bord à l'autre. */
const LARGE = 600;
/** Un paysage aux côtés peints est tant de fois plus large que l'étroit. */
const COTES = 2.4;
/** Ce qu'on voit sous le tout premier niveau : la fin du monde d'avant, sans numéros. */
const SOUS = 120;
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

/** Les mondes peints, l'un dans l'autre, sans fin : une pierre par niveau. */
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
    this.etages.style.setProperty('--k', String(Math.min(1.4, large / CADRE.l)));
    this.terres.clear();
    this.etages.replaceChildren();
    // Le niveau en cours arrive au milieu de l'écran.
    const y = PLACES[monde(terre)]![(ici - 1) % PAR_MONDE]![0][1];
    this.cadre.scrollTop = this.dessus(terre) + (y / CADRE.h) * this.haut - h / 2;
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
        .map(([pierre, tricycle], i) => {
          const n = t * PAR_MONDE + i + 1;
          const q = etoiles[n - 1] ?? 0;
          const rang = [1, 2, 3]
            .map((r) => `<img src="${adresse(r > q ? 'etoile-vide' : 'etoile')}" alt="" />`)
            .join('');
          return (
            `<button type="button" class="pierre${n === ici ? ' ici' : ''}" data-niveau="${n}"` +
            ` data-lieu="${pierre}"${n > ici ? ' disabled' : ''}` +
            ` aria-label="${MOTS.niveau(n)}${q ? `, ${MOTS.sur(q, 3)}` : ''}">${n}` +
            `${q ? `<span class="etoiles">${rang}</span>` : ''}</button>` +
            (n === ici
              ? `<div class="attend" data-lieu="${tricycle}"><img src="${adresse('avant')}" alt="" />` +
                `<img src="${adresse('carriole')}" alt="" />` +
                `<i>${`<img src="${adresse('popcorn-1')}" alt="" />`.repeat(5)}</i></div>`
              : '')
          );
        })
        .join('');
    // Placés par le code : la sécurité du site (CSP) refuse les `style="…"` écrits dans le HTML.
    for (const o of e.querySelectorAll<HTMLElement>('[data-lieu]')) {
      const [x, y] = o.dataset.lieu!.split(',').map(Number) as [number, number];
      o.style.left = `${(x / CADRE.l) * 100}%`;
      o.style.top = `${(y / CADRE.h) * 100}%`;
    }
    return e;
  }
}
