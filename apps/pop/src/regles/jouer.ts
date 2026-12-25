import {
  aFaire,
  autour,
  colonne,
  coupsPossibles,
  dedans,
  duo,
  groupes,
  ligne,
  permis,
  place,
} from './grille';
import { Hasard } from './hasard';
import { CASES, CHALEUR, COLONNES, GEL_POUPI, LIGNES, POINTS, RECETTE } from './reglages';
import type { Aliment, Convive, Effet, Etape, Niveau, Partie, Piece, Sens, Special } from './types';

export function commencer(niveau: Niveau, coupsEnPlus = 0): Partie {
  return {
    niveau,
    grille: niveau.grille,
    feuilles: niveau.feuilles,
    sens: 'bas',
    convives: niveau.convives,
    coups: niveau.coups + coupsEnPlus,
    gel: 0,
    score: 0,
    alea: niveau.graine,
    prochainId: CASES,
    fin: null,
    gouter: false,
  };
}

export const piece = (id: number, aliment: Aliment | null, plus: Partial<Piece> = {}): Piece => ({
  id,
  aliment,
  special: null,
  prise: null,
  objet: null,
  chaleur: 0,
  ...plus,
});

/** Mélange les aliments sans toucher aux objets ni à ce qui est pris, jusqu'à ce qu'on puisse jouer. */
export function melanger(
  grille: readonly (Piece | null)[],
  h: Hasard,
  aliments: readonly Aliment[],
): (Piece | null)[] {
  const libres = grille.flatMap((p, i) => (p && !p.objet && !p.prise ? [i] : []));
  let g = [...grille];
  for (let essai = 0; essai < 300; essai++) {
    const pieces = h.melanger(libres.map((i) => grille[i]!));
    g = [...grille];
    libres.forEach((i, k) => (g[i] = pieces[k]!));
    // Trop peu de chaque sorte pour un coup : on change aussi des aliments.
    if (essai > 60)
      for (const i of libres)
        if (g[i]!.special === null) g[i] = { ...g[i]!, aliment: h.choisir(aliments) };
    if (groupes(g).length === 0 && coupsPossibles(g).length > 0) break;
  }
  return g;
}

/** Déroule un coup jusqu'au bout. `filmer` : false pour le robot, qui n'a pas besoin des images. */
class Tour {
  grille: (Piece | null)[];
  feuilles: boolean[];
  readonly sens: Sens;
  /** Une liane a été coupée pendant ce coup. */
  coupe = false;
  convives: Convive[];
  score: number;
  gel: number;
  id: number;
  suite = 0;
  readonly h: Hasard;
  readonly etapes: Etape[] = [];

  constructor(
    readonly partie: Partie,
    readonly filmer: boolean,
  ) {
    this.grille = [...partie.grille];
    this.feuilles = [...partie.feuilles];
    this.sens = partie.sens;
    this.convives = [...partie.convives];
    this.score = partie.score;
    this.gel = partie.gel;
    this.id = partie.prochainId;
    this.h = new Hasard(partie.alea);
  }

  noter(genre: Etape['genre'], plus: Partial<Etape> = {}): void {
    if (!this.filmer) return;
    this.etapes.push({
      genre,
      grille: [...this.grille],
      feuilles: [...this.feuilles],
      sens: this.sens,
      convives: [...this.convives],
      score: this.score,
      gel: this.gel,
      manges: [],
      effets: [],
      ...plus,
    });
  }

  /** Cases touchées par une pièce spéciale qui se déclenche en `i`. */
  private souffle(i: number, special: Special, effets: Effet[]): number[] {
    const [l, c] = [ligne(i), colonne(i)];
    if (special === 'botte-h') {
      effets.push({ genre: 'botte', i, sens: 'h' });
      return Array.from({ length: COLONNES }, (_, k) => place(l, k));
    }
    if (special === 'botte-v') {
      effets.push({ genre: 'botte', i, sens: 'v' });
      return Array.from({ length: LIGNES }, (_, k) => place(k, c));
    }
    if (special === 'mais') {
      effets.push({ genre: 'mais', i, rayon: 1 });
      return this.carre(i, 1);
    }
    // Un arc-en-ciel touché par un autre effet emporte l'aliment le plus présent.
    const compte = new Map<Aliment, number[]>();
    this.grille.forEach((p, k) => {
      if (p?.aliment) compte.set(p.aliment, [...(compte.get(p.aliment) ?? []), k]);
    });
    const cases = [...compte.values()].sort((a, b) => b.length - a.length)[0] ?? [];
    effets.push({ genre: 'arc', i, cases });
    return cases;
  }

  carre(i: number, r: number): number[] {
    const sortie: number[] = [];
    for (let l = ligne(i) - r; l <= ligne(i) + r; l++)
      for (let c = colonne(i) - r; c <= colonne(i) + r; c++)
        if (dedans(l, c)) sortie.push(place(l, c));
    return sortie;
  }

  /**
   * Fait éclater des cases, avec toutes les réactions en chaîne. `alignees` : celles qui cassent
   * les pots voisins et chauffent les grains. `naissances` : pièces spéciales qui apparaissent à la place.
   */
  eclater(
    cases: Iterable<number>,
    options: {
      genre?: 'eclat' | 'pouvoir';
      alignees?: Iterable<number>;
      naissances?: ReadonlyMap<number, Piece>;
      effets?: Effet[];
      fort?: boolean;
      plus?: Partial<Etape>;
    } = {},
  ): void {
    const { genre = 'eclat', naissances, effets = [], fort = false, plus } = options;
    const manges: { i: number; id: number; pour: number | null }[] = [];
    const vues = new Set<number>();
    const file = [...cases];
    for (const v of new Set([...(options.alignees ?? [])].flatMap(autour))) {
      const p = this.grille[v];
      if (p?.objet === 'pot') file.push(v);
      if (p?.objet !== 'grain') continue;
      this.grille[v] = { ...p, chaleur: p.chaleur + 1 };
      if (p.chaleur + 1 >= CHALEUR) file.push(v);
    }
    while (file.length > 0) {
      const i = file.pop()!;
      const p = this.grille[i];
      // Rien ne casse une pastèque ni une étoile : elles sortent par le bord.
      if (!p || vues.has(i) || p.objet === 'pasteque' || p.objet === 'etoile') continue;
      vues.add(i);
      this.feuilles[i] = false;
      if (p.prise === 'liane') this.coupe = true;
      if (p.prise && !fort) {
        this.grille[i] = { ...p, prise: null };
        continue;
      }
      if (p.objet === 'grain') {
        effets.push({ genre: 'mais', i, rayon: 1 });
        file.push(...this.carre(i, 1));
      }
      if (p.special) file.push(...this.souffle(i, p.special, effets));
      manges.push({ i, id: p.id, pour: this.nourrir(p.aliment) });
    }
    for (const { i } of manges) this.grille[i] = null;
    naissances?.forEach((p, i) => {
      if (this.grille[i] === null) this.grille[i] = p;
    });
    const gain =
      manges.length * POINTS.piece * (1 + this.suite * POINTS.suite) +
      effets.length * POINTS.special +
      (genre === 'pouvoir' ? POINTS.pouvoir : 0);
    this.score += Math.round(gain / 10) * 10;
    this.suite++;
    this.noter(genre, { manges, effets, ...plus });
  }

  private nourrir(aliment: Aliment | null): number | null {
    if (aliment === null) return null;
    const k = this.convives.findIndex((c) => c.tours > 0 && c.envie === aliment && c.recu < c.faim);
    if (k < 0) return null;
    const c = this.convives[k]!;
    this.convives[k] = { ...c, recu: c.recu + 1 };
    return k;
  }

  /** Les cases d'une colonne, en partant du bord où ça tombe. */
  private pile(c: number): number[] {
    const { trous } = this.partie.niveau;
    return Array.from({ length: LIGNES }, (_, l) =>
      place(this.sens === 'bas' ? LIGNES - 1 - l : l, c),
    ).filter((i) => !trous[i]);
  }

  /** Les pastèques et les étoiles arrivées au bord s'en vont. */
  sortir(): boolean {
    const sorties = Array.from({ length: COLONNES }, (_, c) => this.pile(c)[0]).flatMap((i) => {
      const p = i === undefined ? null : this.grille[i];
      return p?.objet === 'pasteque' || p?.objet === 'etoile'
        ? [{ i: i!, id: p.id, pour: null }]
        : [];
    });
    if (sorties.length === 0) return false;
    for (const { i } of sorties) this.grille[i] = null;
    this.score += sorties.length * POINTS.pouvoir;
    this.noter('eclat', { manges: sorties });
    return true;
  }

  /** Sans coup de sécateur, les lianes gagnent une case. */
  pousser(): void {
    const { niveau } = this.partie;
    const reste = this.grille.flatMap((p, i) => (p?.prise === 'liane' ? [i] : []));
    const depart = aFaire('lianes', niveau);
    if (this.coupe || reste.length === 0 || reste.length >= depart + RECETTE.lianesEnPlus) return;
    const libres = reste.flatMap(autour).filter((i) => {
      const p = this.grille[i];
      return p && !p.objet && !p.prise && !p.special;
    });
    if (libres.length === 0) return;
    const i = this.h.choisir(libres);
    this.grille[i] = { ...this.grille[i]!, prise: 'liane' };
    this.noter('liane', { centre: i });
  }

  tomber(): void {
    const { aliments } = this.partie.niveau;
    for (let c = 0; c < COLONNES; c++) {
      const cases = this.pile(c);
      const reste = cases.flatMap((i) => this.grille[i] ?? []);
      cases.forEach((i, k) => {
        this.grille[i] = reste[k] ?? piece(this.id++, this.h.choisir(aliments));
      });
    }
    this.noter('chute');
  }

  /** Éclate les alignements. `ou` : les cases du coup, où naissent les pièces spéciales. */
  aligner(ou: readonly number[]): boolean {
    const trouves = groupes(this.grille);
    if (trouves.length === 0) return false;
    const cases = trouves.flatMap((g) => g.cases);
    const naissances = new Map<number, Piece>();
    for (const g of trouves) {
      const special: Special | null =
        Math.max(g.h, g.v) >= 5
          ? 'arc'
          : g.h >= 3 && g.v >= 3
            ? 'mais'
            : g.h === 4
              ? 'botte-h'
              : g.v === 4
                ? 'botte-v'
                : null;
      // Une pièce prise garde sa place : la spéciale naît à côté.
      const libres = g.cases.filter((i) => !this.grille[i]!.prise);
      const i = ou.find((o) => libres.includes(o)) ?? libres[Math.floor(libres.length / 2)];
      if (special && i !== undefined)
        naissances.set(i, piece(this.id++, special === 'arc' ? null : g.aliment, { special }));
    }
    this.eclater(cases, { alignees: cases, naissances });
    return true;
  }

  /** Le coup est un échange entre deux pièces spéciales (ou avec un arc-en-ciel). */
  duo(a: number, b: number): void {
    const [pa, pb] = [this.grille[a]!, this.grille[b]!];
    const effets: Effet[] = [];
    const cases = new Set<number>([a, b]);
    const neutre = (i: number) => (this.grille[i] = { ...this.grille[i]!, special: null });
    const deux = (s: Special) => pa.special === s && pb.special === s;
    const botte = [pa, pb].some((p) => p.special?.startsWith('botte'));
    if (deux('arc')) {
      this.grille.forEach((p, i) => p && cases.add(i));
      effets.push({ genre: 'arc', i: b, cases: [...cases] });
      neutre(a);
      neutre(b);
    } else if (pa.special === 'arc' || pb.special === 'arc') {
      const [arc, autre] = pa.special === 'arc' ? [a, pb] : [b, pa];
      const touches: number[] = [];
      this.grille.forEach((p, i) => {
        if (p?.aliment !== autre.aliment) return;
        touches.push(i);
        // Avec une spéciale, tout l'aliment devient cette spéciale… et part avec.
        if (autre.special && !p.special && !p.prise)
          this.grille[i] = {
            ...p,
            special:
              autre.special === 'mais' ? 'mais' : touches.length % 2 === 0 ? 'botte-h' : 'botte-v',
          };
      });
      touches.forEach((i) => cases.add(i));
      neutre(arc);
      effets.push({ genre: 'arc', i: arc, cases: touches });
    } else {
      neutre(a);
      neutre(b);
      const [l, c] = [ligne(b), colonne(b)];
      const large = botte && [pa, pb].some((p) => p.special === 'mais') ? 1 : 0;
      if (!botte) {
        this.carre(b, 2).forEach((i) => cases.add(i));
        effets.push({ genre: 'mais', i: b, rayon: 2 });
      } else
        for (let d = -large; d <= large; d++) {
          for (let k = 0; k < COLONNES; k++) if (dedans(l + d, k)) cases.add(place(l + d, k));
          for (let k = 0; k < LIGNES; k++) if (dedans(k, c + d)) cases.add(place(k, c + d));
          if (dedans(l + d, c)) effets.push({ genre: 'botte', i: place(l + d, c), sens: 'h' });
          if (dedans(l, c + d)) effets.push({ genre: 'botte', i: place(l, c + d), sens: 'v' });
        }
    }
    this.eclater(cases, { effets });
  }

  /** Un ventre est plein : le cochon d'Inde fait son grand pop, puis a envie d'autre chose. */
  pouvoir(): boolean {
    const k = this.convives.findIndex((c) => c.tours > 0 && c.recu >= c.faim);
    if (k < 0) return false;
    const c = this.convives[k]!;
    const { aliments } = this.partie.niveau;
    const prises = this.convives.flatMap((x, n) => (n === k || x.tours > 0 ? [x.envie] : []));
    const libres = aliments.filter((a) => !prises.includes(a));
    this.convives[k] = { ...c, tours: c.tours - 1, recu: 0, envie: this.h.choisir(libres) };
    const l = 2 + this.h.entier(LIGNES - 4);
    const col = 2 + this.h.entier(COLONNES - 4);
    const centre = place(l, col);
    let cases: number[] = [];
    if (c.qui === 'popcorn')
      cases = this.carre(centre, 2).filter(
        (i) => (ligne(i) - l) ** 2 + (colonne(i) - col) ** 2 < 6,
      );
    if (c.qui === 'chocolat')
      for (let n = 0; n < LIGNES; n++) cases.push(place(n, col), place(n, col + 1));
    if (c.qui === 'mimou') cases = [...this.carre(centre, 1), ...this.prises()];
    if (c.qui === 'poupi') this.gel += GEL_POUPI;
    this.eclater(cases, {
      genre: 'pouvoir',
      fort: true,
      plus: { convive: k, centre },
    });
    return true;
  }

  private prises(): number[] {
    return this.grille.flatMap((p, i) => (p?.prise ? [i] : []));
  }

  get fini(): boolean {
    return (
      this.convives.every((c) => c.tours === 0) && aFaire(this.partie.niveau.mission, this) === 0
    );
  }

  derouler(ou: readonly number[]): void {
    let coup = ou;
    // Le plateau se calme toujours, mais on ne tourne jamais sans fin.
    for (let n = 0; n < 200; n++) {
      if (!this.aligner(coup) && !this.sortir() && !this.pouvoir()) break;
      coup = [];
      this.tomber();
      if (this.fini) break;
    }
  }
}

/** Reprend une partie perdue avec quelques coups de plus. */
export function continuer(partie: Partie, coups: number): Partie {
  const h = new Hasard(partie.alea);
  const grille =
    coupsPossibles(partie.grille).length === 0
      ? melanger(partie.grille, h, partie.niveau.aliments)
      : partie.grille;
  return { ...partie, grille, alea: h.etat, coups, fin: null, gouter: true };
}

/** Joue un coup. null : cet échange ne donne rien. */
export function jouer(
  partie: Partie,
  a: number,
  b: number,
  filmer = true,
): { partie: Partie; etapes: Etape[] } | null {
  if (partie.fin || !permis(partie.grille, a, b)) return null;
  const t = new Tour(partie, filmer);
  const [pa, pb] = [t.grille[a]!, t.grille[b]!];
  t.grille[a] = pb;
  t.grille[b] = pa;
  t.noter('echange');
  // Le coup se paie avant ses cadeaux : le gel gagné pendant ce coup sert aux suivants.
  const gratuit = t.gel > 0;
  if (gratuit) t.gel--;
  if (duo(pa, pb)) {
    t.duo(a, b);
    t.tomber();
  }
  t.derouler([b, a]);
  if (!t.fini) t.pousser();
  const coups = partie.coups - (gratuit ? 0 : 1);
  const fin = t.fini ? 'gagne' : coups <= 0 && t.gel === 0 ? 'perdu' : null;
  if (fin === null && coupsPossibles(t.grille).length === 0) {
    t.grille = melanger(t.grille, t.h, partie.niveau.aliments);
    t.noter('melange');
  }
  return {
    etapes: t.etapes,
    partie: {
      ...partie,
      grille: t.grille,
      feuilles: t.feuilles,
      sens: partie.niveau.mission === 'etoiles' && partie.sens === 'bas' ? 'haut' : 'bas',
      convives: t.convives,
      coups,
      gel: t.gel,
      score: t.score + (fin === 'gagne' ? coups * POINTS.coupRestant : 0),
      alea: t.h.etat,
      prochainId: t.id,
      fin,
    },
  };
}
