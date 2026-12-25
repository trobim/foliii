import { describe, expect, it } from 'vitest';
import type { ObjetId } from '@foliii/content';
import {
  GENRE_JEU,
  HAUTEUR_SOL_DOUX,
  cacheDans,
  PLACE_BAIN,
  cheminDepuis,
  choisirLieu,
  hauteurSaut,
  itineraire,
  lieuxDeJeu,
  segmentLibre,
  surEmprise,
  type LieuJeu,
} from './jeuxScene';
import {
  casesOccupees,
  placementDepart,
  surCaseOccupee,
  type PlacementEnScene,
} from './placementScene';

const TAILLE = 12;
const auMilieu = () => 0.5;

function lieux(p: PlacementEnScene, taille = TAILLE, sauf: ObjetId | null = null): LieuJeu[] {
  return lieuxDeJeu(p, casesOccupees(p, taille), taille, sauf);
}

/** La ferme de départ (12 × 12), plus un objet posé à (i, j) avec cette rotation. */
function avec(objet: ObjetId, i: number, j: number, rotation: 0 | 1 | 2 | 3 = 0) {
  const p = placementDepart(undefined, TAILLE);
  const placement: PlacementEnScene = {
    disposition: { ...p.disposition, [objet]: { i, j, rotation } },
    presents: [...p.presents, objet],
  };
  const l = lieux(placement).find((x) => x.objet === objet);
  expect(l, objet).toBeDefined();
  return { placement, lieu: l! };
}

describe('lieux où les cochons d’Inde mangent, boivent et jouent', () => {
  it('ferme de départ : on mange au foin et à la gamelle, on boit au biberon ; pas à la cabane', () => {
    const genres = lieux(placementDepart(undefined, 8), 8).map((l) => `${l.objet}:${l.genre}`);
    expect(genres).toEqual(
      expect.arrayContaining(['foin:manger', 'gamelle:manger', 'biberon:boire']),
    );
    expect(genres.some((g) => /^(cabane|nid|piquou|boite)/.test(g))).toBe(false);
  });

  it('les entrées sont des cases libres, collées à l’objet', () => {
    for (const taille of [8, 12]) {
      const p = placementDepart(undefined, taille);
      const prises = casesOccupees(p, taille);
      for (const l of lieux(p, taille)) {
        for (const { point, sortie } of l.entrees) {
          expect(surCaseOccupee(prises, point[0], point[1], 0.4, taille)).toBe(false);
          expect(surEmprise(l, point[0], point[1])).toBe(false);
          // Un pas vers l'objet (à l'opposé de la sortie) tombe dessus.
          expect(surEmprise(l, point[0] - sortie[0] * 0.9, point[1] - sortie[1] * 0.9)).toBe(true);
        }
      }
    }
  });

  it('boire : devant l’entrée, tourné vers l’objet', () => {
    const l = lieux(placementDepart(undefined, 8), 8).find((x) => x.objet === 'biberon')!;
    const c = cheminDepuis(l, 0, auMilieu);
    expect(c.points).toEqual([l.entrees[0]!.point]);
    expect(c.arret).toBe(0);
    // Le biberon a son bec devant (+z) : on le regarde vers −z.
    expect(Math.abs(Math.cos(c.angle) + 1)).toBeLessThan(1e-9);
  });

  it('cachette : entre, se cache au milieu, ressort par la même case', () => {
    const { lieu } = avec('cachetteFoin', 4, 6);
    const c = cheminDepuis(lieu, 0, auMilieu);
    const [entree, milieu, sortie] = c.points;
    expect(sortie).toEqual(entree);
    expect(cacheDans(lieu, milieu![0], milieu![1])).toBe(true);
    expect(cacheDans(lieu, entree![0], entree![1])).toBe(false);
    expect(c.arret).toBe(1);
  });

  it('cachette maison : on n’entre que par sa porte de devant, qui tourne avec elle', () => {
    const { lieu } = avec('cachetteMaison', 4, 6);
    expect(lieu.entrees.length).toBeGreaterThan(0);
    for (const e of lieu.entrees) expect(e.sortie).toEqual([0, 1]);
    // Un quart de tour horaire : le devant passe à gauche (−x).
    const tourne = avec('cachetteMaison', 4, 6, 1).lieu;
    for (const e of tourne.entrees) expect(e.sortie).toEqual([-1, 0]);
  });

  it('tunnel : d’un bout à l’autre, caché au milieu', () => {
    const { lieu } = avec('tunnel', 4, 6);
    const bouts = new Set(lieu.entrees.map((e) => e.sortie.join(',')));
    expect(bouts).toEqual(new Set(['-1,0', '1,0']));
    const n = lieu.entrees.findIndex((e) => e.sortie[0] === -1);
    const c = cheminDepuis(lieu, n, auMilieu);
    expect(c.points[0]![0]).toBeLessThan(lieu.emprise.x);
    expect(c.points[2]![0]).toBeGreaterThan(lieu.emprise.x);
    expect(cacheDans(lieu, lieu.emprise.x, lieu.emprise.z)).toBe(true);
  });

  it('tunnel tourné d’un quart de tour : les bouts suivent', () => {
    const { lieu } = avec('tunnel', 4, 6, 1);
    for (const e of lieu.entrees) expect(e.sortie[0]).toBe(0);
  });

  it('sol tout doux : allongé dessus, à une hauteur, sans être caché', () => {
    const { lieu } = avec('solDoux', 4, 6);
    const c = cheminDepuis(lieu, 0, auMilieu);
    const place = c.points[c.arret]!;
    expect(c.hauteur).toBe(HAUTEUR_SOL_DOUX);
    expect(surEmprise(lieu, place[0], place[1])).toBe(true);
    expect(cacheDans(lieu, place[0], place[1])).toBe(false);
  });

  it('aire de jeu : un tour complet quand c’est libre, sinon des allers-retours le long du côté', () => {
    // Seule dans la ferme : toute la place pour le tour.
    const base = placementDepart(undefined, TAILLE);
    const placement: PlacementEnScene = {
      disposition: { ...base.disposition, aireJeu: { i: 4, j: 5, rotation: 0 } },
      presents: ['aireJeu'],
    };
    const lieu = lieux(placement).find((l) => l.objet === 'aireJeu')!;
    expect(lieu.tour).not.toBeNull();
    // Avec des objets tout autour, pas de tour.
    expect(avec('aireJeu', 4, 6).lieu.tour).toBeNull();
    const c = cheminDepuis(lieu, 0, auMilieu);
    expect(c.points.at(-1)).toEqual(c.points[1]);
    const prises = casesOccupees(placement, TAILLE);
    for (let k = 1; k < c.points.length - 1; k++) {
      expect(segmentLibre(prises, c.points[k]!, c.points[k + 1]!, TAILLE)).toBe(true);
    }
    const sansTour = cheminDepuis({ ...lieu, tour: null }, 0, auMilieu);
    for (const p of sansTour.points) expect(surEmprise(lieu, p[0], p[1])).toBe(false);
  });

  it('fontaine : une place pour se baigner (devant ou derrière), une pour boire (sur les côtés)', () => {
    const { placement } = avec('fontaine', 5, 5);
    const places = lieux(placement).filter((l) => l.objet === 'fontaine');
    expect(places.map((l) => l.genre).sort()).toEqual(['bain', 'boire']);
    expect(new Set(places.map((l) => l.cle)).size).toBe(2);
    const bain = places.find((l) => l.genre === 'bain')!;
    const bord = places.find((l) => l.genre === 'boire')!;
    for (const e of bain.entrees) expect(e.sortie[0]).toBe(0);
    for (const e of bord.entrees) expect(e.sortie[1]).toBe(0);
    // Le baigneur est dans l'eau, à côté du pied de la carotte ; le buveur reste dehors, cabré.
    const b = cheminDepuis(bain, 0, auMilieu);
    const place = b.points[b.arret]!;
    expect(Math.hypot(place[0] - bain.emprise.x, place[1] - bain.emprise.z)).toBeCloseTo(
      PLACE_BAIN,
    );
    const c = cheminDepuis(bord, 0, auMilieu);
    expect(c.cabre).toBeGreaterThan(0);
    const auBord = c.points[c.arret]!;
    expect(surEmprise(bord, auBord[0], auBord[1])).toBe(false);
  });

  it('fontaine et roue : il saute par-dessus le bord, et repart du sol', () => {
    for (const [objet, genre] of [
      ['fontaine', 'bain'],
      ['grandeRoue', 'roue'],
    ] as const) {
      const { placement } = avec(objet, 5, 5);
      const lieu = lieux(placement).find((l) => l.genre === genre)!;
      const c = cheminDepuis(lieu, 0, auMilieu);
      const [entree, place] = [c.points[0]!, c.points[c.arret]!];
      const h = (u: number) =>
        hauteurSaut(
          lieu,
          entree[0] + (place[0] - entree[0]) * u,
          entree[1] + (place[1] - entree[1]) * u,
        )!;
      const hauteurs = Array.from({ length: 41 }, (_, k) => h(k / 40));
      expect(hauteurs[0]).toBeCloseTo(0, 1);
      expect(Math.max(...hauteurs)).toBeGreaterThan(hauteurs.at(-1)!);
      // Aucun à-coup : jamais plus d'un petit cran entre deux points voisins.
      for (let k = 1; k < hauteurs.length; k++) {
        expect(Math.abs(hauteurs[k]! - hauteurs[k - 1]!)).toBeLessThan(0.13);
      }
    }
    expect(hauteurSaut(avec('tunnel', 4, 6).lieu, 0, 0)).toBeNull();
  });

  it('grande roue : par devant, au milieu ; il court vers la droite ou la gauche du tambour', () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const { lieu } = avec('grandeRoue', 5, 5, rotation);
      expect(lieu.entrees).toHaveLength(1);
      const [sx, sz] = lieu.entrees[0]!.sortie;
      for (const hasard of [0.2, 0.8]) {
        const c = cheminDepuis(lieu, 0, () => hasard);
        expect(Math.abs(c.sens!)).toBe(1);
        // Son regard est en travers de l'entrée ; `sens` 1 : la droite de l'objet vu de devant.
        const regard = [Math.sin(c.angle), Math.cos(c.angle)] as const;
        expect(regard[0] * sx + regard[1] * sz).toBeCloseTo(0);
        expect((regard[0] * sz - regard[1] * sx) * c.sens!).toBeCloseTo(1);
      }
    }
  });

  it('serre : on la renifle par devant, sans entrer', () => {
    const { lieu } = avec('serre', 4, 6);
    expect(lieu.genre).toBe('renifler');
    for (const e of lieu.entrees) expect(e.sortie).toEqual([0, 1]);
    expect(cheminDepuis(lieu, 0, auMilieu).points).toHaveLength(1);
  });

  it('l’objet soulevé pendant un déplacement n’est plus un lieu', () => {
    const p = placementDepart(undefined, 8);
    expect(lieux(p, 8, 'foin').some((l) => l.objet === 'foin')).toBe(false);
  });

  it('un lieu pris par un copain n’est pas choisi ; aucun libre : null', () => {
    const tous = lieux(placementDepart(undefined, 8), 8);
    const reserves = new Map(tous.slice(1).map((l) => [l.cle, 'autre']));
    expect(choisirLieu(tous, reserves, 'moi', 0, 0, () => 0.99)?.lieu.cle).toBe(tous[0]!.cle);
    reserves.set(tous[0]!.cle, 'autre');
    expect(choisirLieu(tous, reserves, 'moi', 0, 0, () => 0.5)).toBeNull();
  });

  it('chaque genre a un objet', () => {
    expect(new Set(Object.values(GENRE_JEU))).toEqual(
      new Set([
        'manger',
        'boire',
        'cachette',
        'tunnel',
        'ronger',
        'sieste',
        'course',
        'bain',
        'roue',
        'renifler',
      ]),
    );
  });

  it('itinéraire : contourne les objets jusqu’au biberon du fond (ferme de 8)', () => {
    const p = placementDepart(undefined, 8);
    const prises = casesOccupees(p, 8);
    const biberon = lieux(p, 8).find((l) => l.objet === 'biberon')!;
    // Départ sur une case libre (le petit pot n° 2 occupe la case voisine de l'ancien départ).
    const depart = [0.5, 2.5] as const;
    const arrivee = biberon.entrees[0]!.point;
    const route = itineraire(prises, depart, arrivee, 8);
    expect(route).not.toBeNull();
    expect(route!.at(-1)).toEqual(arrivee);
    let ici: readonly [number, number] = depart;
    for (const pt of route!) {
      expect(segmentLibre(prises, ici, pt, 8)).toBe(true);
      ici = pt;
    }
  });

  it('itinéraire tout droit quand rien ne gêne', () => {
    expect(itineraire(new Set(), [0, 0], [1, 1], 8)).toEqual([[1, 1]]);
  });
});
