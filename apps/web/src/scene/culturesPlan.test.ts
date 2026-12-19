import { describe, expect, it } from 'vitest';
import {
  ARBRES_POTS,
  COTES_FERME,
  LEGUMES,
  PARCELLES_POTAGER,
  VERGER,
  type CoteFerme,
} from '@foliii/content';
import {
  arbresVerger,
  bandesFerme,
  casesCultures,
  repereParcelle,
  creerFerme,
  reparerCultures,
  type EtatArbre,
  type EtatParcelle,
  type Ferme,
} from '@foliii/game-core';
import {
  ARBRE_ADULTE,
  DECOR_POTAGER,
  HAUT_POT,
  DECOR_VERGER,
  caseDeBande,
  centreCase,
  cleCultures,
  culturesPosees,
  decorBande,
  dessinArbre,
  dessinGardeManger,
  dessinParcelle,
  dessinPot,
  PETIT_POT,
  piecesValides,
  type Piece,
} from './culturesPlan';
import { culturesEnScene, marcheEnScene } from './marcheScene';
import { bandesDeCle, bandesDeFerme, cleBandes, formeDe } from './formeScene';
import { planDe } from './plan';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const TAILLES = [8, 10, 12, 14] as const;

/** Une ferme de cabane de taille `taille` avec ces extensions sur ces côtés. */
function ferme(
  ext: Partial<Record<'enclos' | 'potager' | 'verger', CoteFerme>>,
  taille = 8,
): Ferme {
  const evolutions = (['cabane', 'cabaneEtage', 'cabaneManoir'] as const).slice(
    0,
    (taille - 8) / 2,
  );
  const f = creerFerme(0);
  return reparerCultures({
    ...f,
    achats: [...f.achats, ...evolutions, ...(Object.keys(ext) as Array<keyof typeof ext>)],
    extensions: Object.fromEntries(Object.entries(ext).map(([id, cote]) => [id, { cote }])),
  });
}

const couleurs = (pieces: readonly Piece[]) => new Set(pieces.map((q) => q.c));

describe('cases des cultures dans la scène', () => {
  it.each(COTES_FERME)('potager %s : mêmes repères que game-core, à toutes les tailles', (cote) => {
    for (const t of TAILLES) {
      const f = ferme({ potager: cote }, t);
      const bande = bandesFerme(f).find((b) => b.id === 'potager')!;
      // Repère où game-core pose chaque bac (objet déplaçable) à l'achat du potager.
      const attendues = PARCELLES_POTAGER.map((_, n) => repereParcelle(f, n));
      expect(PARCELLES_POTAGER.map((e) => caseDeBande(bande, t, e))).toEqual(attendues);
    }
  });

  it('verger : chaque arbre au centre de son grand pot 2 × 2 (coin = sa pose dans la disposition)', () => {
    const f = ferme({ verger: 'droite' });
    const arbres = arbresVerger(f, 0);
    expect(arbres.map((a) => a.objet)).toEqual([...ARBRES_POTS]);
    const posees = culturesPosees([], arbres);
    posees.forEach((c, n) => {
      const p = f.disposition[ARBRES_POTS[n]!];
      expect(c.objet).toBe(ARBRES_POTS[n]);
      expect([c.x, c.z]).toEqual([p.i - 3, p.j - 3]);
    });
    // Les cases de culture de game-core ne comptent plus les arbres.
    expect(casesCultures(f)).toEqual([]);
  });

  it('grand pot en terre cuite sous chaque arbre, l’arbre planté dans sa terre', () => {
    const vide = dessinArbre({ etat: 'vide' } as EtatArbre);
    for (const d of [vide]) {
      expect([...couleurs(d.pieces)]).toEqual(expect.arrayContaining(['pot', 'potBord', 'terre']));
      const pot = d.pieces.find((q) => q.c === 'pot')!;
      // Plus large qu'une case : le pot tient sur 2 × 2 cases sans en déborder.
      expect(pot.s[0]).toBeGreaterThan(1);
      expect(pot.s[0]).toBeLessThan(2);
      // Rien de l'arbre ne s'enfonce sous la terre du pot.
      const reste = d.pieces.filter((q) => !['pot', 'potBord', 'terre'].includes(q.c));
      expect(reste.every((q) => q.p[1] >= HAUT_POT - 0.05)).toBe(true);
    }
  });

  it('centre de case : repère des poses (x = i − 3,5)', () => {
    expect(centreCase({ i: 0, j: 0 })).toEqual([-3.5, -3.5]);
    expect(centreCase({ i: 9, j: -2 })).toEqual([5.5, -5.5]);
  });
});

describe('vrai côté de chaque extension (bandes de la scène)', () => {
  it('potager à gauche et jardin au fond : chaque bande garde son genre', () => {
    const f = ferme({ enclos: 'arriere', potager: 'gauche', verger: 'avant' });
    const b = bandesDeFerme(f);
    expect(b).toMatchObject({ gauche: 1, arriere: 1, droite: 0, avant: 1 });
    const forme = formeDe(8, b);
    const genres = Object.fromEntries(forme.bandesAchetees.map((x) => [x.cote, x.genre]));
    expect(genres).toEqual({ gauche: 'potager', arriere: 'copains', avant: 'verger' });
    // Le plan suit lui aussi le vrai genre (clé de cache avec les extensions).
    expect(planDe(8, b).forme.bandesAchetees).toEqual(bandesFerme(f));
  });

  it('même nombre de bandes, extensions différentes : deux formes différentes', () => {
    const a = bandesDeFerme(ferme({ enclos: 'gauche', potager: 'arriere' }));
    const b = bandesDeFerme(ferme({ enclos: 'arriere', potager: 'gauche' }));
    expect(cleBandes(a)).not.toBe(cleBandes(b));
    expect(formeDe(8, a).bandesAchetees[0]!.cote).toBe('gauche');
    expect(formeDe(8, b).bandesAchetees[0]!.cote).toBe('arriere');
  });

  it('la clé des bandes se relit à l’identique', () => {
    for (const ext of [
      {},
      { enclos: 'avant' as const },
      { potager: 'gauche' as const, verger: 'droite' as const },
    ]) {
      const b = bandesDeFerme(ferme(ext));
      expect(bandesDeCle(cleBandes(b))).toEqual(b);
    }
  });

  it('des extensions qui ne collent pas aux nombres de bandes sont ignorées (ordre de départ)', () => {
    const b = {
      gauche: 1,
      arriere: 0,
      droite: 0,
      avant: 0,
      extensions: { potager: { cote: 'avant' as const } },
    };
    expect(formeDe(8, b).bandesAchetees.map((x) => [x.cote, x.genre])).toEqual([
      ['gauche', 'copains'],
    ]);
  });
});

const plante = (legume: 'carotte' | 'salade' | 'pissenlit', etape: string): EtatParcelle => ({
  etat: 'plante',
  legume,
  etape: etape as never,
  progression: 0.5,
  pretLe: 0,
});

describe('dessin d’une parcelle', () => {
  it('toujours le bac en bois et sa terre ; aucune pièce sans taille', () => {
    for (const e of [
      { etat: 'vide' } as const,
      ...LEGUMES.flatMap((l) => ['graine', 'pousse', 'moitie', 'pret'].map((x) => plante(l.id, x))),
    ]) {
      const d = dessinParcelle(e);
      expect([...couleurs(d.pieces)]).toEqual(expect.arrayContaining(['bac', 'terre']));
      expect(piecesValides(d.pieces)).toBe(true);
      // Rien ne déborde de la case (1 × 1).
      for (const q of d.pieces) {
        expect(Math.abs(q.p[0])).toBeLessThan(0.5);
        expect(Math.abs(q.p[2])).toBeLessThan(0.5);
      }
    }
  });

  it('vide : des sillons, ni bulle ni étincelle', () => {
    const d = dessinParcelle({ etat: 'vide' });
    expect(couleurs(d.pieces).has('terreClair')).toBe(true);
    expect(d.bulle).toBeNull();
    expect(d.etincelles).toHaveLength(0);
  });

  it('graine, pousse, moitié : l’étiquette, mais pas encore de bulle', () => {
    expect(couleurs(dessinParcelle(plante('carotte', 'graine')).pieces).has('graine')).toBe(true);
    expect(couleurs(dessinParcelle(plante('salade', 'pousse')).pieces).has('pousse')).toBe(true);
    for (const x of ['graine', 'pousse', 'moitie']) {
      const d = dessinParcelle(plante('pissenlit', x));
      expect(couleurs(d.pieces).has('etiquette')).toBe(true);
      expect(d.bulle).toBeNull();
    }
  });

  it.each([
    ['carotte', 'carotte'],
    ['salade', 'salade'],
    ['pissenlit', 'pissenlitFleur'],
  ] as const)('prêt (%s) : le légume entier, des étincelles et sa bulle', (legume, couleur) => {
    const d = dessinParcelle(plante(legume, 'pret'));
    expect(couleurs(d.pieces).has(couleur)).toBe(true);
    expect(d.bulle).toEqual({ recolte: legume, y: expect.any(Number) });
    expect(d.etincelles.length).toBeGreaterThan(0);
    // La zone d'appui monte jusqu'au haut de la bulle.
    expect(d.hauteur).toBeGreaterThan(d.bulle!.y);
  });

  it('moitié : le même légume, plus petit qu’une fois prêt', () => {
    const haut = (ps: readonly Piece[]) => Math.max(...ps.map((q) => q.p[1] + q.s[1] / 2));
    for (const l of LEGUMES) {
      expect(haut(dessinParcelle(plante(l.id, 'moitie')).pieces)).toBeLessThan(
        haut(dessinParcelle(plante(l.id, 'pret')).pieces),
      );
    }
  });
});

const arbre = (
  etape: 'pousse' | 'jeuneArbre' | 'adulte',
  fruits = 0,
): Extract<EtatArbre, { etat: 'plante' }> => ({
  etat: 'plante',
  arbre: 'pommier',
  fruit: 'pomme',
  etape,
  progression: 1,
  adulteLe: 0,
  fruits,
  prochainFruitLe: null,
});

describe('dessin d’un arbre', () => {
  it('vide : trou et monticule, rien à cueillir', () => {
    const d = dessinArbre({ etat: 'vide' });
    expect([...couleurs(d.pieces)]).toEqual(expect.arrayContaining(['trou', 'terre']));
    expect(d.bulle).toBeNull();
  });

  it('jeune pousse : un tuteur et son ruban ; jeune arbre : un feuillage, plus petit qu’adulte', () => {
    expect([...couleurs(dessinArbre(arbre('pousse')).pieces)]).toEqual(
      expect.arrayContaining(['tuteur', 'lien', 'feuillage.pommier']),
    );
    const haut = (ps: readonly Piece[]) => Math.max(...ps.map((q) => q.p[1] + q.s[1] / 2));
    const jeune = haut(dessinArbre(arbre('jeuneArbre')).pieces);
    const adulte = haut(dessinArbre(arbre('adulte')).pieces);
    expect(jeune).toBeLessThan(adulte);
    expect(adulte).toBeGreaterThan(ARBRE_ADULTE.yFeuillage);
  });

  it('adulte : autant de fruits que game-core en compte (0 à 3), bulle dès qu’il y en a', () => {
    for (let n = 0; n <= VERGER.fruitsMaxParArbre; n++) {
      const d = dessinArbre(arbre('adulte', n));
      expect(d.pieces.filter((q) => q.c === 'pomme')).toHaveLength(n);
      expect(d.bulle?.recolte ?? null).toBe(n > 0 ? 'pomme' : null);
      expect(d.etincelles.length > 0).toBe(n > 0);
      expect(piecesValides(d.pieces)).toBe(true);
    }
  });

  it('chaque espèce a son feuillage et ses fruits', () => {
    const d = (a: 'poirier' | 'cerisier', f: 'poire' | 'cerise') =>
      couleurs(dessinArbre({ ...arbre('adulte', 2), arbre: a, fruit: f }).pieces);
    expect([...d('poirier', 'poire')]).toEqual(
      expect.arrayContaining(['feuillage.poirier', 'poire']),
    );
    expect([...d('cerisier', 'cerise')]).toEqual(
      expect.arrayContaining(['feuillage.cerisier', 'cerise', 'fleurCerisier']),
    );
  });
});

describe('décor et ensemble', () => {
  it('potager : caisse, arrosoir, panneau contre la clôture, hors des parcelles et dans la bande', () => {
    for (const cote of COTES_FERME) {
      const f = ferme({ potager: cote });
      const bande = bandesFerme(f)[0]!;
      const decor = decorBande(bande, 8);
      expect(decor).toHaveLength(Object.keys(DECOR_POTAGER).length);
      const parcelles = new Set(casesCultures(f).map((c) => `${c.i},${c.j}`));
      for (const d of decor) {
        expect(parcelles.has(`${d.case.i},${d.case.j}`)).toBe(false);
        expect(d.case.i).toBeGreaterThanOrEqual(bande.iMin);
        expect(d.case.i).toBeLessThanOrEqual(bande.iMax);
        expect(d.case.j).toBeGreaterThanOrEqual(bande.jMin);
        expect(d.case.j).toBeLessThanOrEqual(bande.jMax);
      }
    }
  });

  it('verger : panier et échelle ; jardin des copains : rien ici', () => {
    const f = ferme({ enclos: 'gauche', verger: 'droite' });
    const [jardin, verger] = bandesFerme(f);
    expect(decorBande(jardin!, 8)).toEqual([]);
    expect(decorBande(verger!, 8)).toHaveLength(Object.keys(DECOR_VERGER).length);
  });

  it('les cultures suivent l’horloge de la ferme : graine, puis prête, bulle comprise', () => {
    const f0 = ferme({ potager: 'arriere', verger: 'droite' });
    const f: Ferme = {
      ...f0,
      potager: f0.potager.map((_, n) => (n === 0 ? { legume: 'carotte', planteLe: 0 } : null)),
    };
    const avant = culturesEnScene(f, 1 * MINUTE);
    const apres = culturesEnScene(f, 2 * HEURE);
    expect(avant.parcelles).toHaveLength(6);
    expect(avant.arbres).toHaveLength(3);
    const p0 = (c: typeof avant) => culturesPosees(c.parcelles, c.arbres)[0]!;
    expect(p0(avant).dessin.bulle).toBeNull();
    expect(p0(apres).dessin.bulle?.recolte).toBe('carotte');
    // La clé ne change qu'au changement d'étape (pas à chaque tic).
    expect(cleCultures(avant.parcelles, avant.arbres)).toBe(
      cleCultures(culturesEnScene(f, 2 * MINUTE).parcelles, avant.arbres),
    );
    expect(cleCultures(avant.parcelles, avant.arbres)).not.toBe(
      cleCultures(apres.parcelles, apres.arbres),
    );
    // marcheEnScene lit les cultures à l'heure de la ferme.
    expect(marcheEnScene({ ...f, majLe: 2 * HEURE }).cultures).toEqual(apres);
  });

  it('sans potager ni verger : aucune culture (seulement les petits pots et le garde-manger)', () => {
    const c = culturesEnScene(creerFerme(0), 0);
    expect(c.parcelles).toEqual([]);
    expect(c.arbres).toEqual([]);
  });
});

describe('Plantations : petits pots et garde-manger (rendu PLANT-1)', () => {
  const plante = (etape: 'graine' | 'pousse' | 'moitie' | 'pret'): EtatParcelle => ({
    etat: 'plante',
    legume: 'carotte',
    etape,
    progression: { graine: 0.1, pousse: 0.3, moitie: 0.7, pret: 1 }[etape],
    pretLe: 0,
  });

  it('un pot tient dans sa case, à la taille d’un cochon d’Inde, plante posée sur sa terre', () => {
    for (const e of [{ etat: 'vide' } as EtatParcelle, plante('graine'), plante('pret')]) {
      const d = dessinPot(e);
      expect(piecesValides(d.pieces)).toBe(true);
      for (const q of d.pieces) {
        expect(Math.abs(q.p[0]) + q.s[0] / 2).toBeLessThanOrEqual(0.5);
        expect(Math.abs(q.p[2]) + q.s[2] / 2).toBeLessThanOrEqual(0.5);
        expect(q.p[1]).toBeGreaterThanOrEqual(0);
      }
      expect(couleurs(d.pieces).has('pot')).toBe(true);
      expect(couleurs(d.pieces).has('potBord')).toBe(true);
    }
    expect(PETIT_POT.hauteur).toBeGreaterThan(0.4);
    expect(PETIT_POT.hauteur).toBeLessThan(0.8);
  });

  it('un pot prêt scintille et montre sa bulle ; vide ou en pousse, non', () => {
    expect(dessinPot(plante('pret')).bulle).toEqual({ recolte: 'carotte', y: expect.any(Number) });
    expect(dessinPot(plante('pret')).etincelles.length).toBeGreaterThan(0);
    for (const e of [{ etat: 'vide' } as EtatParcelle, plante('pousse')]) {
      expect(dessinPot(e).bulle).toBeNull();
      expect(dessinPot(e).etincelles).toHaveLength(0);
    }
  });

  it('les pots reprennent les formes des parcelles (même légume, mêmes couleurs)', () => {
    const pot = couleurs(dessinPot(plante('pret')).pieces);
    const parcelle = couleurs(dessinParcelle(plante('pret')).pieces);
    for (const c of ['carotte', 'fane']) {
      expect(pot.has(c as Piece['c'])).toBe(true);
      expect(parcelle.has(c as Piece['c'])).toBe(true);
    }
  });

  it('le garde-manger montre ce qu’il contient : le foin toujours, le reste s’il y en a', () => {
    const vide = couleurs(dessinGardeManger({ granules: false, legumes: [], fruits: [] }).pieces);
    expect(vide.has('foin')).toBe(true);
    for (const c of ['sac', 'panier', 'carotte', 'pomme'] as const) expect(vide.has(c)).toBe(false);
    const plein = dessinGardeManger({ granules: true, legumes: ['carotte'], fruits: ['pomme'] });
    expect(piecesValides(plein.pieces)).toBe(true);
    for (const c of ['foin', 'sac', 'panier', 'carotte', 'pomme'] as const)
      expect(couleurs(plein.pieces).has(c)).toBe(true);
    // Il tient dans ses 2 × 1 cases.
    for (const q of plein.pieces) {
      expect(Math.abs(q.p[0])).toBeLessThanOrEqual(1);
      expect(Math.abs(q.p[2])).toBeLessThanOrEqual(0.5);
    }
  });

  it('une ferme neuve : 2 pots et le garde-manger posés, touchables comme objets', () => {
    const f = creerFerme(0);
    const c = culturesEnScene(f, 0);
    expect(c.pots?.map((p) => p.pot)).toEqual(['pot1', 'pot2']);
    expect(c.gardeManger?.pose).toEqual(f.disposition.gardeManger);
    // Départ : des granulés et des carottes, pas de fruit.
    expect(c.gardeManger?.contenu).toEqual({ granules: true, legumes: ['carotte'], fruits: [] });
    const posees = culturesPosees(c.parcelles, c.arbres, c.pots, c.gardeManger);
    expect(posees.map((p) => p.objet)).toEqual(['pot1', 'pot2', 'gardeManger']);
    // Le garde-manger tourné d'un quart de tour tourne avec sa pose.
    const g = c.gardeManger!;
    const tourne = culturesPosees([], [], [], { ...g, pose: { ...g.pose, rotation: 1 } });
    expect(tourne[0]!.angle).toBeCloseTo(-Math.PI / 2);
  });

  it('la clé change quand un pot pousse ou que le garde-manger se vide', () => {
    const f = creerFerme(0);
    const c = culturesEnScene(f, 0);
    const avant = cleCultures([], [], c.pots, c.gardeManger);
    const pots = c.pots!.map((p, k) => (k === 0 ? { ...p, etat: plante('pousse') } : p));
    expect(cleCultures([], [], pots, c.gardeManger)).not.toBe(avant);
    const vide = { ...c.gardeManger!, contenu: { granules: false, legumes: [], fruits: [] } };
    expect(cleCultures([], [], c.pots, vide)).not.toBe(avant);
  });
});
