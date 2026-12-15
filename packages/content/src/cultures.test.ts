import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  ARBRES,
  CULTURES,
  EMPLACEMENTS_VERGER,
  ETAPES_ARBRE,
  ETAPES_POTAGER,
  EXTENSIONS,
  EXTENSIONS_ACHETABLES,
  FERME_GRILLE,
  FRUITS,
  LEGUMES,
  NOURRITURES,
  PARCELLES_POTAGER,
  TEXTES_CULTURES,
  VERGER,
  XP,
  type EmplacementBande,
} from './index';

/** Toutes les chaînes d'un objet de textes imbriqués. */
const chaines = (x: unknown): string[] =>
  typeof x === 'string'
    ? [x]
    : typeof x === 'object' && x !== null
      ? Object.values(x).flatMap(chaines)
      : [];

const legumes = NOURRITURES.find((n) => n.id === 'legumes')!;
const champignon = NOURRITURES.find((n) => n.id === 'champignons-exotiques')!;

describe('le potager (extension, genre potager)', () => {
  it('achat `potager` : niveau 6, 350 pièces, +4 places, +1 nid, une extension', () => {
    const a = ACHATS.find((x) => x.id === 'potager')!;
    expect(a).toMatchObject({ nom: 'Potager', niveau: 6, prix: 350, ou: 'extension' });
    expect(a.effet).toEqual({ genre: 'places', placesEnPlus: 4, nidsEnPlus: 1 });
    const e = EXTENSIONS_ACHETABLES.find((x) => x.id === 'potager')!;
    expect(e.genre).toBe('potager');
    expect(e.emplacements).toBe(PARCELLES_POTAGER);
  });

  it('trois vrais légumes : carotte 30 min, salade 1 h, pissenlit 2 h', () => {
    expect(LEGUMES.map((l) => [l.id, l.pousseMinutes])).toEqual([
      ['carotte', 30],
      ['salade', 60],
      ['pissenlit', 120],
    ]);
  });

  it('un légume du potager rassasie comme les légumes, rend plus heureux, moins que le champignon', () => {
    for (const l of LEGUMES) {
      expect(l.rassasie).toBe(legumes.rassasie);
      expect(l.bonheur).toBeGreaterThan(legumes.bonheur);
      expect(l.bonheur).toBeLessThan(champignon.bonheur);
    }
    // Plus il pousse longtemps, plus il fait plaisir (jamais moins).
    for (let i = 1; i < LEGUMES.length; i++) {
      expect(LEGUMES[i]!.pousseMinutes).toBeGreaterThan(LEGUMES[i - 1]!.pousseMinutes);
      expect(LEGUMES[i]!.bonheur).toBeGreaterThanOrEqual(LEGUMES[i - 1]!.bonheur);
    }
  });

  it('4 étapes visibles : graine, pousse, à moitié, prêt (seuils croissants de 0 à 1)', () => {
    expect(ETAPES_POTAGER.map((e) => e.etape)).toEqual(['graine', 'pousse', 'moitie', 'pret']);
    expect(ETAPES_POTAGER[0]!.des).toBe(0);
    expect(ETAPES_POTAGER.at(-1)!.des).toBe(1);
    for (let i = 1; i < ETAPES_POTAGER.length; i++)
      expect(ETAPES_POTAGER[i]!.des).toBeGreaterThan(ETAPES_POTAGER[i - 1]!.des);
  });
});

describe('le verger (extension, genre verger)', () => {
  it('achat `verger` : niveau 7, 600 pièces, +4 places, +1 nid, une extension', () => {
    const a = ACHATS.find((x) => x.id === 'verger')!;
    expect(a).toMatchObject({ nom: 'Verger', niveau: 7, prix: 600, ou: 'extension' });
    expect(a.effet).toEqual({ genre: 'places', placesEnPlus: 4, nidsEnPlus: 1 });
    const e = EXTENSIONS_ACHETABLES.find((x) => x.id === 'verger')!;
    expect(e.genre).toBe('verger');
    expect(e.emplacements).toBe(EMPLACEMENTS_VERGER);
  });

  it('pommier, poirier, cerisier : chacun son fruit, tous différents', () => {
    expect(ARBRES.map((a) => [a.id, a.fruit])).toEqual([
      ['pommier', 'pomme'],
      ['poirier', 'poire'],
      ['cerisier', 'cerise'],
    ]);
    expect(FRUITS.map((f) => f.id).sort()).toEqual(['cerise', 'poire', 'pomme']);
  });

  it('un arbre grandit en 3 étapes sur 24 h, puis un fruit toutes les 4 h, 3 au plus sur l’arbre', () => {
    expect(ETAPES_ARBRE.map((e) => e.etape)).toEqual(['pousse', 'jeuneArbre', 'adulte']);
    expect(ETAPES_ARBRE[0]!.des).toBe(0);
    expect(ETAPES_ARBRE.at(-1)!.des).toBe(1);
    expect(VERGER).toEqual({ croissanceHeures: 24, fruitToutesLesHeures: 4, fruitsMaxParArbre: 3 });
  });

  it('un fruit est une friandise : plus de bonheur qu’un légume du potager, moins que le champignon', () => {
    const meilleurLegume = Math.max(...LEGUMES.map((l) => l.bonheur));
    for (const f of FRUITS) {
      expect(f.bonheur).toBeGreaterThan(meilleurLegume);
      expect(f.bonheur).toBeLessThan(champignon.bonheur);
      expect(f.rassasie).toBeGreaterThan(0);
    }
  });
});

describe('emplacements des cultures dans la bande', () => {
  const tous: [string, readonly EmplacementBande[]][] = [
    ['potager', PARCELLES_POTAGER],
    ['verger', EMPLACEMENTS_VERGER],
  ];

  it('6 parcelles et 3 arbres, à des cases distinctes', () => {
    expect(PARCELLES_POTAGER).toHaveLength(6);
    expect(EMPLACEMENTS_VERGER).toHaveLength(3);
    for (const [, liste] of tous) {
      expect(new Set(liste.map((e) => `${e.travers},${e.long}`)).size).toBe(liste.length);
    }
  });

  it.each(tous)(
    '%s : dans la bande, jamais sur les rangées de passage (contre la ferme et contre la clôture)',
    (_, liste) => {
      for (const e of liste) {
        expect(Number.isInteger(e.travers) && Number.isInteger(e.long)).toBe(true);
        expect(e.travers).toBeGreaterThanOrEqual(1);
        expect(e.travers).toBeLessThanOrEqual(EXTENSIONS.largeur - 2);
        expect(e.long).toBeGreaterThanOrEqual(0);
        // Le côté le plus court de la ferme (8) : tout tient dès la petite cabane.
        expect(e.long).toBeLessThan(FERME_GRILLE.tailleDepart);
      }
    },
  );

  it.each(tous)(
    '%s : il reste une place 2 × 2 pour le nid, entre les rangées de passage',
    (_, liste) => {
      const pris = new Set(liste.map((e) => `${e.travers},${e.long}`));
      const libre = (t: number, l: number) => !pris.has(`${t},${l}`);
      let place = false;
      for (let l = 0; l + 1 < FERME_GRILLE.tailleDepart; l++) {
        if (libre(1, l) && libre(2, l) && libre(1, l + 1) && libre(2, l + 1)) place = true;
      }
      expect(place).toBe(true);
    },
  );
});

describe('récoltes, XP et textes des cultures', () => {
  it('un panier par sorte de récolte, 20 au plus', () => {
    expect(CULTURES.stockMax).toBe(20);
  });

  it('planter et récolter rapportent un peu d’XP (moins qu’une envie)', () => {
    expect(XP.plantation).toBe(1);
    expect(XP.recolte).toBe(2);
    expect(XP.recolte).toBeLessThan(XP.envie);
  });

  it('messages courts (70 caractères au plus, même remplis), libellés de 30 au plus', () => {
    const { libelles, ...messages } = TEXTES_CULTURES;
    for (const t of chaines(messages)) {
      const r = t
        .replaceAll('{nom}', 'Abcdefghijkl')
        .replaceAll('{type}', 'pissenlit')
        .replaceAll('{n}', '20')
        .replaceAll('{duree}', '23 h 59 min');
      expect(t.trim().length).toBeGreaterThan(0);
      expect(r.length, t).toBeLessThanOrEqual(70);
    }
    for (const t of chaines(libelles)) {
      expect(t.length, t).toBeLessThanOrEqual(30);
      expect(t.trim().length).toBeGreaterThan(0);
    }
  });

  it('seulement les modèles {nom} {type} {n} {duree}, sans émoji, sans punition', () => {
    const tous = [
      ...chaines(TEXTES_CULTURES),
      ...ACHATS.filter((a) => a.ou === 'extension').flatMap((a) => [a.pitch, a.achete]),
    ];
    for (const t of tous) {
      for (const m of t.match(/\{[^}]*\}/g) ?? [])
        expect(['{nom}', '{type}', '{n}', '{duree}']).toContain(m);
      expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(t).not.toMatch(/vend|pourri|perdu|amende|pénalité|puni|mort/i);
    }
  });

  it('noms courts, émoji pour les icônes et description visuelle feutrine', () => {
    for (const x of [...LEGUMES, ...FRUITS, ...ARBRES]) {
      expect(x.nom.length).toBeLessThanOrEqual(30);
      expect(x.emoji).toMatch(/\p{Extended_Pictographic}/u);
      expect(x.visuel.length).toBeGreaterThan(0);
      expect(x.visuel.length).toBeLessThanOrEqual(110);
    }
  });
});
