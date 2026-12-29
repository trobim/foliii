import { describe, expect, it } from 'vitest';
import { ajouterEnnemi, ajouterTir } from './avancer';
import type { Commande, Ennemi, Monde, Niveau } from './index';
import { avancer, creerMonde, enSelle, NIVEAUX, reprendre, RIEN, robot, SOL } from './index';
import type { TypeTir } from './types';
import {
  APPRENTI,
  ARBALETRIER,
  ATTAQUES,
  CAGE,
  CHAUVE,
  CHEVALIER,
  CROUTON,
  GARGOUILLE,
  HERSE,
  MAREE,
  MIMIC,
  MUR,
  RAGE,
  type TypeEnnemi,
} from './reglages';

const COUR: Niveau = {
  id: 'pontlevis',
  medaille: 1,
  longueur: 3000,
  plateformes: [],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60],
};
const HEROS = ['popcorn', 'chocolat', 'mimou', 'poupi'] as const;
const LARGEURS = [480, 780, 880];

const monde = (niveau = COUR, x = 300): Monde => {
  const m = creerMonde('popcorn', { niveau, largeurVue: 780 });
  m.joueur.x = x;
  m.joueur.invincible = 0;
  return m;
};
const jouer = (m: Monde, c: Partial<Commande>, pas: number, a?: () => void): number => {
  let coups = 0;
  for (let i = 0; i < pas; i++) {
    avancer(m, { ...RIEN, ...c });
    coups += m.evenements.filter((e) => e.type === 'aie').length;
    a?.();
  }
  return coups;
};
/** Le héros court vers `but`, puis attend. */
const versLe = (m: Monde, but: number): Partial<Commande> => ({
  droite: but - m.joueur.x > 5,
  gauche: but - m.joueur.x < -5,
});
/** Un boss du château à sa place, qui commence cette attaque. */
function face(
  type: TypeEnnemi,
  etat: Ennemi['etat'],
  o: { heros?: (typeof HEROS)[number]; largeurVue?: number; graine?: number; x?: number } = {},
): { m: Monde; e: Ennemi } {
  const { heros = 'popcorn', largeurVue = 780, graine = 1, x = 200 } = o;
  const m = creerMonde(heros, { niveau: COUR, largeurVue, graine });
  m.joueur.x = m.camera + x;
  m.joueur.invincible = 0;
  const e = ajouterEnnemi(m, type, m.camera + largeurVue - 78);
  [e.etat, e.t, e.dir] = [etat, 0, -1];
  return { m, e };
}

describe('les légumes du château préviennent toujours', () => {
  it.each([
    ['chevalier', 'elan', CHEVALIER.elan],
    ['apprenti', 'lance', APPRENTI.visee],
    ['chauve', 'elan', CHAUVE.elan],
    ['arbaletrier', 'lance', ARBALETRIER.visee],
    ['gargouille', 'elan', GARGOUILLE.elan],
    ['mimic', 'elan', MIMIC.elan],
  ] as const)('%s', (type, etat, signal) => {
    const m = monde();
    const e = ajouterEnnemi(m, type, m.joueur.x + 120, type === 'chauve' ? SOL - 124 : SOL);
    [e.dir, e.etat, e.t] = [-1, etat, 0];
    const { x } = e;
    expect(jouer(m, {}, signal - 1)).toBe(0);
    expect(m.tirs).toEqual([]);
    expect(Math.abs(e.x - x)).toBeLessThan(2);
  });

  it('la gargouille est en pierre tant qu’elle dort', () => {
    const perdu = (etat: 'marche' | 'pose', type: TypeTir = 'mais'): number => {
      const m = monde();
      const e = ajouterEnnemi(m, 'gargouille', m.joueur.x + 300, SOL);
      [e.dir, e.etat, e.t] = [-1, etat, 0];
      const { vie } = e;
      const pose = { x: e.x - 60, y: SOL - 24, vx: 9, vy: 0, g: 0, reste: 60 };
      const touches = type === 'flammes' ? { touches: [] } : {};
      ajouterTir(m, { type, ami: true, ...pose, ...touches });
      jouer(m, {}, 12);
      return vie - e.vie;
    };
    expect(perdu('marche')).toBe(0);
    // Les flammes passent à travers tout, sauf la pierre.
    expect(perdu('marche', 'flammes')).toBe(0);
    expect(perdu('pose', 'flammes')).toBeGreaterThan(0);
    expect(perdu('pose')).toBeGreaterThan(0);
  });

  it('un croûton reçu sur la tête reste un abri', () => {
    const m = monde();
    const { x, vie } = m.joueur;
    const pose = { x, y: SOL - 70, vx: 0, vy: 3, g: 0, reste: 200 };
    ajouterTir(m, { type: 'crouton', ami: false, ...pose });
    jouer(m, {}, 30);
    expect(m.joueur.vie).toBeLessThan(vie);
    expect(m.plateformes.some((p) => p.reste !== undefined && x > p.x && x < p.x + p.l)).toBe(true);
  });

  it('le coffre-radis dort tant qu’on reste loin', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'mimic', m.joueur.x + MIMIC.portee + 60, SOL);
    jouer(m, {}, 200);
    expect(e.etat).not.toBe('elan');
    m.joueur.x = e.x - MIMIC.portee + 20;
    jouer(m, {}, 2);
    expect(e.etat).toBe('elan');
  });
});

describe('les attaques des boss du château', () => {
  it.each(HEROS)('les herses : %s a toujours le temps de changer de place', (heros) => {
    for (const largeurVue of LARGEURS)
      for (let x = 30; x < largeurVue - 190; x += 35) {
        const { m, e } = face('panais', 'canon', { heros, largeurVue, x });
        let coups = 0;
        for (let i = 0; i < ATTAQUES.visee + HERSE.tour * 3 && e.etat === 'canon'; i++) {
          // Les herses qui n'ont pas encore frappé ; on va au milieu de la place libre la plus proche.
          const tombent = m.tirs.filter((t) => t.type === 'herse' && t.reste > 0).map((t) => t.x);
          const libres = tombent
            .flatMap((h) => [h - HERSE.l, h + HERSE.l])
            .filter((h) => h > m.camera + 20 && h < e.x - 50 && !tombent.includes(h))
            .sort((a, b) => Math.abs(a - m.joueur.x) - Math.abs(b - m.joueur.x));
          coups += jouer(m, tombent.length ? versLe(m, libres[0]!) : {}, 1);
        }
        expect(coups, `${largeurVue} ${x}`).toBe(0);
      }
  });

  it.each(HEROS)('la pluie de flèches : %s reste au sec en suivant la trouée', (heros) => {
    for (const largeurVue of LARGEURS)
      for (let x = 60; x < largeurVue - 200; x += 60) {
        const { m, e } = face('archer', 'canon', { heros, largeurVue, x });
        let coups = 0;
        for (let i = 0; i < 420 && e.etat === 'canon'; i++) {
          // La volée la plus basse qui n'est pas encore passée.
          const bas = m.tirs
            .filter((t) => t.type === 'trait' && t.y < SOL - 20)
            .sort((a, b) => b.y - a.y)[0];
          coups += jouer(m, bas ? versLe(m, bas.trouee!) : {}, 1);
        }
        expect(coups, `${largeurVue} ${x}`).toBe(0);
      }
  });

  it('la soupe déborde : au sol on est brûlé, sur un croûton non, même après un solo', () => {
    const duree = ATTAQUES.visee + MAREE.apres + MAREE.alerte + MAREE.duree;
    for (const largeurVue of LARGEURS) {
      const sol = face('cuistot', 'canon', { largeurVue, x: 145 });
      expect(jouer(sol.m, {}, duree)).toBeGreaterThan(0);

      const { m } = face('cuistot', 'canon', { largeurVue, x: 145 });
      jouer(m, {}, ATTAQUES.visee + 60);
      m.joueur.rage = RAGE.max;
      jouer(m, { solo: true }, 1);
      let coups = jouer(m, {}, MAREE.apres - 61);
      const pain = m.plateformes.find((f) => f.reste !== undefined)!;
      expect(pain).toBeDefined();
      for (let i = 0; i < MAREE.alerte + MAREE.duree; i++) {
        const monte = m.joueur.y > pain.y;
        const but = pain.x + pain.l / 2;
        coups += jouer(m, { ...versLe(m, but), saut: monte && m.joueur.auSol }, 1);
      }
      expect(coups, String(largeurVue)).toBe(0);
      // Puis le pain fond.
      jouer(m, {}, CROUTON.reste, () => (m.joueur.invincible = 99));
      expect(m.plateformes).not.toContain(pain);
    }
  });

  it.each(HEROS)('la cage : %s sort de son ombre à temps', (heros) => {
    for (const largeurVue of LARGEURS) {
      const { m, e } = face('geolier', 'canon', { heros, largeurVue, x: largeurVue / 2 });
      let coups = 0;
      let cote = 1;
      for (let i = 0; i < 400 && e.etat === 'canon'; i++) {
        const cage = m.tirs.find((t) => t.type === 'cage');
        // On ne bouge que quand elle se fige.
        const fige = cage && cage.reste <= CAGE.fige + CAGE.duree;
        if (!fige) cote = m.joueur.x > m.camera + largeurVue / 2 ? -1 : 1;
        coups += jouer(m, fige ? { droite: cote > 0, gauche: cote < 0 } : {}, 1);
      }
      expect(coups, String(largeurVue)).toBe(0);
    }
  });

  it('le mur de feu : on reste au sol quand la porte est en bas, on saute quand elle est en haut', () => {
    const passer = (haut: boolean, saute: number | null): number => {
      const m = monde();
      const pose = { x: m.joueur.x + 200, y: SOL - 40, vx: -MUR.vitesse, vy: 0, g: 0, reste: 900 };
      ajouterTir(m, { type: 'mur', ami: false, ...pose, attend: 0, ...(haut && { gros: true }) });
      let coups = 0;
      for (let i = 0; i < 120; i++)
        coups += jouer(m, { saut: saute !== null && i >= saute && i < saute + 20 }, 1);
      return coups;
    };
    expect(passer(false, null)).toBe(0);
    expect(passer(true, null)).toBeGreaterThan(0);
    // Il y a au moins dix instants de suite où sauter suffit : pas besoin d'être parfait.
    const bons = Array.from({ length: 70 }, (_, i) => passer(true, i) === 0);
    const suite = bons.reduce(
      ({ s, max }, b) => ({ s: b ? s + 1 : 0, max: Math.max(max, b ? s + 1 : 0) }),
      {
        s: 0,
        max: 0,
      },
    ).max;
    expect(suite).toBeGreaterThanOrEqual(10);
  });

  it('un gros chou cassé à temps repart et fait mal à la catapulte', () => {
    const { m, e } = face('catapulte', 'canon');
    jouer(m, {}, ATTAQUES.visee + 2);
    const chou = m.tirs.find((t) => t.type === 'chou-geant')!;
    chou.vie = 1;
    const { vie } = e;
    ajouterTir(m, {
      type: 'mais',
      ami: true,
      ...{ x: chou.x - 40, y: chou.y, vx: 9, vy: 0, g: 0, reste: 60 },
    });
    jouer(m, {}, 10);
    expect(chou.vx).toBeGreaterThan(0);
    jouer(m, {}, 90, () => (m.joueur.invincible = 99));
    expect(vie - e.vie).toBeGreaterThan(20);
  });

  it('la couronne ne sort jamais de l’écran, et revient', () => {
    for (const largeurVue of LARGEURS) {
      const { m, e } = face('romanesco', 'canon', { largeurVue });
      let vue = 0;
      let finie = false;
      jouer(m, {}, 600, () => {
        m.joueur.invincible = 99;
        const c = m.tirs.find((t) => t.type === 'couronne');
        finie ||= vue > 0 && e.etat !== 'canon';
        if (!c || finie) return;
        vue++;
        expect(c.x).toBeGreaterThan(m.camera - 20);
        expect(c.x).toBeLessThan(m.camera + largeurVue + 20);
        expect(c.y).toBeLessThanOrEqual(SOL + 4);
      });
      expect(vue).toBeGreaterThan(100);
      expect(finie).toBe(true);
    }
  });
});

describe('le petit dragon', () => {
  it('nous emmène au-dessus des remparts, et nous repose', () => {
    const niveau: Niveau = {
      ...COUR,
      id: 'remparts',
      monture: { de: 400, a: 900, engin: 'dragon' },
    };
    const m = monde(niveau);
    jouer(m, { droite: true }, 60);
    expect(enSelle(m)).toBe(true);
    jouer(m, { droite: true }, 400);
    expect(enSelle(m)).toBe(false);
  });

  it('est là aussi quand on reprend au milieu des remparts', () => {
    const { reprises, monture } = NIVEAUX.remparts!;
    const reprise = reprises.findIndex((x) => x < monture!.de && x > monture!.de - 120);
    expect(reprise).toBeGreaterThan(0);
    const m = creerMonde('popcorn', { niveau: NIVEAUX.remparts!, reprise });
    m.phase = 'perdu';
    const suite = reprendre(m);
    jouer(suite, { droite: true }, 90);
    expect(enSelle(suite)).toBe(true);
    // Et le robot sait le piloter.
    for (let i = 0; i < 200; i++) avancer(suite, robot(suite));
    expect(suite.joueur.ko).toBeFalsy();
  });
});
