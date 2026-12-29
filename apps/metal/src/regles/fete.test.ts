import { describe, expect, it } from 'vitest';
import { ajouterEnnemi, ajouterTir } from './avancer';
import type { Commande, Ennemi, Monde, Niveau } from './index';
import { avancer, chuteFusee, creerMonde, NIVEAUX, reprendre, RIEN, robot, SOL } from './index';
import {
  ARTIFICIER,
  ATTAQUES,
  AUTOTAMPON,
  CERCEAU,
  DOUBLE,
  ESPRIT,
  HALTERE,
  NACELLE,
  type TypeEnnemi,
} from './reglages';
import type { TypeTir } from './types';

const PLACE: Niveau = {
  id: 'autos',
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
const face = (type: TypeEnnemi, x = 200): { m: Monde; e: Ennemi } => {
  const m = monde();
  m.joueur.x = x;
  const e = ajouterEnnemi(m, type, LARGE - 80, SOL);
  [e.dir, e.etat, e.t] = [-1, 'canon', ATTAQUES.visee - 1];
  return { m, e };
};
const vole = (m: Monde, type: TypeTir) => m.tirs.filter((t) => t.type === type);

describe('les légumes de la fête', () => {
  it('l’auto tamponneuse rebondit sur le bord, revient, puis cale', () => {
    const m = monde();
    m.joueur.invincible = 9999;
    const e = ajouterEnnemi(m, 'autotampon', 160, SOL);
    [e.dir, e.etat, e.t] = [-1, 'elan', AUTOTAMPON.elan - 1];
    const sens = new Set<number>();
    for (let i = 0; i < 260 && (e.etat as string) !== 'attente'; i++) {
      avancer(m, RIEN);
      if ((e.etat as string) === 'charge') sens.add(e.dir);
    }
    expect(sens).toEqual(new Set([-1, 1]));
    expect(e.etat).toBe('attente');
  });

  it('le chou-ballon ne lâche son pétard qu’au-dessus du héros, et prévient', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'choufleur', m.joueur.x + 220, SOL - 150);
    for (let i = 0; i < 400 && vole(m, 'petard').length === 0; i++) avancer(m, RIEN);
    const [p] = vole(m, 'petard');
    expect(Math.abs(p!.cible! - m.joueur.x)).toBeLessThan(40);
    expect(e.y).toBeLessThan(SOL - 120);
  });

  it('on ne touche le fantôme que quand il se montre', () => {
    const perdu = (etat: 'marche' | 'attente'): number => {
      const m = monde();
      const e = ajouterEnnemi(m, 'esprit', m.joueur.x + 200, SOL - 10);
      [e.dir, e.etat, e.t] = [-1, etat, 0];
      const { vie } = e;
      const pose = { x: e.x - 60, y: SOL - 26, vx: 9, vy: 0, g: 0, reste: 60 };
      ajouterTir(m, { type: 'mais', ami: true, ...pose });
      jouer(m, {}, 12);
      return vie - e.vie;
    };
    expect(perdu('marche')).toBe(0);
    expect(perdu('attente')).toBeGreaterThan(0);
  });

  it('invisible, le fantôme ne blesse pas ; il se montre avant de foncer', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'esprit', m.joueur.x + 4, SOL - 26);
    e.t = 0;
    const { vie } = m.joueur;
    jouer(m, {}, ESPRIT.pause - 4);
    expect(m.joueur.vie).toBe(vie);
    jouer(m, {}, 10);
    expect(e.etat).toBe('elan');
  });

  it('le piment-fusée montre où il tombe, et on a le temps de filer', () => {
    const chute = (bouge: boolean): number => {
      const m = monde();
      m.joueur.x = 300;
      const e = ajouterEnnemi(m, 'artificier', 480, SOL);
      [e.etat, e.t] = ['elan', ARTIFICIER.elan - 1];
      const { vie } = m.joueur;
      for (let i = 0; i < 300 && (e.etat as string) !== 'pose'; i++)
        avancer(m, { ...RIEN, gauche: bouge && chuteFusee(e) !== null });
      expect(e.etat).toBe('pose');
      return vie - m.joueur.vie;
    };
    expect(chute(false)).toBeGreaterThan(0);
    expect(chute(true)).toBe(0);
  });

  it('la boîte à surprise lance trois tartes', () => {
    const m = monde();
    ajouterEnnemi(m, 'diablotin', m.joueur.x + 180, SOL);
    let tartes = 0;
    for (let i = 0; i < 160 && tartes === 0; i++) {
      avancer(m, RIEN);
      tartes = vole(m, 'tarte').length;
    }
    expect(tartes).toBe(3);
  });
});

describe('les boss de la fête', () => {
  it('l’auto vide va jusqu’au bord, revient, et rentre au garage', () => {
    const { m } = face('avocat');
    m.joueur.invincible = 9999;
    jouer(m, {}, 30);
    const [auto] = vole(m, 'auto');
    expect(auto!.vx).toBeLessThan(0);
    for (let i = 0; i < 300 && auto!.vx < 0; i++) avancer(m, RIEN);
    expect(auto!.vx).toBeGreaterThan(0);
    for (let i = 0; i < 300 && m.tirs.includes(auto!); i++) avancer(m, RIEN);
    expect(m.tirs).not.toContain(auto);
  });

  it('l’haltère gronde avant de faire trembler la terre des deux côtés', () => {
    const { m } = face('costaud', 260);
    m.joueur.invincible = 9999;
    for (let i = 0; i < 300 && vole(m, 'onde').length === 0; i++) avancer(m, RIEN);
    const ondes = vole(m, 'onde');
    expect(ondes.map((o) => Math.sign(o.vx)).sort()).toEqual([-1, 1]);
    const avant = ondes.map((o) => o.x);
    jouer(m, {}, HALTERE.secousse - 4);
    expect(ondes.map((o) => o.x)).toEqual(avant);
    jouer(m, {}, 12);
    expect(ondes[0]!.x).not.toBe(avant[0]);
  });

  it('la nacelle orange passe pile où est le héros, les autres le laissent tranquille', () => {
    const { m } = face('patisson', 260);
    m.joueur.invincible = 9999;
    jouer(m, {}, 3);
    const nacelles = vole(m, 'nacelle');
    expect(nacelles).toHaveLength(NACELLE.nombre);
    const pres = nacelles.map(() => Infinity);
    for (let i = 0; i < 320 && nacelles[0]!.large! < 480; i++) {
      avancer(m, RIEN);
      nacelles.forEach((n, k) => {
        pres[k] = Math.min(pres[k]!, Math.hypot(n.x - 260, n.y - (SOL - 25)));
      });
    }
    expect(nacelles[0]!.gros).toBe(true);
    expect(pres[0]).toBeLessThan(20);
    expect(Math.min(...pres.slice(1))).toBeGreaterThan(60);
  });

  it('l’homme-canon rebondit là où on est, puis rentre dans son canon', () => {
    const { m } = face('hommecanon', 300);
    m.joueur.invincible = 9999;
    jouer(m, {}, 3);
    const [homme] = vole(m, 'homme');
    const impacts: number[] = [];
    let avant = homme!.vy;
    for (let i = 0; i < 900 && m.tirs.includes(homme!); i++) {
      avancer(m, RIEN);
      if (avant > 0 && homme!.vy < 0) impacts.push(homme!.x);
      avant = homme!.vy;
    }
    expect(impacts.length).toBeGreaterThan(2);
    for (const x of impacts) expect(Math.abs(x - 300)).toBeLessThan(4);
    expect(m.tirs).not.toContain(homme);
  });

  it('le double refait nos pas : immobile il nous attrape, en marchant il nous suit', () => {
    const perdu = (c: (i: number) => Partial<Commande>): number => {
      const { m } = face('voyante', 460);
      const { vie } = m.joueur;
      for (let i = 0; i < DOUBLE.retard + 40; i++) avancer(m, { ...RIEN, ...c(i) });
      return vie - m.joueur.vie;
    };
    expect(perdu(() => ({}))).toBeGreaterThan(0);
    expect(perdu(() => ({ gauche: true }))).toBe(0);
  });

  it('un cerceau en bas se saute, un cerceau en haut se passe à pied', () => {
    const perdu = (gros: boolean, saute: boolean): number => {
      const m = monde();
      const { vie } = m.joueur;
      const y = SOL - (gros ? CERCEAU.bas : CERCEAU.haut);
      const pose = { x: m.joueur.x + 130, y, vx: -CERCEAU.vitesse, vy: 0, g: 0, reste: 900 };
      ajouterTir(m, { type: 'cerceau', ami: false, ...pose, ...(gros && { gros }) });
      for (let i = 0; i < 80; i++) avancer(m, { ...RIEN, saut: saute && i >= 30 && i < 60 });
      return vie - m.joueur.vie;
    };
    expect(perdu(true, false)).toBeGreaterThan(0);
    expect(perdu(true, true)).toBe(0);
    expect(perdu(false, false)).toBe(0);
  });

  it('le comte plonge là où était le héros, et sort par la gauche', () => {
    const plonge = (c: Partial<Commande>, loin = 380): number => {
      const { m, e } = face('comte', loin);
      [e.etat, e.t] = ['charge', 0];
      const { vie } = m.joueur;
      for (let i = 0; i < 400 && e.etat === 'charge'; i++)
        avancer(m, { ...RIEN, ...(e.ancre !== undefined && c) });
      expect(e.etat).toBe('arrive');
      return vie - m.joueur.vie;
    };
    expect(plonge({})).toBeGreaterThan(0);
    // Dès que son repère se voit, on a le temps de filer.
    for (const loin of [260, 380, 480]) expect(plonge({ gauche: true }, loin)).toBe(0);
  });
});

describe('le monde de la fête', () => {
  it('chaque niveau se finit, même après avoir perdu en route', () => {
    for (const n of ['autos', 'montagnes', 'chapiteau'] as const) {
      let m = creerMonde('popcorn', {
        niveau: NIVEAUX[n]!,
        largeurVue: LARGE,
        graine: 9,
        arme: 51,
      });
      jouer(m, { droite: true }, 200);
      m = reprendre(m);
      for (let i = 0; i < 60 * 60 * 8 && m.phase !== 'gagne'; i++) {
        if (m.phase === 'perdu') m = reprendre(m);
        avancer(m, robot(m));
      }
      expect(m.phase, n).toBe('gagne');
    }
  }, 60_000);
});
