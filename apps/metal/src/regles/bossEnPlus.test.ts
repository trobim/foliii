import { describe, expect, it } from 'vitest';
import type { Heros, Monde, Niveau, TypeEnnemi } from './index';
import { avancer, creerMonde, ENNEMIS, morsure, MURENE, NIVEAUX, RIEN, SOL, TORTUE } from './index';
import { ATTAQUES, COU, PHARE, SENSEI } from './reglages';
import { ajouterEnnemi, ajouterTir, frapper } from './avancer';
import { FICHES as DEUX_MONDES } from './bossEnPlus';
import { FICHES_CHATEAU } from './bossChateau';
import { FICHES_DETOURS } from './bossDetours';
import { FICHES_FETE } from './bossFete';
import { FICHES_NEON, phare } from './bossNeon';
import { FICHES_PYRAMIDES } from './bossPyramides';
import { efface } from './legumesNeon';

const VIDE: Niveau = {
  id: 'recif',
  medaille: 1,
  longueur: 3000,
  plateformes: [],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60],
};
const FICHES = {
  ...DEUX_MONDES,
  ...FICHES_NEON,
  ...FICHES_PYRAMIDES,
  ...FICHES_CHATEAU,
  ...FICHES_FETE,
  ...FICHES_DETOURS,
};
const NOUVEAUX = Object.keys(FICHES) as TypeEnnemi[];

/** Le boss à sa place, au début de cet état, le héros à `x` de la caméra. */
const face = (type: TypeEnnemi, etat: Monde['ennemis'][number]['etat'], x = 200) => {
  const m = creerMonde('popcorn' as Heros, { niveau: VIDE, largeurVue: 780 });
  m.joueur.x = m.camera + x;
  m.joueur.invincible = 0;
  const e = ajouterEnnemi(m, type, m.camera + m.largeurVue - FICHES[type]!.place);
  e.y = SOL - (FICHES[type]!.repose ?? 0);
  e.etat = etat;
  e.t = 0;
  return { m, e };
};
const jouer = (m: Monde, pas: number, a?: () => void): number => {
  let coups = 0;
  for (let i = 0; i < pas; i++) {
    avancer(m, RIEN);
    coups += m.evenements.filter((e) => e.type === 'aie').length;
    a?.();
  }
  return coups;
};

describe('les boss arrivés après coup', () => {
  it('chacun a son niveau, et chaque niveau a le sien', () => {
    const fins = Object.values(NIVEAUX).map((n) => n!.arenes.at(-1)!.vagues.flat()[0]!.type);
    expect(fins.filter((t) => !ENNEMIS[t].boss)).toEqual([]);
    expect(new Set(fins).size).toBe(fins.length);
    expect(NOUVEAUX.filter((t) => !fins.includes(t))).toEqual([]);
  });

  it.each(NOUVEAUX)('%s prévient avant chaque attaque', (type) => {
    for (const etat of new Set(FICHES[type]!.suite)) {
      const { m } = face(type, etat);
      expect(jouer(m, 35), etat).toBe(0);
      expect(m.tirs.filter((t) => !t.ami && Math.abs(t.x - m.joueur.x) < 30)).toEqual([]);
    }
  });

  it.each(NOUVEAUX)('%s finit toujours par se reposer', (type) => {
    for (const etat of new Set(FICHES[type]!.suite)) {
      const { m, e } = face(type, etat);
      let repos = false;
      for (let i = 0; i < 900 && !repos; i++) {
        m.joueur.invincible = 99;
        avancer(m, RIEN);
        repos = e.etat === 'attente';
      }
      expect(repos, etat).toBe(true);
    }
  });

  it('la carapace de la tortue arrête les tirs, sauf quand elle l’ouvre', () => {
    const perdu = (etat: 'charge' | 'lance'): number => {
      const { m, e } = face('tortue', etat);
      const { vie } = e;
      const pose = { x: e.x - 60, y: SOL - 24, vx: 9, vy: 0, g: 0, reste: 60 };
      ajouterTir(m, { type: 'mais', ami: true, ...pose });
      jouer(m, 12);
      return vie - e.vie;
    };
    expect(perdu('charge')).toBe(0);
    expect(perdu('lance')).toBeGreaterThan(0);
  });

  it('la tortue roule jusqu’au bord et revient à sa place', () => {
    const { m, e } = face('tortue', 'charge');
    let mini = Infinity;
    for (let i = 0; i < 500 && e.etat === 'charge'; i++) {
      m.joueur.invincible = 99;
      avancer(m, RIEN);
      mini = Math.min(mini, e.x - m.camera);
    }
    expect(mini).toBeLessThan(60);
    expect(e.x - m.camera).toBeGreaterThan(m.largeurVue - TORTUE.place - 10);
  });

  it('la murène montre sa ligne, puis mord : au fond on évite la morsure du haut', () => {
    const { m, e } = face('murene', 'canon');
    e.tour = 3;
    jouer(m, 10);
    expect(morsure(m, e)).toEqual({ y: SOL - MURENE.haut, bout: null });
    expect(jouer(m, MURENE.signal + 110)).toBe(0);
    const bas = face('murene', 'canon');
    bas.e.tour = 1;
    expect(jouer(bas.m, MURENE.signal + 110)).toBe(1);
  });

  it('l’ancre du capitaine revient toujours dans sa patte', () => {
    const { m, e } = face('rutabaga', 'canon');
    let loin = Infinity;
    for (let i = 0; i < 700 && e.etat === 'canon'; i++) {
      m.joueur.invincible = 99;
      avancer(m, RIEN);
      for (const t of m.tirs) if (t.type === 'ancre') loin = Math.min(loin, t.x - m.camera);
    }
    expect(loin).toBeLessThan(m.largeurVue / 2);
    expect(m.tirs.some((t) => t.type === 'ancre')).toBe(false);
    expect(e.etat).toBe('attente');
  });

  it('dans le coin, la baleine ne nous écrase pas', () => {
    const { m, e } = face('baleine', 'elan', 24);
    let plusPres = Infinity;
    for (let i = 0; i < ATTAQUES.accroupi + ATTAQUES.vol + 2; i++) {
      m.joueur.invincible = 99;
      avancer(m, RIEN);
      plusPres = Math.min(plusPres, e.x - m.joueur.x);
    }
    expect(plusPres).toBeGreaterThan(ENNEMIS.baleine.l / 2);
  });

  it('le dernier œuf de la maman éclot', () => {
    const { m } = face('maman', 'lance');
    let oeufs = 0;
    jouer(m, 200, () => {
      m.joueur.invincible = 99;
      oeufs = Math.max(oeufs, m.ennemis.filter((e) => e.type === 'oeuf').length);
    });
    expect(oeufs).toBe(1);
  });

  it('la tête du diplo au sol prend plus de dégâts', () => {
    const { m, e } = face('diplo', 'frappe');
    const coup = (): number => {
      const { vie } = e;
      frapper(m, e, 10);
      return vie - e.vie;
    };
    expect(coup()).toBe(10);
    jouer(m, ATTAQUES.visee + COU.dure / 2);
    expect(coup()).toBe(10 * ATTAQUES.ouvert);
    jouer(m, COU.dure);
    expect(coup()).toBe(10);
  });

  it('le maître ninja disparaît, puis nous laisse le temps de nous retourner', () => {
    const { m, e } = face('sensei', 'disparait', 400);
    let cache = 0;
    let tot = Infinity;
    jouer(m, 200, () => {
      m.joueur.invincible = 99;
      if (efface(e) === 1 && tot === Infinity) cache = e.t;
      if (tot === Infinity && m.tirs.some((t) => t.type === 'etoile')) tot = e.t;
    });
    expect(cache).toBeGreaterThan(0);
    expect(tot - cache).toBeGreaterThanOrEqual(SENSEI.signal - 2);
  });

  it('le phare de l’hélichou se fige avant les balles', () => {
    const { m, e } = face('helichou', 'canon', 300);
    let fige = 0;
    for (let i = 0; i < 300 && !m.tirs.some((t) => t.type === 'balle'); i++) {
      m.joueur.invincible = 99;
      avancer(m, RIEN);
      if (phare(e)?.fige) fige++;
    }
    expect(fige).toBeGreaterThanOrEqual(PHARE.signal - 2);
  });

  it('l’hélichou passe au ras des têtes : sans sauter, on n’a rien', () => {
    const { m } = face('helichou', 'charge', 200);
    expect(jouer(m, 260)).toBe(0);
  });

  it('le maître ninja passe dans notre dos sans nous tirer, et ses étoiles nous visent', () => {
    const { m } = face('sensei', 'disparait', 300);
    m.joueur.dir = 1;
    const coups = jouer(m, 200);
    expect(coups).toBe(1);
    const autre = face('sensei', 'disparait', 300);
    jouer(autre.m, SENSEI.efface + SENSEI.absent + SENSEI.signal);
    expect(autre.m.joueur.x - autre.m.camera).toBeGreaterThan(290);
  });

  it.each(['araignee', 'sumo', 'robochou'] as const)(
    '%s ne blesse pas en rentrant celui qui a bien esquivé',
    (type) => {
      for (const x of [420, 560, 700, 758]) {
        const { m, e } = face(type, 'pose', x);
        e.x = m.camera + 340;
        e.coups = 1;
        e.vx = 0;
        let coups = 0;
        for (let i = 0; i < 400 && e.etat !== 'attente'; i++) {
          // On ne regarde que le retour, pas un nouveau bond.
          if (e.etat === 'elan' || e.etat === 'bond' || e.etat === 'tombe') m.joueur.invincible = 9;
          avancer(m, RIEN);
          if (e.etat === 'pose') e.coups = 1 + Number(type === 'araignee');
          coups += m.evenements.filter((v) => v.type === 'aie').length;
        }
        expect(coups, `${x}`).toBe(0);
      }
    },
  );

  it.each([480, 780, 880])('les vinyles vont jusqu’au bord sur un écran de %i', (largeurVue) => {
    const m = creerMonde('popcorn', { niveau: VIDE, largeurVue });
    const e = ajouterEnnemi(m, 'dj', m.camera + largeurVue - FICHES.dj!.place);
    e.etat = 'lance';
    e.t = 0;
    let loin = Infinity;
    jouer(m, 500, () => {
      m.joueur.invincible = 99;
      for (const t of m.tirs) if (t.type === 'vinyle') loin = Math.min(loin, t.x - m.camera);
    });
    expect(loin).toBeLessThan(60);
    expect(loin).toBeGreaterThan(0);
    expect(m.tirs.some((t) => t.type === 'vinyle')).toBe(false);
  });
});
