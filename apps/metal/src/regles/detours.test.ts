import { describe, expect, it } from 'vitest';
import { ajouterEnnemi, ajouterTir } from './avancer';
import type { Commande, Ennemi, Monde, Niveau } from './index';
import { avancer, creerMonde, RIEN, robot, SOL } from './index';
import { ATTAQUES, BOTTE, DUEL, POUSSES, SKIEUR, type TypeEnnemi } from './reglages';
import type { TypeTir } from './types';

const PLACE: Niveau = {
  id: 'grange',
  medaille: 1,
  longueur: 3000,
  plateformes: [],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60],
};
const LARGE = 780;
const monde = (): Monde => {
  const m = creerMonde('popcorn', { niveau: PLACE, largeurVue: LARGE, graine: 4 });
  m.joueur.invincible = 0;
  return m;
};
const jouer = (m: Monde, c: Partial<Commande>, pas: number): void => {
  for (let i = 0; i < pas; i++) avancer(m, { ...RIEN, ...c });
};
/** Le boss à sa place, prêt à faire son numéro. */
const face = (type: TypeEnnemi, etat: Ennemi['etat'] = 'canon', x = 300) => {
  const m = monde();
  m.joueur.x = x;
  const e = ajouterEnnemi(m, type, LARGE - 80, SOL);
  [e.dir, e.etat, e.t] = [-1, etat, ATTAQUES.visee - 1];
  return { m, e };
};
const vole = (m: Monde, type: TypeTir) => m.tirs.filter((t) => t.type === type);
const jusqua = (m: Monde, type: TypeTir, max = 300): void => {
  for (let i = 0; i < max && vole(m, type).length === 0; i++) avancer(m, RIEN);
};

describe('les légumes des niveaux ajoutés', () => {
  it('le tas de foin ne bouge pas de loin, frémit, puis jaillit', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'botte', m.joueur.x + BOTTE.portee + 80, SOL);
    const { x } = e;
    jouer(m, {}, 90);
    expect(e.x).toBe(x);
    m.joueur.x = x - 60;
    jouer(m, {}, 6);
    expect(e.etat).toBe('elan');
    jouer(m, {}, BOTTE.elan);
    expect(e.y).toBeLessThan(SOL);
  });

  it('une spore éclate d’un seul tir', () => {
    const m = monde();
    ajouterEnnemi(m, 'sporeux', m.joueur.x + 200, SOL);
    jusqua(m, 'spore');
    expect(vole(m, 'spore')).toHaveLength(2);
    const [spore] = vole(m, 'spore');
    const tir = { x: spore!.x - 10, y: spore!.y, vx: 9, vy: 0, g: 0, reste: 60 };
    ajouterTir(m, { type: 'mais', ami: true, ...tir });
    jouer(m, {}, 3);
    expect(m.tirs).not.toContain(spore);
  });

  it('le skieur prévient, dévale, puis voit des étoiles', () => {
    const m = monde();
    m.joueur.invincible = 9999;
    const e = ajouterEnnemi(m, 'skieur', m.joueur.x + 200, SOL);
    [e.etat, e.t, e.dir] = ['elan', 0, -1];
    const { x } = e;
    jouer(m, {}, SKIEUR.elan - 2);
    expect(e.x).toBe(x);
    jouer(m, {}, SKIEUR.duree + 6);
    expect(e.x).toBeLessThan(x - 100);
    expect(e.etat).toBe('attente');
  });

  it('le chou des neiges lance deux boules, puis roule dedans', () => {
    const m = monde();
    m.joueur.invincible = 9999;
    const e = ajouterEnnemi(m, 'boulette', m.joueur.x + 170, SOL);
    jusqua(m, 'boule-neige');
    expect(vole(m, 'boule-neige')).toHaveLength(2);
    for (let i = 0; i < 300 && (e.etat as string) !== 'charge'; i++) avancer(m, RIEN);
    expect(e.etat).toBe('charge');
  });
});

describe('les boss des niveaux ajoutés', () => {
  it('les germes laissent un abri, et on a le temps d’y courir', () => {
    const { m } = face('germe');
    jusqua(m, 'tentacule');
    const germes = vole(m, 'tentacule').map((t) => t.x);
    // L'abri : le grand trou entre deux germes, tout près du héros.
    const i = germes.findIndex((x, k) => k > 0 && x - germes[k - 1]! > POUSSES.ecart * 1.5);
    expect(i).toBeGreaterThan(0);
    const abri = (germes[i]! + germes[i - 1]!) / 2;
    const { vie } = m.joueur;
    for (let k = 0; k < POUSSES.alerte + POUSSES.duree; k++) {
      const d = abri - m.joueur.x;
      avancer(m, { ...RIEN, droite: d > 4, gauche: d < -4 });
    }
    expect(m.joueur.vie).toBe(vie);
  });

  it('rester sans bouger au milieu des germes fait mal', () => {
    const { m } = face('germe');
    const { vie } = m.joueur;
    jouer(m, {}, POUSSES.alerte + POUSSES.duree + 10);
    expect(m.joueur.vie).toBeLessThan(vie);
  });

  it('la balle de foin roule ; on peut la casser', () => {
    const { m } = face('tracteur');
    jusqua(m, 'balle-ronde');
    m.joueur.invincible = 9999;
    const [balle] = vole(m, 'balle-ronde');
    expect(balle).toMatchObject({ roule: true });
    jouer(m, { tir: true }, 60);
    expect(m.tirs).not.toContain(balle);
  });

  it('Jalapeño prévient avant chaque coup, et jamais trois fois à la même hauteur', () => {
    const { m } = face('jalapeno');
    m.joueur.invincible = 9999;
    const vus = new Map<number, number>();
    for (let i = 0; i < DUEL.ecart * 3; i++) {
      avancer(m, RIEN);
      for (const t of vole(m, 'balle'))
        if (!vus.has(t.id)) {
          vus.set(t.id, t.y);
          expect(t.attend).toBeGreaterThan(DUEL.signal - 4);
        }
    }
    expect(vus.size).toBe(3);
    expect(new Set(vus.values()).size).toBeGreaterThan(1);
  });

  it('le lasso revient dans la patte du bandit', () => {
    const { m, e } = face('jalapeno', 'rugit');
    m.joueur.invincible = 9999;
    jusqua(m, 'lasso');
    const [lasso] = vole(m, 'lasso');
    let loin = lasso!.x;
    for (let i = 0; i < 300 && m.tirs.includes(lasso!); i++) {
      avancer(m, RIEN);
      loin = Math.min(loin, lasso!.x);
    }
    expect(loin).toBeLessThan(e.x - 200);
    expect(m.tirs).not.toContain(lasso);
  });

  it.each(['tracteur', 'germe', 'essoreuse', 'yeti', 'jalapeno'] as const)(
    '%s : le robot sait esquiver presque tous ses coups',
    (type) => {
      const { m, e } = face(type);
      e.vie = e.vieMax = 99999;
      let perdu = 0;
      const plein = m.joueur.vie;
      for (let i = 0; i < 60 * 40; i++) {
        const { vie } = m.joueur;
        avancer(m, robot(m));
        perdu += Math.max(0, vie - m.joueur.vie);
        m.joueur.vie = plein;
      }
      expect(perdu).toBeLessThan(40);
    },
  );
});
