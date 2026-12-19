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
  GARDE_MANGER,
  LEGUMES,
  NOURRITURES,
  PARCELLES_POTAGER,
  SORTES_STOCK,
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
  it('achat `verger` : niveau 8, 600 pièces, +4 places, +1 nid, une extension', () => {
    const a = ACHATS.find((x) => x.id === 'verger')!;
    expect(a).toMatchObject({ nom: 'Verger', niveau: 8, prix: 600, ou: 'extension' });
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

describe('plantations payantes (19 décembre 2026)', () => {
  it('graines : carotte 2, salade 3, pissenlit 5 pièces ; un arbre 50 pièces', () => {
    expect(LEGUMES.map((l) => [l.id, l.prixGraine])).toEqual([
      ['carotte', 2],
      ['salade', 3],
      ['pissenlit', 5],
    ]);
    for (const a of ARBRES) expect(a.prix, a.id).toBe(50);
  });

  it('planter rapporte toujours : un pot plein vaut plus que sa graine, moins d’une pièce par minute', () => {
    for (const l of LEGUMES) {
      // Chaque légume coûte moins de 2 pièces en pot, et le pot rend toujours au moins sa graine
      // en repas (3 légumes pour une graine).
      expect(l.prixGraine / CULTURES.recolteParPot, l.id).toBeLessThan(2);
      expect(l.prixGraine, l.id).toBeGreaterThan(0);
      expect(Number.isInteger(l.prixGraine), l.id).toBe(true);
    }
    // Plus cher quand ça pousse plus longtemps et que ça fait plus plaisir.
    for (let i = 1; i < LEGUMES.length; i++)
      expect(LEGUMES[i]!.prixGraine).toBeGreaterThan(LEGUMES[i - 1]!.prixGraine);
  });
});

describe('le garde-manger', () => {
  it('7 sortes comptées : granulés, 3 légumes, 3 fruits ; ni foin ni champignon', () => {
    expect(SORTES_STOCK).toEqual([
      'granules',
      ...LEGUMES.map((l) => l.id),
      ...FRUITS.map((f) => f.id),
    ]);
    expect(SORTES_STOCK).not.toContain('foin');
    expect(SORTES_STOCK).not.toContain('champignons-exotiques');
  });

  it('le foin est gratuit, les granulés sont comptés, « Légumes » quitte le menu', () => {
    const n = (id: string) => NOURRITURES.find((x) => x.id === id)!;
    expect(n('foin').comptee).toBeUndefined();
    expect(n('foin').retireeDuMenu).toBeUndefined();
    expect(n('granules').comptee).toBe(true);
    expect(n('legumes').retireeDuMenu).toBe(true);
    // Les champignons gardent leur propre stock à recharge (CHAMPIGNONS).
    expect(n('champignons-exotiques').comptee).toBeUndefined();
    expect(n('champignons-exotiques').retireeDuMenu).toBeUndefined();
  });

  it('40 places au départ ; on démarre avec 5 granulés et 3 carottes', () => {
    expect(GARDE_MANGER.placesDepart).toBe(40);
    expect(GARDE_MANGER.depart).toEqual({ granules: 5, carotte: 3 });
    expect(GARDE_MANGER.cadeauMigration).toEqual({ granules: 5, carotte: 3 });
    for (const stock of [GARDE_MANGER.depart, GARDE_MANGER.cadeauMigration]) {
      const total = Object.values(stock).reduce((a, b) => a + (b ?? 0), 0);
      expect(total).toBeLessThanOrEqual(GARDE_MANGER.placesDepart);
      for (const [sorte, q] of Object.entries(stock)) {
        expect(SORTES_STOCK).toContain(sorte);
        expect(Number.isInteger(q) && q! > 0).toBe(true);
      }
    }
  });

  it('un sac de 10 granulés pour 5 pièces : il tient dans un garde-manger vide', () => {
    expect(GARDE_MANGER.sacGranules).toEqual({ quantite: 10, prix: 5 });
    expect(GARDE_MANGER.sacGranules.quantite).toBeLessThan(GARDE_MANGER.placesDepart);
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
  it('une récolte donne 3 légumes dans un pot, 4 dans une parcelle du potager', () => {
    expect(CULTURES).toEqual({ recolteParPot: 3, recolteParParcelle: 4 });
    expect(CULTURES.recolteParParcelle).toBeGreaterThan(CULTURES.recolteParPot);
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
        .replaceAll('{n}', '120')
        .replaceAll('{max}', '120')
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
      ...ACHATS.filter((a) => a.ou === 'extension' || a.ou === 'gardeManger').flatMap((a) => [
        a.pitch,
        a.achete,
      ]),
    ];
    for (const t of tous) {
      for (const m of t.match(/\{[^}]*\}/g) ?? [])
        expect(['{nom}', '{type}', '{n}', '{max}', '{duree}']).toContain(m);
      expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(t).not.toMatch(/vend|pourri|perdu|amende|pénalité|puni|mort/i);
    }
  });

  it('les textes demandés par le contrat des plantations sont là', () => {
    const T = TEXTES_CULTURES;
    expect(T.panier.vide).toBe('Plus de {type} ! Plante-en dans un pot.');
    expect(T.panier.videFruit).toBe('Plus de {type} ! Cueille-en au verger.');
    expect(T.panier.videGranules).toBe('Plus de {type} ! Achètes-en au garde-manger.');
    expect(T.panier.plein).toBe('Ton garde-manger déborde ! Fais goûter tes cochons d’Inde.');
    expect(T.libelles.prix).toBe('{n}');
    expect(T.libelles.donne).toBe('donne {n}');
    expect(T.gardeManger.places).toBe('{n} / {max} places');
    expect(T.gardeManger.granules).toBe('Granulés');
    // Boutons en un mot.
    for (const b of [T.gardeManger.granules, T.gardeManger.fermer, T.gardeManger.agrandir])
      expect(b).not.toMatch(/\s/);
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
