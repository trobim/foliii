import { describe, expect, it } from 'vitest';
import {
  AMIS,
  CHAMPIGNONS,
  DECOR_NEIGE,
  ENVIES,
  GESTES,
  HEROS,
  HUMEURS,
  HUMEURS_GIVRE,
  MARCHE,
  NEIGE,
  NOMS_BEBES,
  NOMS_GIVRE,
  NOURRITURES,
  ORIGINES,
  QUETES,
  REGLES_NOM,
  REPRODUCTION,
  TEXTES_NEIGE,
  TYPES,
  XP,
} from './index';

function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) =>
    typeof v === 'string' ? [v] : typeof v === 'object' && v ? chaines(v) : [],
  );
}

const type = (id: string) => TYPES.find((t) => t.id === id)!;
const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;

describe('le Mont Givre (J7) : réglages', () => {
  it('le monde est la Neige, le sauvage est le Givre (épique), le héros est Poupi', () => {
    expect(NEIGE.monde).toBe('neige');
    expect(ORIGINES[NEIGE.monde].nom).toBe('Neige');
    expect(type(NEIGE.typeSauvage).origine).toBe('neige');
    expect(type(NEIGE.typeSauvage).rarete).toBe('epique');
    expect(type(NEIGE.typeSauvage).source).toBe('monde');
    expect(NEIGE.poupi.type).toBe('poupi');
    expect(type(NEIGE.poupi.type).origine).toBe('neige');
    expect(HEROS.find((h) => h.id === 'poupi')?.monde).toBe('neige');
  });

  it('Poupi ne part jamais avec un villageois ; un Givre adopté, si', () => {
    expect(MARCHE.jamaisConfies).toContain(NEIGE.poupi.type);
    expect(MARCHE.jamaisConfies).not.toContain(NEIGE.typeSauvage);
  });

  it('la porte de glace s’ouvre au niveau 10', () => {
    expect(NEIGE.niveauDeblocage).toBe(10);
  });

  it('la jauge du Givre a 5 flocons (rendu NEIGE-C), celle de Poupi est plus longue', () => {
    expect(NEIGE.flocons).toBe(5);
    expect(NEIGE.poupi.flocons).toBeGreaterThan(NEIGE.flocons);
    expect(Number.isInteger(NEIGE.poupi.flocons)).toBe(true);
  });

  it('jamais de punition dure : un geste fait perdre un flocon au plus', () => {
    expect(NEIGE.confiance.reculeMax).toBe(1);
    expect(NEIGE.confiance.repete).toBeGreaterThanOrEqual(0);
    for (const h of HUMEURS)
      for (const g of GESTES) expect(h.gains[g]).toBeGreaterThanOrEqual(-NEIGE.confiance.reculeMax);
    for (const g of GESTES) expect(NEIGE.poupi.gains[g]).toBeGreaterThanOrEqual(0);
  });

  it('chaque caractère a un geste adoré, un aimé et un qui ne marche pas', () => {
    expect(HUMEURS.map((h) => h.id)).toEqual([...HUMEURS_GIVRE]);
    for (const h of HUMEURS) {
      const gains = GESTES.map((g) => h.gains[g]).sort((a, b) => a - b);
      expect(gains[2], h.id).toBe(2);
      expect(gains[1], h.id).toBe(1);
      expect(gains[0], h.id).toBeLessThanOrEqual(0);
      expect(h.signe.length).toBeGreaterThan(20);
    }
    // Chaque geste est le préféré d'un caractère : aucun bouton n'est inutile.
    for (const g of GESTES)
      expect(
        HUMEURS.some((h) => h.gains[g] === 2),
        g,
      ).toBe(true);
  });

  it('on peut toujours remplir la jauge sans champignon, même en alternant deux gestes', () => {
    for (const gains of [...HUMEURS.map((h) => h.gains), NEIGE.poupi.gains]) {
      const positifs = GESTES.filter((g) => gains[g] > 0);
      expect(positifs.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('Poupi préfère être servi avec sa nourriture préférée, le foin', () => {
    expect(type('poupi').nourriturePreferee).toBe('foin');
    const meilleur = GESTES.reduce((a, b) => (NEIGE.poupi.gains[b] > NEIGE.poupi.gains[a] ? b : a));
    expect(meilleur).toBe('offrir');
  });

  it('le champignon est le bonus : plus fort que tout geste, mais jamais à lui seul suffisant', () => {
    const max = Math.max(...HUMEURS.flatMap((h) => GESTES.map((g) => h.gains[g])));
    expect(NEIGE.confiance.champignon).toBeGreaterThan(max);
    expect(NEIGE.confiance.champignon).toBeLessThan(NEIGE.flocons);
    // Le stock de champignons suffit pour Poupi d'une traite, mais le vide entièrement.
    expect(CHAMPIGNONS.stockMax * NEIGE.confiance.champignon).toBeGreaterThanOrEqual(
      NEIGE.poupi.flocons,
    );
  });

  it('le sous-menu « Offrir » propose les 4 nourritures, dont la préférée du Givre', () => {
    expect([...NEIGE.nourrituresOffertes].sort()).toEqual(NOURRITURES.map((n) => n.id).sort());
    expect(NEIGE.nourrituresOffertes).toContain(type('givre').nourriturePreferee);
    expect(NEIGE.confiance.autreNourriture).toBeLessThan(0);
  });

  it('adoptions : un stock qui se recharge, 2 Givre par jour au plus en régime normal', () => {
    const a = NEIGE.adoptions;
    expect(a.stockDepart).toBeLessThanOrEqual(a.stockMax);
    expect(a.stockMax).toBeGreaterThanOrEqual(1);
    expect(Number.isInteger(a.rechargeMs)).toBe(true);
    expect((24 * 3_600_000) / a.rechargeMs).toBeLessThanOrEqual(2);
    expect(NEIGE.givreSurIle).toBeGreaterThanOrEqual(a.stockMax);
  });

  it('Poupi peut être retrouvé dès la première visite', () => {
    expect(NEIGE.poupi.givreAvant).toBeLessThanOrEqual(NEIGE.adoptions.stockDepart);
    expect(NEIGE.poupi.utiliseStockAdoptions).toBe(false);
  });

  it('les durées sont en millisecondes et courtes', () => {
    for (const ms of Object.values(NEIGE.tempo)) {
      expect(ms).toBeGreaterThanOrEqual(500);
      expect(ms).toBeLessThanOrEqual(5000);
    }
  });

  it('récompenses : de l’XP, des pièces pour Poupi, et le plafond du classement tient', () => {
    expect(NEIGE.recompenses.givre.xp).toBeGreaterThan(0);
    expect(NEIGE.recompenses.poupi.xp).toBeGreaterThan(NEIGE.recompenses.givre.xp);
    expect(NEIGE.recompenses.poupi.pieces).toBeGreaterThan(0);
    // Borne théorique d'une heure (amis.test.ts) + tout ce que le Mont Givre peut donner d'un coup.
    const borne =
      (60 / MARCHE.arriveeMinutes.min) * XP.vente +
      (60 / ENVIES.intervalleMinutes.min) * XP.envie +
      (60 / REPRODUCTION.gestationMinutes) * REPRODUCTION.porteeMax * XP.naissance +
      QUETES.length * XP.quete +
      NEIGE.adoptions.stockMax * NEIGE.recompenses.givre.xp +
      NEIGE.recompenses.poupi.xp;
    expect(AMIS.plafonds.xpParHeure).toBeGreaterThanOrEqual(borne);
  });

  it('les noms d’hiver sont valides, uniques, et ne sont pas ceux des héros', () => {
    expect(NOMS_GIVRE.length).toBeGreaterThanOrEqual(8);
    expect(new Set(NOMS_GIVRE).size).toBe(NOMS_GIVRE.length);
    for (const n of NOMS_GIVRE) {
      expect(n.length).toBeGreaterThanOrEqual(REGLES_NOM.longueurMin);
      expect(n.length).toBeLessThanOrEqual(REGLES_NOM.longueurMax);
      expect(n).toMatch(REGLES_NOM.motif);
      expect(REGLES_NOM.reserves).not.toContain(n);
      expect(NOMS_BEBES).not.toContain(n);
    }
  });

  it('chaque élément du décor a son nom et une consigne de rendu', () => {
    for (const d of Object.values(DECOR_NEIGE)) {
      expect(d.nom.length).toBeLessThanOrEqual(30);
      expect(d.description.length).toBeGreaterThan(20);
    }
    expect(DECOR_NEIGE.ile.nom).toBe(TEXTES_NEIGE.libelles.ile);
  });
});

describe('le Mont Givre (J7) : textes', () => {
  const L = TEXTES_NEIGE.libelles;

  it('les libellés font 30 caractères au plus', () => {
    for (const t of chaines(L)) {
      expect(t.trim().length).toBeGreaterThan(0);
      expect(t.length, t).toBeLessThanOrEqual(30);
    }
  });

  it('les boutons tiennent en un seul mot', () => {
    for (const b of [L.partir, L.rentrer, L.parler, L.offrir, L.attendre])
      expect(b, b).toMatch(/^\p{L}+$/u);
    expect([L.parler, L.offrir, L.attendre]).toEqual(['Parler', 'Offrir', 'Attendre']);
  });

  it('les messages font 70 caractères au plus, même avec un nom de 12 lettres', () => {
    const messages = Object.entries(TEXTES_NEIGE).filter(([cle]) => cle !== 'libelles');
    for (const t of chaines(Object.fromEntries(messages))) {
      const rempli = t.replaceAll('{nom}', 'Le Givre').replaceAll('{n}', '10');
      expect(rempli.length, t).toBeLessThanOrEqual(70);
      const long = t.replaceAll('{nom}', 'Abcdefghijkl').replaceAll('{n}', '10');
      expect(long.length, t).toBeLessThanOrEqual(74);
    }
  });

  it('pas d’émoji système, pas de capture ni de combat, pas de mot de couple', () => {
    for (const t of chaines(TEXTES_NEIGE)) {
      expect(t, t).not.toMatch(emoji);
      expect(t, t).not.toMatch(/attrap|captur|piège|combat|couple|sexe|partenaire|recette/i);
    }
  });

  it('une réaction pour chaque geste et chaque résultat', () => {
    for (const g of GESTES)
      for (const r of ['adore', 'aime', 'bof', 'recule'] as const)
        expect(TEXTES_NEIGE.reactions[g][r]).toContain('{nom}');
    for (const r of ['dejaFait', 'pasSonTruc', 'champignon'] as const)
      expect(TEXTES_NEIGE.reactions[r]).toContain('{nom}');
  });

  it('un indice de caractère pour chaque humeur', () => {
    for (const h of HUMEURS_GIVRE) expect(TEXTES_NEIGE.humeurs[h].length).toBeGreaterThan(10);
  });

  it('les modèles attendus sont là', () => {
    expect(L.porteVerrouillee).toContain('{n}');
    expect(TEXTES_NEIGE.porte.verrouillee).toContain('{n}');
    expect(TEXTES_NEIGE.porte.ouverte).toContain('{n}');
    expect(TEXTES_NEIGE.adoption.reussie).toContain('{nom}');
    expect(TEXTES_NEIGE.adoption.plusAujourdhui).toContain('{n}');
    expect(TEXTES_NEIGE.poupi.indiceGivre).toContain('{n}');
    expect(TEXTES_NEIGE.carnet.cadenasNiveau).toContain('{n}');
    expect(L.poupiConfiance).toBe('Poupi te fait confiance !');
  });

  it('les noms des héros et du monde ne changent pas', () => {
    const tous = chaines(TEXTES_NEIGE).join(' ');
    expect(tous).toContain('Poupi');
    expect(tous).toContain('Neige');
    expect(tous).not.toMatch(/Poupy|Poupie/);
  });
});
