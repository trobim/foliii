import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  CABANE_NIVEAUX,
  CONFORT,
  CONSTRUCTIONS,
  ENVIES,
  FERME_GRILLE,
  MARCHE,
  NIVEAUX,
  NOURRITURES,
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
    let total = 0;
    for (const id of CONSTRUCTIONS) {
      const c = a(id);
      expect(c.ou).toBe('construire');
      expect(c.prix).toBeGreaterThan(0);
      expect(c.nom.length).toBeLessThanOrEqual(30);
      expect(c.pitch.length).toBeLessThanOrEqual(70);
      expect(c.achete.length).toBeLessThanOrEqual(70);
      if (c.effet.genre !== 'confort') throw new Error(id);
      total += c.effet.points;
    }
    expect(total).toBe(CONFORT.max);
    expect(SOINS.plancher + CONFORT.max).toBeLessThanOrEqual(REPRODUCTION.tresContent.seuil);
    expect(ACHATS.filter((x) => x.ou === 'construire').map((x) => x.id)).toEqual([
      ...CONSTRUCTIONS,
    ]);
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
    // Un `requiert` pointe toujours vers un achat d'un niveau plus bas.
    for (const x of ACHATS) if (x.requiert) expect(a(x.requiert).niveau).toBeLessThan(x.niveau);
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
    for (const ou of ['emplacement', 'cabane', 'construire'] as const) {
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

  it('niveaux 1 à 10, XP cumulée croissante, un déblocage, un monde ou un cadeau chacun', () => {
    expect(NIVEAUX.map((n) => n.niveau)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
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
    // Le chemin de la Neige s'ouvre au niveau 10 (fil « Construire le monde Neige »).
    expect(NIVEAUX.find((n) => n.monde === 'neige')?.niveau).toBe(10);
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

describe('envies et quêtes', () => {
  it('une envie toutes les 2 à 4 min, 90 s, +15 bonheur, jamais de champignon', () => {
    expect(ENVIES.intervalleMinutes).toEqual({ min: 2, max: 4 });
    expect(ENVIES.dureeSecondes).toBe(90);
    expect(ENVIES.bonheur).toBe(15);
    const ids = NOURRITURES.map((n) => n.id);
    for (const n of ENVIES.nourrituresPossibles) {
      expect(ids).toContain(n);
      expect(NOURRITURES.find((x) => x.id === n)?.rare).toBeUndefined();
    }
    expect(ENVIES.nourrituresPossibles).toContain(ENVIES.nourritureRepli);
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
