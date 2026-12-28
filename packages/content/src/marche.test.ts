import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  CABANE_NIVEAUX,
  CONFORT,
  AGRANDISSEMENTS_GARDE_MANGER,
  AMELIORATIONS,
  CONSTRUCTIONS,
  ENVIES,
  GARDE_MANGER,
  POTS,
  POTS_ACHETABLES,
  POTS_OFFERTS,
  SORTES_STOCK,
  FERME_GRILLE,
  MARCHE,
  MARCHE_EXIGEANT,
  NIVEAUX,
  NIVEAUX_SUIVANTS,
  QUETES,
  RARETES,
  REPRODUCTION,
  SOINS,
  TEXTES_MARCHE,
  TYPES,
  VILLAGEOIS,
  XP,
} from './index';

function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) =>
    typeof v === 'string' ? [v] : typeof v === 'object' && v ? chaines(v) : [],
  );
}

const hex = /^#[0-9a-f]{6}$/i;

describe('villageois', () => {
  it('4 villageois récurrents, identifiants et prénoms distincts', () => {
    expect(VILLAGEOIS).toHaveLength(4);
    expect(new Set(VILLAGEOIS.map((v) => v.id)).size).toBe(4);
    expect(new Set(VILLAGEOIS.map((v) => v.prenom)).size).toBe(4);
  });

  it('une mamie jardinière, et des couleurs de peau variées', () => {
    expect(VILLAGEOIS.some((v) => /Mamie/.test(v.prenom) && /[Jj]ardin/.test(v.role))).toBe(true);
    const peaux = VILLAGEOIS.map((v) => v.visuel.peau);
    expect(new Set(peaux).size).toBe(4);
    // Au moins une peau claire et une peau foncée (luminance très différente).
    const lum = (c: string) => {
      const n = parseInt(c.slice(1), 16);
      return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    };
    expect(Math.max(...peaux.map(lum)) - Math.min(...peaux.map(lum))).toBeGreaterThan(100);
  });

  it('chaque villageois a son accueil, son départ joyeux et sa description visuelle', () => {
    for (const v of VILLAGEOIS) {
      expect(v.accueil.length).toBeGreaterThan(0);
      expect(v.accueil.length).toBeLessThanOrEqual(70);
      expect(v.depart).toContain('{nom}');
      expect(v.depart).toContain(v.prenom);
      expect(v.depart.replace('{nom}', 'Abcdefghijkl').length).toBeLessThanOrEqual(70);
      for (const c of [v.visuel.peau, v.visuel.cheveux.couleur, v.visuel.vetements.haut])
        expect(c).toMatch(hex);
      expect(v.visuel.description.length).toBeGreaterThan(20);
      expect(v.visuel.description.length).toBeLessThanOrEqual(110);
      expect(v.visuel.description).toMatch(/feutrine/);
    }
  });
});

describe('marché', () => {
  it('un villageois toutes les 2 à 3 min, 3 au plus, départ après 8 min', () => {
    expect(MARCHE.arriveeMinutes.min).toBeGreaterThan(0);
    expect(MARCHE.arriveeMinutes.max).toBeGreaterThanOrEqual(MARCHE.arriveeMinutes.min);
    expect(MARCHE.maxQuiAttendent).toBe(3);
    expect(MARCHE.maxQuiAttendent).toBeLessThanOrEqual(VILLAGEOIS.length);
    expect(MARCHE.attenteMinutes).toBeGreaterThan(MARCHE.arriveeMinutes.max);
  });

  it('les prix montent avec la rareté', () => {
    const prix = RARETES.map((r) => MARCHE.prix[r.id]);
    expect(prix).toEqual([10, 25, 60, 120, 300]);
    for (let i = 1; i < prix.length; i++) expect(prix[i]!).toBeGreaterThan(prix[i - 1]!);
  });

  it('les bonus sont des pourcentages positifs ; un bébé commun de commande vaut 15 pièces', () => {
    expect(MARCHE.bonusCommandePourcent).toBe(50);
    expect(MARCHE.bonusTresContentPourcent).toBe(20);
    expect(Math.round(MARCHE.prix.commun * (1 + MARCHE.bonusCommandePourcent / 100))).toBe(15);
  });

  it('les poids des commandes sont positifs, avec une icône chacune', () => {
    for (const [c, p] of Object.entries(MARCHE.poidsCommandes)) {
      expect(p).toBeGreaterThan(0);
      expect(MARCHE.icones[c as keyof typeof MARCHE.icones]).toBeTruthy();
    }
    expect(RARETES.some((r) => r.id === MARCHE.rareteMinCommande)).toBe(true);
  });

  it('Popcorn et Chocolat ne sont jamais confiés', () => {
    expect(MARCHE.jamaisConfies).toContain('popcorn');
    expect(MARCHE.jamaisConfies).toContain('chocolat');
    for (const id of MARCHE.jamaisConfies)
      expect(TYPES.find((t) => t.id === id)?.source).not.toBe('naissance');
  });

  it('« très content » reste le seuil de REPRODUCTION, au-dessus de « content »', () => {
    expect(REPRODUCTION.tresContent.seuil).toBeGreaterThan(SOINS.humeur.content);
  });
});

describe('achats et niveaux', () => {
  it('mangeoire 60, abreuvoir 60, cabane +4 places 150', () => {
    const a = (id: string) => ACHATS.find((x) => x.id === id)!;
    expect(a('mangeoire').prix).toBe(60);
    expect(a('abreuvoir').prix).toBe(60);
    expect(a('cabane').prix).toBe(150);
    expect(a('cabane').effet).toEqual({ genre: 'places', placesEnPlus: 4 });
    expect(a('cabane').ou).toBe('cabane');
  });

  it('J6 : les constructions donnent du confort, au total CONFORT.max, et s’achètent dans Construire', () => {
    const a = (id: string) => ACHATS.find((x) => x.id === id)!;
    // La serre ne donne pas de confort : elle fait pousser des champignons.
    expect(a('serre').effet).toEqual({ genre: 'serre' });
    let total = 0;
    for (const id of CONSTRUCTIONS) {
      const c = a(id);
      expect(c.ou).toBe('construire');
      expect(c.prix).toBeGreaterThan(0);
      expect(c.nom.length).toBeLessThanOrEqual(30);
      expect(c.pitch.length).toBeLessThanOrEqual(70);
      expect(c.achete.length).toBeLessThanOrEqual(70);
      if (id === 'serre') continue;
      if (c.effet.genre !== 'confort') throw new Error(id);
      // Les grands objets (niveau 17 et plus) viennent après : le maximum s'atteint sans eux.
      if (c.niveau < 17) total += c.effet.points;
    }
    expect(total).toBe(CONFORT.max);
    expect(SOINS.plancher + CONFORT.max).toBeLessThanOrEqual(REPRODUCTION.tresContent.seuil);
    expect(ACHATS.filter((x) => x.ou === 'construire').map((x) => x.id)).toEqual([
      ...POTS_ACHETABLES,
      ...CONSTRUCTIONS,
    ]);
  });

  it('grands objets : fontaine (17), grande roue (20), serre (23), annoncés par leur niveau', () => {
    const grands = [
      ['fontaine', 17, 1000],
      ['grandeRoue', 20, 1500],
      ['serre', 23, 2000],
    ] as const;
    for (const [id, niveau, prix] of grands) {
      expect(ACHATS.find((x) => x.id === id)).toMatchObject({ niveau, prix });
      expect(NIVEAUX.find((n) => n.niveau === niveau)!.debloque).toBe(id);
    }
  });

  it('le terrain grandit en 4 tailles (ids des anciennes cabanes), chacun requiert le précédent', () => {
    const a = (id: string) => ACHATS.find((x) => x.id === id)!;
    expect(CABANE_NIVEAUX).toEqual(['cabane', 'cabaneEtage', 'cabaneManoir']);
    expect(a('cabane').requiert).toBeUndefined();
    expect(a('cabaneEtage').requiert).toBe('cabane');
    expect(a('cabaneManoir').requiert).toBe('cabaneEtage');
    expect(a('cabaneEtage')).toMatchObject({ prix: 300, niveau: 6, ou: 'cabane' });
    expect(a('cabaneManoir')).toMatchObject({ prix: 500, niveau: 7, ou: 'cabane' });
    for (const id of CABANE_NIVEAUX)
      expect(a(id).effet).toEqual({ genre: 'places', placesEnPlus: 4 });
    // Un `requiert` pointe toujours vers un achat d'avant dans la liste, jamais d'un niveau plus
    // haut (les petits pots se suivent au niveau 1).
    const rang = (id: string) => ACHATS.findIndex((x) => x.id === id);
    for (const x of ACHATS) {
      if (!x.requiert) continue;
      expect(rang(x.requiert), x.id).toBeLessThan(rang(x.id));
      expect(a(x.requiert).niveau, x.id).toBeLessThanOrEqual(x.niveau);
    }
  });

  it('la grille de la ferme : 8×8, puis un anneau de cases par évolution (10, 12, 14)', () => {
    const taille = (niveauCabane: number) =>
      FERME_GRILLE.tailleDepart + 2 * FERME_GRILLE.rangeesParEvolution * (niveauCabane - 1);
    expect([1, 2, 3, 4].map(taille)).toEqual([8, 10, 12, 14]);
  });

  it('les achats sont rangés par niveau, prix qui ne baissent jamais (par lieu d’achat)', () => {
    expect(new Set(ACHATS.map((a) => a.id)).size).toBe(ACHATS.length);
    for (let i = 1; i < ACHATS.length; i++)
      expect(ACHATS[i]!.niveau).toBeGreaterThanOrEqual(ACHATS[i - 1]!.niveau);
    const achetables = ACHATS.filter((a) => a.effet.genre !== 'bientot');
    for (const ou of ['emplacement', 'cabane', 'construire', 'gardeManger'] as const) {
      const ici = achetables.filter((a) => a.ou === ou);
      for (let i = 1; i < ici.length; i++)
        expect(ici[i]!.prix).toBeGreaterThanOrEqual(ici[i - 1]!.prix);
    }
    for (const a of achetables) expect(a.prix).toBeGreaterThan(0);
  });

  it('mangeoire et abreuvoir gardent un besoin haut, au-dessus du plancher, sans dépasser 100', () => {
    const besoins = new Set<string>();
    for (const a of ACHATS) {
      if (a.effet.genre !== 'besoinAuto') continue;
      besoins.add(a.effet.besoin);
      expect(a.effet.maintenu).toBeGreaterThan(SOINS.plancher);
      expect(a.effet.maintenu).toBeGreaterThanOrEqual(SOINS.humeur.content);
      expect(a.effet.maintenu).toBeLessThanOrEqual(100);
      expect(a.effet.remonteeParHeure).toBeGreaterThan(SOINS.satieteParHeure);
    }
    expect([...besoins].sort()).toEqual(['hydratation', 'satiete']);
  });

  it('chaque achat a un nom court, un pitch, et une description visuelle feutrine', () => {
    for (const a of ACHATS) {
      expect(a.nom.length).toBeLessThanOrEqual(30);
      for (const t of [a.pitch, a.achete]) {
        expect(t.length).toBeGreaterThan(0);
        expect(t.length).toBeLessThanOrEqual(70);
      }
      for (const c of a.visuel.couleurs) expect(c).toMatch(hex);
      expect(a.visuel.description.length).toBeLessThanOrEqual(110);
    }
  });

  it('niveaux 1 à 50, XP cumulée croissante, un déblocage, un monde ou un cadeau chacun', () => {
    expect(NIVEAUX.map((n) => n.niveau)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(NIVEAUX[0]!.xp).toBe(0);
    for (let i = 1; i < NIVEAUX.length; i++) {
      expect(NIVEAUX[i]!.xp).toBeGreaterThan(NIVEAUX[i - 1]!.xp);
      // Chaque marche est au moins aussi haute que la précédente.
      expect(NIVEAUX[i]!.xp - NIVEAUX[i - 1]!.xp).toBeGreaterThanOrEqual(
        i > 1 ? NIVEAUX[i - 1]!.xp - NIVEAUX[i - 2]!.xp : 0,
      );
    }
    for (const n of NIVEAUX) {
      if (n.debloque) expect(ACHATS.find((a) => a.id === n.debloque)?.niveau).toBe(n.niveau);
      expect(n.debloque ?? n.monde ?? n.cadeau).toBeDefined();
      if (n.cadeau !== undefined) expect(n.cadeau).toBeGreaterThan(0);
    }
    // Les niveaux du plan des mondes (11 à 16, 25 décembre 2026).
    expect(NIVEAUX.slice(10, 16).map((n) => n.xp)).toEqual([2350, 2850, 3400, 4000, 4650, 5350]);
    // Après le 50, la marche reste celle des derniers niveaux.
    expect(NIVEAUX[49]!.xp - NIVEAUX[48]!.xp).toBe(NIVEAUX_SUIVANTS.xpParNiveau);
    // Le texte dit « champignons » : jamais un seul.
    for (const n of [...NIVEAUX, ...NIVEAUX_SUIVANTS.cadeaux, NIVEAUX_SUIVANTS.grandCadeau])
      if ('champignons' in n) expect(n.champignons).toBeGreaterThanOrEqual(2);
    // Le chemin de la Neige s'ouvre au niveau 10 (fil « Construire le monde Neige »).
    expect(NIVEAUX.find((n) => n.monde === 'neige')?.niveau).toBe(10);
  });

  it('la renommée monte de 5 % tous les 5 niveaux, du 15 au 50', () => {
    const paliers = NIVEAUX.filter((n) => n.renommee !== undefined);
    expect(paliers.map((n) => [n.niveau, n.renommee])).toEqual(
      [15, 20, 25, 30, 35, 40, 45, 50].map((n, i) => [n, 5 * (i + 1)]),
    );
  });

  it('commandes exigeantes juste après le dernier niveau écrit, mieux payées', () => {
    expect(MARCHE_EXIGEANT.niveau).toBe(NIVEAUX.length + 1);
    expect(MARCHE_EXIGEANT.bonusCommandePourcent).toBeGreaterThan(MARCHE.bonusCommandePourcent);
    const somme = Object.values(MARCHE_EXIGEANT.poidsCommandes).reduce((s, x) => s + x, 0);
    expect(somme).toBe(100);
  });

  it('l’XP récompense chaque action', () => {
    expect(XP).toEqual({
      vente: 10,
      envie: 5,
      quete: 15,
      naissance: 5,
      plantation: 1,
      recolte: 2,
    });
  });
});

describe('petits pots et garde-manger (19 décembre 2026)', () => {
  const a = (id: string) => ACHATS.find((x) => x.id === id)!;

  it('6 petits pots : 2 offerts, 4 à 20 pièces dès le niveau 1, un par un dans l’ordre', () => {
    expect(POTS).toEqual(['pot1', 'pot2', 'pot3', 'pot4', 'pot5', 'pot6']);
    expect(POTS_OFFERTS).toEqual(['pot1', 'pot2']);
    expect([...POTS_OFFERTS, ...POTS_ACHETABLES]).toEqual([...POTS]);
    POTS_ACHETABLES.forEach((id, i) => {
      expect(a(id)).toMatchObject({
        prix: 20,
        niveau: 1,
        ou: 'construire',
        effet: { genre: 'pot' },
      });
      expect(a(id).requiert).toBe(i === 0 ? undefined : POTS_ACHETABLES[i - 1]);
    });
  });

  it('garde-manger : 40 places, puis 80 (100 pièces, niv 3), puis 120 (250, niv 6, après le 1er)', () => {
    expect(GARDE_MANGER.placesDepart).toBe(40);
    expect(AGRANDISSEMENTS_GARDE_MANGER).toEqual([
      'gardeManger2',
      'gardeManger3',
      'gardeManger4',
      'gardeManger5',
    ]);
    expect(a('gardeManger2')).toMatchObject({
      nom: 'Grand garde-manger',
      prix: 100,
      niveau: 3,
      ou: 'gardeManger',
      effet: { genre: 'gardeManger', places: 80 },
    });
    expect(a('gardeManger2').requiert).toBeUndefined();
    expect(a('gardeManger3')).toMatchObject({
      nom: 'Énorme garde-manger',
      prix: 250,
      niveau: 6,
      ou: 'gardeManger',
      effet: { genre: 'gardeManger', places: 120 },
      requiert: 'gardeManger2',
    });
    expect(ACHATS.filter((x) => x.ou === 'gardeManger').map((x) => x.id)).toEqual([
      ...AGRANDISSEMENTS_GARDE_MANGER,
    ]);
  });

  it('améliorations : chacune suit la précédente, coûte plus cher et donne un plus gros bonus', () => {
    for (const [objet, suite] of Object.entries(AMELIORATIONS)) {
      let avant = a(objet);
      let bonus = 0;
      for (const id of suite) {
        const x = a(id);
        expect(x.ou, id).toBe('amelioration');
        expect(x.requiert, id).toBe(avant.id);
        expect(x.niveau, id).toBeGreaterThan(avant.niveau);
        expect(x.prix, id).toBeGreaterThan(avant.prix);
        expect(NIVEAUX.find((n) => n.niveau === x.niveau)!.debloque, id).toBe(id);
        const b =
          x.effet.genre === 'pousseRapide'
            ? x.effet.pourcent
            : x.effet.genre === 'croissanceRapide'
              ? REPRODUCTION.adulteMinutes - x.effet.minutes
              : 0;
        expect(b, id).toBeGreaterThan(bonus);
        expect(b, id).toBeLessThan(100);
        avant = x;
        bonus = b;
      }
    }
    expect(a('gardeManger4').effet).toMatchObject({ places: 200, granulesParJour: 10 });
    expect(a('gardeManger5').effet).toMatchObject({ places: 300, granulesParJour: 20 });
  });

  it('chaque agrandissement range plus que le précédent', () => {
    let avant: number = GARDE_MANGER.placesDepart;
    for (const id of AGRANDISSEMENTS_GARDE_MANGER) {
      const e = a(id).effet;
      if (e.genre !== 'gardeManger') throw new Error(id);
      expect(e.places).toBeGreaterThan(avant);
      avant = e.places;
    }
  });
});

describe('envies et quêtes', () => {
  it('une envie toutes les 2 à 4 min, 90 s si en stock, 5 min sinon, +15 bonheur', () => {
    expect(ENVIES.intervalleMinutes).toEqual({ min: 2, max: 4 });
    expect(ENVIES.dureeSecondesEnStock).toBe(90);
    expect(ENVIES.dureeSecondesSansStock).toBe(300);
    // Sans stock, on a le temps d'aller en chercher (et jamais moins qu'en stock).
    expect(ENVIES.dureeSecondesSansStock).toBeGreaterThan(ENVIES.dureeSecondesEnStock);
    // Une seule envie à la fois : une envie de 5 min retarde au plus d'un tirage la suivante.
    expect(ENVIES.maxEnMeme).toBe(1);
    expect(ENVIES.dureeSecondesSansStock).toBeLessThanOrEqual(
      2 * ENVIES.intervalleMinutes.max * 60,
    );
    expect(ENVIES.bonheur).toBe(15);
  });

  it('envies : foin, granulés et légumes toujours ; fruits avec le verger ; jamais de champignon', () => {
    expect(ENVIES.sortes).toEqual(['foin', 'granules', 'carotte', 'salade', 'pissenlit']);
    expect(ENVIES.sortesVerger).toEqual(['pomme', 'poire', 'cerise']);
    const toutes = [...ENVIES.sortes, ...ENVIES.sortesVerger];
    expect(new Set(toutes).size).toBe(toutes.length);
    // Chaque sorte est le foin (gratuit) ou une sorte du garde-manger.
    for (const s of toutes) expect(s === 'foin' || SORTES_STOCK.includes(s)).toBe(true);
    expect(toutes).not.toContain('champignons-exotiques');
    expect(toutes).not.toContain('legumes');
  });

  it('les 5 quêtes « premiers pas », dans l’ordre, récompense 10 à 30 pièces', () => {
    expect(QUETES.map((q) => q.objectif)).toEqual([
      'nourrir',
      'voirNaissance',
      'confierVillageois',
      'acheter',
      'satisfaireEnvie',
    ]);
    expect(QUETES[0]!.nombre).toBe(3);
    for (const q of QUETES) {
      expect(q.pieces).toBeGreaterThanOrEqual(10);
      expect(q.pieces).toBeLessThanOrEqual(30);
      expect(q.consigne.length).toBeLessThanOrEqual(70);
    }
    // Les récompenses des 3 premières quêtes seules ne paient pas la mangeoire : il faut confier.
    const avantAchat = QUETES.slice(0, 3).reduce((s, q) => s + q.pieces, 0);
    expect(avantAchat).toBeLessThan(ACHATS.find((a) => a.id === 'mangeoire')!.prix);
  });
});

describe('textes du marché', () => {
  const messages = chaines({ ...TEXTES_MARCHE, libelles: {} });
  const libelles = chaines(TEXTES_MARCHE.libelles);

  it('messages non vides et courts (70 caractères au plus)', () => {
    expect(messages.length).toBeGreaterThan(20);
    for (const t of messages) {
      expect(t.trim().length).toBeGreaterThan(0);
      expect(t.length).toBeLessThanOrEqual(70);
    }
  });

  it('toujours sous 70 caractères, même avec un nom de 12 lettres', () => {
    for (const t of messages) {
      const r = t
        .replaceAll('{nom}', 'Abcdefghijkl')
        .replaceAll('{nom2}', 'Mamie Rose')
        .replaceAll('{type}', 'champignons')
        .replaceAll('{n}', '300');
      expect(r.length).toBeLessThanOrEqual(70);
    }
  });

  it('libellés non vides et courts (30 caractères au plus)', () => {
    for (const t of libelles) {
      expect(t.trim().length).toBeGreaterThan(0);
      expect(t.length).toBeLessThanOrEqual(30);
    }
  });

  it('seulement les modèles {nom} {nom2} {n} {type}', () => {
    const tous = [...messages, ...libelles, ...VILLAGEOIS.map((v) => v.depart)];
    for (const t of tous)
      for (const m of t.match(/\{[^}]*\}/g) ?? [])
        expect(['{nom}', '{nom2}', '{n}', '{type}']).toContain(m);
  });

  it('on confie, on ne « vend » pas ; pas de mot de couple ni de punition', () => {
    const tous = [
      ...messages,
      ...libelles,
      ...VILLAGEOIS.flatMap((v) => [v.accueil, v.depart]),
      ...ACHATS.flatMap((a) => [a.pitch, a.achete]),
      ...QUETES.map((q) => q.consigne),
    ];
    for (const t of tous) {
      expect(t).not.toMatch(/vend|couple|sexe|partenaire|recette|💞/i);
      expect(t).not.toMatch(/amende|perdu|pénalité|puni/i);
    }
  });

  it('les textes demandés par le contrat sont là', () => {
    expect(TEXTES_MARCHE.confier.question).toBe('Confier {nom} à {nom2} ?');
    expect(TEXTES_MARCHE.aDemain).toContain('À demain !');
    expect(TEXTES_MARCHE.libelles.manque).toBe('Encore {n} pièces');
    expect(TEXTES_MARCHE.libelles.cadenasNiveau).toBe('Niveau {n}');
    expect(TEXTES_MARCHE.achats.requiert).toContain('{nom}');
    expect(VILLAGEOIS.find((v) => v.id === 'mamie-rose')!.depart).toBe(
      '{nom} part vivre chez Mamie Rose. Elle a un grand jardin !',
    );
  });
});

describe('textes du marché sans émoji système', () => {
  it("aucun texte affiché ne contient d'émoji (icônes dessinées seulement)", () => {
    const tout = JSON.stringify({ TEXTES_MARCHE, achats: ACHATS.map((a) => a.achete) });
    expect(tout).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});
