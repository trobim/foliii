import { describe, expect, it } from 'vitest';
import type { Commande, Heros, Monde, Niveau } from './index';
import {
  AIL,
  ECHALOTE,
  EPI,
  GEYSER,
  NAVET,
  ROI,
  AUBERGINE,
  avancer,
  BARON,
  FRIGO,
  GLACON,
  RAFALE,
  CHARBON,
  DRAISINE,
  LOCO,
  POUTRE,
  TRAIN,
  PIRATES,
  MARAIS,
  USINE,
  CIEL,
  ESPACE,
  RECIF,
  ALGUES,
  CRIQUE,
  EPAVE,
  COURANTS,
  PORT,
  ABYSSES,
  PALAIS,
  FOUGERES,
  NIDS,
  CASCADE,
  GEYSERS,
  CAVALCADE,
  FALAISE,
  GOUDRON,
  CRATERE,
  RUELLE,
  TOITS,
  MARCHE,
  METRO,
  AUTOROUTE,
  ATELIER,
  TOUR,
  GRATTECIEL,
  DUNES,
  OASIS,
  SOUK,
  TEMPLE,
  TOMBEAU,
  FLEUVE,
  TRESOR,
  PYRAMIDE,
  PONTLEVIS,
  FORET,
  CUISINES,
  CACHOTS,
  SORTILEGES,
  REMPARTS,
  BANQUET,
  DONJON,
  AUTOS,
  STANDS,
  MANOIR,
  ROUE,
  MIROIRS,
  MONTAGNES,
  VOYANCE,
  CHAPITEAU,
  EMPEREUR,
  LASER,
  PLAFOND,
  ROBOT,
  SOUCOUPE,
  ARTICHAUT,
  AVION,
  HARICOT,
  MECANO,
  SOUFFLE,
  PRESSE,
  SOLDAT,
  MIXEUR,
  FANTOME,
  FLAMMECHE,
  FOLLET,
  CAPITAINE,
  MATELOT,
  TONNEAU,
  CHOURAVE,
  cranArme,
  creerMonde,
  DUREE_FUSIL,
  ECROUS,
  FLAMME,
  GROTTE,
  SURGELES,
  VOLCAN,
  HEROS,
  JARDIN,
  PIMENT,
  RAGE,
  reprendre,
  RIEN,
  robot,
  SERRE,
  SOL,
  STALACTITE,
  TOMATE,
  VERRE,
  VISEE,
  ORDRE,
  GRANGE,
  CAVE,
  CUISINE,
  WESTERN,
  SKI,
} from './index';
import { ajouterEnnemi, ajouterTir, blesser, frapper } from './avancer';
import { lancerPoutre, roulerTonneau, tomberMeteore } from './pieges';

const VIDE: Niveau = {
  id: 'potager',
  medaille: 30,
  longueur: 3000,
  plateformes: [{ x: 200, y: SOL - 56, l: 130 }],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60, 900],
};
const TOUS = ['popcorn', 'chocolat', 'mimou', 'poupi'] as const;
const monde = (heros: Heros = 'popcorn', niveau = VIDE): Monde => creerMonde(heros, { niveau });
const jouer = (m: Monde, c: Partial<Commande>, pas: number): void => {
  for (let i = 0; i < pas; i++) avancer(m, { ...RIEN, ...c });
};

/** Coups reçus pendant ce pas. */
const pas = (m: Monde): number => m.evenements.filter((e) => e.type === 'aie').length;

describe('le héros', () => {
  it('court, et Popcorn court plus vite que Chocolat', () => {
    const [p, c] = [monde('popcorn'), monde('chocolat')];
    jouer(p, { droite: true }, 60);
    jouer(c, { droite: true }, 60);
    expect(p.joueur.x).toBeGreaterThan(180);
    expect(p.joueur.x).toBeGreaterThan(c.joueur.x);
  });

  it('chaque héros monte sur une plateforme d’un seul saut', () => {
    for (const heros of TOUS) {
      const m = monde(heros);
      m.joueur.x = 260;
      jouer(m, { saut: true }, 80);
      expect(m.joueur.y).toBe(SOL - 56);
      // Et en redescend avec bas + saut.
      jouer(m, {}, 2);
      jouer(m, { bas: true, saut: true }, 60);
      expect(m.joueur.y).toBe(SOL);
    }
  });

  it('une pression très brève suffit pour monter, même depuis la boue', () => {
    const niveau = { ...VIDE, boue: [{ x: 180, l: 200 }] };
    for (const heros of TOUS) {
      const m = monde(heros, niveau);
      m.joueur.x = 200;
      jouer(m, { droite: true }, 5);
      jouer(m, { droite: true, saut: true }, 2);
      jouer(m, { droite: true }, 45);
      expect(m.joueur.y).toBe(SOL - 56);
      expect(m.joueur.auSol).toBe(true);
    }
  });

  it('sans stick, vise dans huit directions, vers le bas seulement en l’air ou perché', () => {
    const m = monde();
    const vise = (c: Partial<Commande>): number => {
      jouer(m, c, 1);
      return m.joueur.visee;
    };
    expect(vise({ bas: true })).toBe(VISEE.auSol);
    expect(vise({ haut: true })).toBe(VISEE.haut);
    expect(vise({ haut: true, droite: true })).toBe(-VISEE.diagonale);
    jouer(m, { saut: true }, 5);
    expect(vise({ bas: true })).toBe(VISEE.bas);
    expect(vise({ bas: true, gauche: true })).toBe(VISEE.diagonale);
    expect(m.joueur.dir).toBe(-1);
  });

  it('le tir part exactement là où pointe le stick, tout autour du héros', () => {
    for (let degres = -180; degres < 180; degres += 15) {
      const angle = (degres * Math.PI) / 180;
      const m = monde('chocolat');
      m.joueur.y = SOL - 150;
      m.joueur.auSol = false;
      jouer(m, { angle, tir: true }, 1);
      const { vx, vy } = m.tirs[0]!;
      const ecart = Math.atan2(vy, vx) - angle;
      expect(Math.abs(Math.atan2(Math.sin(ecart), Math.cos(ecart)))).toBeLessThan(0.02);
    }
  });

  it('debout par terre, le canon ne vise pas sous ses pattes', () => {
    const m = monde();
    jouer(m, { angle: Math.PI / 2 }, 1);
    expect(m.joueur.visee).toBe(VISEE.auSol);
  });

  it('le stick presque droit tire à plat, presque vertical ne retourne pas le héros', () => {
    const m = monde();
    jouer(m, { angle: -VISEE.aPlat / 2 }, 1);
    expect(m.joueur.visee).toBe(0);
    jouer(m, { angle: -Math.PI / 2 - VISEE.demiTour / 2 }, 1);
    expect(m.joueur.dir).toBe(1);
    jouer(m, { angle: -Math.PI / 2 - VISEE.demiTour * 2 }, 1);
    expect(m.joueur.dir).toBe(-1);
  });

  it('collé à un légume ou à une caisse, le tir ne passe pas au travers', () => {
    for (const heros of TOUS) {
      for (const type of ['patate', 'pois', 'radis', 'chourave'] as const)
        for (const ecart of [4, 14, 24, 34]) {
          const m = monde(heros);
          m.joueur.invincible = 999;
          const e = ajouterEnnemi(m, type, m.joueur.x + ecart, SOL);
          jouer(m, { tir: true }, 2);
          expect(e.vie, `${type} à ${ecart}`).toBeLessThan(e.vieMax);
        }
      const m = monde(heros, { ...VIDE, obstacles: [{ type: 'caisse', x: 226 }] });
      m.joueur.x = 200;
      jouer(m, { tir: true }, 60);
      expect(m.obstacles).toHaveLength(0);
    }
  });

  it('sur une plateforme, bas + saut descend, mais bas + direction + saut saute', () => {
    for (const heros of TOUS) {
      const m = monde(heros);
      m.joueur.x = 260;
      m.joueur.y = SOL - 56;
      jouer(m, {}, 3);
      jouer(m, { bas: true, droite: true, saut: true }, 6);
      expect(m.joueur.y).toBeLessThan(SOL - 70);
    }
  });

  it('perché sur une plateforme, touche un légume juste en dessous', () => {
    for (const heros of TOUS) {
      const m = monde(heros);
      m.joueur.x = 260;
      m.joueur.y = SOL - 56;
      const pois = ajouterEnnemi(m, 'pois', 262, SOL);
      jouer(m, { bas: true, tir: true }, 40);
      expect(m.joueur.y).toBe(SOL - 56);
      expect(pois.vie).toBeLessThan(pois.vieMax);
    }
  });

  it('seul Popcorn fait un double saut', () => {
    const sommet = (heros: Heros): number => {
      const m = monde(heros);
      let haut = SOL;
      for (let i = 0; i < 90; i++) {
        avancer(m, { ...RIEN, saut: i % 20 < 18 });
        haut = Math.min(haut, m.joueur.y);
      }
      return SOL - haut;
    };
    expect(sommet('popcorn')).toBeGreaterThan(100);
    expect(sommet('chocolat')).toBeLessThan(80);
  });

  it('tire devant, en diagonale et en l’air', () => {
    const tir = (c: Partial<Commande>): { vx: number; vy: number } => {
      const m = monde();
      jouer(m, { tir: true, ...c }, 1);
      return m.tirs[0]!;
    };
    expect(tir({}).vx).toBeGreaterThan(8);
    expect(tir({ haut: true }).vy).toBeLessThan(-8);
    const diagonale = tir({ haut: true, gauche: true });
    expect(diagonale.vx).toBeLessThan(-5);
    expect(diagonale.vy).toBeLessThan(-5);
  });

  it('après un boss, un tir sur cinq ou sur trois devient énorme', () => {
    for (const [heros, pas] of [
      ['popcorn', 5 * HEROS.popcorn.cadence],
      ['chocolat', 3 * HEROS.chocolat.cadence],
    ] as const) {
      const gros = (arme: number): number => {
        const m = creerMonde(heros, { niveau: VIDE, arme });
        const vus = new Set<number>();
        for (let i = 0; i < pas; i++) {
          jouer(m, { tir: true }, 1);
          for (const t of m.tirs) if (t.gros) vus.add(t.id);
        }
        return vus.size;
      };
      expect(gros(0)).toBe(0);
      expect(gros(1)).toBe(1);
    }
  });

  it('le butin renforce l’arme un moment, puis la jauge se vide', () => {
    const m = monde();
    m.joueur.ecrous = ECROUS.paliers[0]! - 0.6;
    ajouterEnnemi(m, 'patate', 140, SOL).vie = 1;
    let mieux = 0;
    for (let i = 0; i < 90; i++) {
      jouer(m, { tir: true, droite: i > 30 }, 1);
      mieux += m.evenements.filter((e) => e.type === 'armePlus').length;
    }
    expect(mieux).toBe(1);
    jouer(m, {}, Math.ceil((ECROUS.marge + 2) / ECROUS.fuite));
    expect(cranArme(m.joueur)).toBe(0);
  });

  it.each([
    ['pois', 'pois'],
    ['tomate', 'flammes'],
    ['oignon', 'bulbes'],
    ['aubergine', 'couvercle'],
  ] as const)('%s lâche son arme (%s), qui touche puis s’épuise', (type, fusil) => {
    const m = monde();
    const e = ajouterEnnemi(m, type, 200, SOL);
    frapper(m, e, 99);
    const lache = m.bonus.find((b) => b.type === fusil)!;
    expect(lache).toBeDefined();
    m.joueur.x = 200;
    jouer(m, {}, 40);
    expect(m.joueur.fusil).toBe(fusil);
    const cible = ajouterEnnemi(m, 'patate', 290, SOL);
    cible.x = 330;
    m.joueur.invincible = 0;
    for (let i = 0; i < 70; i++) {
      jouer(m, { tir: true }, 1);
      // Elle reste à distance : seuls nos propres tirs pourraient nous blesser.
      if (cible.vie > 0) cible.x = Math.max(cible.x, 275);
    }
    expect(cible.vie).toBeLessThan(cible.vieMax);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
    jouer(m, {}, DUREE_FUSIL);
    expect(m.joueur.fusil).toBeNull();
  });

  it('un bulbe tiré en l’air retombe sans blesser le héros', () => {
    const m = monde();
    m.joueur.invincible = 0;
    m.joueur.fusil = 'bulbes';
    m.joueur.resteFusil = 60;
    jouer(m, { haut: true, tir: true }, 200);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
  });

  it('un coup rend invincible un moment, zéro vie fait recommencer au point de reprise', () => {
    const m = monde();
    jouer(m, { droite: true }, 400);
    expect(m.reprise).toBe(1);
    m.score = 700;
    blesser(m, 1, 1);
    blesser(m, 1, 1);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie - 1);
    m.joueur.invincible = 0;
    blesser(m, 99, 1);
    jouer(m, {}, 200);
    expect(m.phase).toBe('perdu');
    const neuf = reprendre(m);
    expect(neuf.phase).toBe('jeu');
    expect(neuf.joueur.x).toBe(900);
    expect(neuf.joueur.vie).toBe(HEROS.popcorn.vie);
    expect(neuf.score).toBe(700);
  });
});

describe('les légumes', () => {
  it('le popcorn écrase une patate, qui donne des points et de la rage', () => {
    const m = monde();
    ajouterEnnemi(m, 'patate', 260, SOL);
    jouer(m, { tir: true }, 60);
    expect(m.ennemis).toHaveLength(0);
    expect(m.score).toBe(100);
    expect(m.joueur.rage).toBeGreaterThan(0);
  });

  it('la tomate prévient avant d’exploser, et une tomate écrasée souffle ses voisines', () => {
    const m = monde();
    ajouterEnnemi(m, 'tomate', 90, SOL);
    jouer(m, {}, TOMATE.meche - 4);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
    const n = monde('chocolat');
    ajouterEnnemi(n, 'tomate', 250, SOL);
    ajouterEnnemi(n, 'patate', 275, SOL);
    jouer(n, { tir: true }, 40);
    expect(n.ennemis).toHaveLength(0);
  });

  it('le solo de guitare nettoie l’écran, seulement quand la jauge est pleine', () => {
    const m = monde();
    ajouterEnnemi(m, 'pois', 200, SOL);
    ajouterTir(m, { type: 'pois', ami: false, x: 250, y: 60, vx: -1, vy: 0, g: 0, reste: 99 });
    jouer(m, { solo: true }, 1);
    expect(m.ennemis).toHaveLength(1);
    jouer(m, {}, 1);
    m.joueur.rage = RAGE.max;
    jouer(m, { solo: true }, 1);
    expect(m.ennemis).toHaveLength(0);
    expect(m.tirs).toHaveLength(0);
    expect(m.joueur.rage).toBe(0);
  });
});

describe('la serre', () => {
  it('le couvercle de l’aubergine pare de face, pas de dos, et finit par casser', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'aubergine', 260, SOL);
    jouer(m, { tir: true }, 20);
    expect(e.vie).toBe(e.vieMax);
    expect(e.bouclier).toBeLessThan(AUBERGINE.bouclier);
    const dos = monde();
    const f = ajouterEnnemi(dos, 'aubergine', 200, SOL);
    f.dir = 1;
    jouer(dos, { tir: true }, 25);
    expect(f.vie).toBeLessThan(f.vieMax);
    for (let i = 0; i < 90 && e.vie > 0; i++) {
      m.joueur.invincible = 9;
      jouer(m, { tir: true }, 1);
    }
    expect(e.bouclier).toBeLessThanOrEqual(0);
    expect(e.vie).toBeLessThan(e.vieMax);
  });

  it('une vitre craque sous les pattes, tombe, puis revient', () => {
    const niveau = { ...VIDE, plateformes: [{ x: 200, y: SOL - 56, l: 130, verre: true }] };
    const m = monde('popcorn', niveau);
    m.joueur.x = 260;
    m.joueur.y = SOL - 56;
    jouer(m, {}, 20);
    expect(m.joueur.y).toBe(SOL - 56);
    jouer(m, {}, VERRE.tient + 40);
    expect(m.joueur.y).toBe(SOL);
    jouer(m, {}, VERRE.revient);
    expect(m.plateformes[0]!.casse).toBe(0);
  });

  it('un jet de gaz prévient, brûle, et grille aussi les légumes', () => {
    const niveau = { ...VIDE, flammes: [{ x: 60, decalage: 0 }] };
    const m = monde('popcorn', niveau);
    const eteint = FLAMME.periode - FLAMME.duree;
    m.joueur.invincible = 0;
    jouer(m, {}, eteint - 1);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
    const patate = ajouterEnnemi(m, 'patate', 62, SOL);
    jouer(m, {}, 30);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie - 1);
    expect(patate.vie).toBeLessThan(patate.vieMax);
  });

  it('le piment tremble avant de piquer, puis remonte', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'piment', 160);
    let prevenu = 0;
    for (let i = 0; i < 300 && e.etat !== 'bond'; i++) {
      jouer(m, {}, 1);
      if (e.etat === 'elan') prevenu++;
    }
    expect(prevenu).toBeGreaterThanOrEqual(PIMENT.elan - 1);
    for (let i = 0; i < 200 && e.etat === 'bond'; i++) jouer(m, {}, 1);
    const bas = e.y;
    jouer(m, {}, 60);
    expect(e.y).toBeLessThan(bas - 60);
  });

  it('Brocolosse reste à portée si la fenêtre rétrécit en plein combat', () => {
    const m = creerMonde('popcorn', { niveau: SERRE, reprise: 5, largeurVue: 880 });
    const boss = () => m.ennemis.find((e) => e.type === 'brocolosse');
    for (let i = 0; i < 4000 && boss()?.etat !== 'attente'; i++) avancer(m, robot(m));
    m.largeurVue = 480;
    jouer(m, {}, 90);
    expect(boss()!.x).toBeLessThan(m.camera + 480);
  });

  it('l’onde de Brocolosse se saute', () => {
    const onde = { type: 'onde', ami: false, y: SOL - 3, vx: -4, vy: 0, g: 0, reste: 200 } as const;
    for (const saut of [false, true]) {
      const m = monde();
      m.joueur.invincible = 0;
      ajouterTir(m, { ...onde, x: 130 });
      jouer(m, {}, 5);
      jouer(m, { saut }, 40);
      expect(m.joueur.vie).toBe(HEROS.popcorn.vie - (saut ? 0 : 1));
    }
  });
});

describe('la grotte', () => {
  it('la stalactite tremble, tombe, et on a le temps de s’écarter', () => {
    const niveau = { ...VIDE, stalactites: [60] };
    const [reste, part] = [monde('popcorn', niveau), monde('popcorn', niveau)];
    for (const m of [reste, part]) m.joueur.invincible = 0;
    jouer(reste, {}, STALACTITE.tremble);
    expect(reste.joueur.vie).toBe(HEROS.popcorn.vie);
    jouer(reste, {}, 60);
    expect(reste.joueur.vie).toBe(HEROS.popcorn.vie - 1);
    jouer(part, {}, 15);
    jouer(part, { droite: true }, 75);
    expect(part.joueur.vie).toBe(HEROS.popcorn.vie);
  });

  it('la stalactite tombe aussi sur les légumes', () => {
    const m = monde('popcorn', { ...VIDE, stalactites: [90] });
    const radis = ajouterEnnemi(m, 'radis', 90, SOL);
    m.joueur.invincible = 999;
    jouer(m, {}, 90);
    expect(radis.vie).toBeLessThan(radis.vieMax);
  });

  it('le wagonnet emmène le héros', () => {
    const m = monde('popcorn', { ...VIDE, wagons: [{ de: 100, a: 300, periode: 300 }] });
    m.joueur.x = 130;
    m.joueur.y = SOL - 60;
    jouer(m, {}, 150);
    expect(m.joueur.x).toBeGreaterThan(300);
    expect(m.joueur.y).toBeLessThan(SOL);
  });

  it('l’ail dort jusqu’à ce qu’on approche, prévient, puis remonte de l’autre côté', () => {
    const m = monde();
    const ail = ajouterEnnemi(m, 'ail', 420, 130);
    m.joueur.invincible = 9999;
    jouer(m, {}, 120);
    expect(ail.etat).toBe('dort');
    m.joueur.x = 330;
    jouer(m, {}, AIL.elan - 2);
    expect(ail.etat).toBe('elan');
    jouer(m, {}, 40);
    expect(ail.y).toBeGreaterThan(SOL - 60);
    jouer(m, {}, 45);
    expect(ail.x).toBeLessThan(330);
    expect(ail.y).toBeLessThan(SOL - 100);
  });

  it('la chourave en boule renvoie les tirs, puis a le tournis', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'chourave', 400, SOL);
    e.etat = 'charge';
    e.dir = 1;
    jouer(m, { tir: true }, 40);
    expect(e.vie).toBe(e.vieMax);
    m.joueur.invincible = 999;
    jouer(m, {}, CHOURAVE.duree - 38);
    expect(e.etat).toBe('attente');
    jouer(m, { tir: true, droite: e.x > m.joueur.x, gauche: e.x < m.joueur.x }, 60);
    expect(e.vie).toBeLessThan(e.vieMax);
  });

  it('le Baron remonte sans écraser le héros coincé à droite, il le repousse', () => {
    for (const [heros, stick] of [
      ['popcorn', {}],
      ['popcorn', { droite: true }],
      ['chocolat', { droite: true }],
    ] as const) {
      const m = monde(heros);
      const baron = ajouterEnnemi(m, 'baron', 500, SOL + BARON.fond);
      baron.etat = 'remonte';
      m.joueur.x = m.camera + m.largeurVue - 40;
      m.joueur.invincible = 0;
      jouer(m, stick, 80);
      expect(baron.etat).toBe('attente');
      expect(m.joueur.vie).toBe(HEROS[heros].vie);
      expect(m.joueur.x).toBeLessThan(baron.x);
    }
  });

  it('sous terre le Baron est intouchable, et ne téléporte jamais le héros', () => {
    const m = creerMonde('popcorn', { niveau: GROTTE, reprise: 5, arme: 2 });
    const boss = () => m.ennemis.find((e) => e.type === 'baron');
    let sousTerre = 0;
    for (let i = 0; i < 60 * 60 && m.phase === 'jeu'; i++) {
      const [x, vie, etat] = [m.joueur.x, boss()?.vie, boss()?.etat];
      avancer(m, robot(m));
      expect(Math.abs(m.joueur.x - x)).toBeLessThan(12);
      if (etat !== 'creuse' || boss()?.etat !== 'creuse' || boss()!.t < 42) continue;
      sousTerre++;
      expect(boss()!.vie).toBe(vie);
    }
    expect(sousTerre).toBeGreaterThan(60);
  });
});

describe('le supermarché gelé', () => {
  /** Une salle grande comme l'écran : la caméra ne bouge pas, comme pendant une bataille. */
  const SALLE = { ...VIDE, longueur: 640 };

  it('sur la glace, le héros glisse après avoir lâché le stick', () => {
    const glisse = (niveau: Niveau): number => {
      const m = monde('popcorn', niveau);
      m.joueur.x = 200;
      jouer(m, { droite: true }, 60);
      const x = m.joueur.x;
      jouer(m, {}, 40);
      return m.joueur.x - x;
    };
    expect(glisse(VIDE)).toBeLessThan(8);
    expect(glisse({ ...VIDE, glace: [{ x: 0, l: 900 }] })).toBeGreaterThan(24);
  });

  it('le blizzard pousse le héros, qui avance quand même', () => {
    const niveau = { ...VIDE, rafales: [{ x: 0, l: 900, force: -1.1 }] };
    for (const heros of TOUS) {
      const m = monde(heros, niveau);
      m.joueur.x = 300;
      jouer(m, {}, RAFALE.duree);
      expect(m.joueur.x).toBeLessThan(230);
      m.t = 0;
      const x = m.joueur.x;
      jouer(m, { droite: true }, RAFALE.duree);
      expect(m.joueur.x).toBeGreaterThan(x + 80);
    }
  });

  it('collé derrière une caisse en plein blizzard, on s’en éloigne', () => {
    const niveau: Niveau = {
      ...VIDE,
      glace: [{ x: 0, l: 900 }],
      rafales: [{ x: 0, l: 900, force: -1.1 }],
      obstacles: [{ type: 'sacs', x: 300 }],
    };
    for (const heros of TOUS) {
      const m = monde(heros, niveau);
      m.t = RAFALE.montee;
      m.joueur.x = 337;
      jouer(m, { droite: true }, 90);
      expect(m.joueur.x).toBeGreaterThan(380);
    }
  });

  it('le frigo qui redécolle ne ramène pas le héros passé à sa droite', () => {
    const m = monde('chocolat', SALLE);
    const frigo = ajouterEnnemi(m, 'frigo', 300, SOL);
    frigo.etat = 'pose';
    m.joueur.x = 390;
    for (let i = 0; i < FRIGO.pose + FRIGO.accroupi + 20; i++) {
      const { x } = m.joueur;
      jouer(m, { droite: true }, 1);
      expect(m.joueur.x).toBeGreaterThanOrEqual(x);
    }
  });

  it('le glaçon se brise avant que le pois ne souffre', () => {
    const m = monde();
    m.joueur.invincible = 9999;
    const e = ajouterEnnemi(m, 'glacon', 300, SOL);
    jouer(m, { tir: true }, 25);
    expect(e.vie).toBe(e.vieMax);
    expect(e.bouclier).toBeLessThan(GLACON.glace);
    jouer(m, { tir: true, droite: true }, 160);
    expect(e.vie).toBeLessThan(e.vieMax);
  });

  it('le lance-givre fige un légume, qui ne blesse plus, mais jamais un boss', () => {
    const m = monde();
    m.joueur.fusil = 'givre';
    m.joueur.resteFusil = 999;
    const radis = ajouterEnnemi(m, 'radis', 260, SOL);
    jouer(m, { tir: true }, 35);
    expect(radis.gele).toBeGreaterThan(0);
    m.joueur.invincible = 0;
    m.joueur.x = radis.x;
    jouer(m, {}, 20);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
    m.ennemis = [];
    m.joueur.x = 200;
    const frigo = ajouterEnnemi(m, 'frigo', 420, SOL);
    jouer(m, { tir: true }, 40);
    expect(frigo.vie).toBeLessThan(frigo.vieMax);
    expect(frigo.gele).toBe(0);
  });

  it('la boule de neige roule jusqu’au héros, un saut l’évite', () => {
    const jet = (saute: boolean): number => {
      const m = monde();
      m.joueur.invincible = 0;
      ajouterEnnemi(m, 'poireau', m.joueur.x + 200, SOL).t = 99;
      for (let i = 0; i < 160; i++) {
        const t = m.tirs.find((x) => x.type === 'neige');
        jouer(m, { saut: saute && t !== undefined && t.x - m.joueur.x < 50 }, 1);
      }
      return m.joueur.vie;
    };
    expect(jet(false)).toBeLessThan(HEROS.popcorn.vie);
    expect(jet(true)).toBe(HEROS.popcorn.vie);
  });

  it('le frigo aspire : immobile on est mordu, en courant on s’échappe', () => {
    for (const heros of TOUS)
      for (const fuit of [false, true]) {
        const m = monde(heros, SALLE);
        const frigo = ajouterEnnemi(m, 'frigo', m.camera + m.largeurVue - 80, SOL);
        frigo.etat = 'aspire';
        frigo.vie = 100;
        m.joueur.x = frigo.x - 160;
        m.joueur.invincible = 0;
        jouer(m, { gauche: fuit }, FRIGO.visee + FRIGO.aspire);
        if (fuit) expect(m.joueur.vie).toBe(HEROS[heros].vie);
        else expect(m.joueur.vie).toBeLessThan(HEROS[heros].vie);
      }
  });

  it('le frigo retombe où était le héros : on a le temps de filer, puis il regagne sa place sans blesser', () => {
    for (const heros of TOUS) {
      const m = monde(heros, SALLE);
      const place = m.camera + m.largeurVue - 80;
      const frigo = ajouterEnnemi(m, 'frigo', place, SOL);
      frigo.etat = 'saute';
      frigo.coups = 1;
      m.joueur.x = 320;
      m.joueur.invincible = 0;
      const etat = (): string => frigo.etat;
      while (frigo.y > FRIGO.haut || frigo.t < FRIGO.accroupi + FRIGO.suit) {
        jouer(m, {}, 1);
        expect(m.joueur.vie).toBe(HEROS[heros].vie);
      }
      expect(Math.abs(frigo.x - 320)).toBeLessThan(4);
      for (let i = 0; etat() !== 'pose' && i < 120; i++) jouer(m, { droite: true }, 1);
      expect(etat()).toBe('pose');
      expect(m.joueur.vie).toBe(HEROS[heros].vie);
      // Il repart : même juste sous sa place, le retour ne fait que repousser.
      m.tirs = [];
      m.joueur.invincible = 0;
      m.joueur.x = place;
      for (let i = 0; etat() !== 'attente' && i < 400; i++) {
        m.tirs = [];
        jouer(m, {}, 1);
      }
      expect(etat()).toBe('attente');
      jouer(m, { droite: true }, 30);
      expect(m.joueur.vie).toBe(HEROS[heros].vie);
      expect(m.joueur.x).toBeLessThan(frigo.x);
    }
  });
});

describe('le volcan', () => {
  const CRATERE: Niveau = { ...VIDE, id: 'volcan', lave: true, plateformes: [] };

  it('la lave brûle un peu et fait rebondir : on en ressort toujours', () => {
    for (const heros of TOUS) {
      const m = monde(heros, { ...CRATERE, boue: [{ x: 300, l: 250 }] });
      m.joueur.invincible = 0;
      m.joueur.x = 330;
      jouer(m, {}, 2);
      expect(m.joueur.vie).toBe(HEROS[heros].vie - 1);
      expect(m.joueur.vy).toBeLessThan(-6);
      jouer(m, { droite: true }, 200);
      expect(m.joueur.x).toBeGreaterThan(550);
      expect(m.joueur.vie).toBeGreaterThanOrEqual(HEROS[heros].vie - 3);
    }
  });

  it('le mur de lave rattrape qui traîne, jamais qui court', () => {
    for (const heros of TOUS)
      for (const court of [true, false]) {
        const m = monde(heros, { ...CRATERE, coulee: { de: 100, a: 1500, vitesse: 1.45 } });
        m.joueur.x = 120;
        m.joueur.invincible = 0;
        const patate = ajouterEnnemi(m, 'patate', 600, SOL);
        patate.gele = 9999;
        jouer(m, { droite: court }, 500);
        if (court) expect(m.joueur.vie).toBe(HEROS[heros].vie);
        else {
          expect(m.joueur.vie).toBeLessThan(HEROS[heros].vie);
          expect(m.joueur.x).toBeGreaterThan(m.coulee ?? Infinity);
          expect(patate.vie).toBeLessThanOrEqual(0);
        }
        jouer(m, {}, 900);
        expect(m.coulee).toBeLessThanOrEqual(1500);
      }
  });

  it('le mur de lave attend la fin de l’arène, même sur un écran très large', () => {
    const m = creerMonde('popcorn', { niveau: VOLCAN, reprise: 2, largeurVue: 880 });
    m.arenesFaites = 2;
    m.apparitionsFaites = 99;
    m.camera = 4920;
    m.joueur.x = 5600;
    for (let i = 0; i < 300; i++) {
      m.joueur.invincible = 9;
      jouer(m, { droite: true }, 1);
    }
    expect(m.arene).not.toBeNull();
    expect(m.joueur.x).toBeGreaterThan(5500);
    expect(m.coulee).toBeNull();
    m.arene = null;
    m.arenesFaites = 3;
    m.ennemis = [];
    jouer(m, { droite: true }, 2);
    expect(m.coulee).not.toBeNull();
  });

  it('une pierre tombe aussi tout au bord droit de l’écran', () => {
    const m = monde('popcorn', { ...CRATERE, longueur: 640 });
    m.joueur.invincible = 0;
    m.joueur.x = 618;
    tomberMeteore(m, 618);
    jouer(m, {}, 150);
    expect(m.joueur.vie).toBeLessThan(HEROS.popcorn.vie);
  });

  it('une pierre en feu montre où elle tombe, et on a le temps de filer', () => {
    for (const file of [false, true]) {
      const m = monde('chocolat', CRATERE);
      m.joueur.x = 300;
      m.joueur.invincible = 0;
      tomberMeteore(m, 300);
      expect(m.tirs[0]!.cible).toBe(300);
      const premiere = m.t;
      while (m.tirs.length > 0 && m.t < premiere + 200) {
        // Un réflexe d'enfant : un quart de seconde avant de bouger.
        jouer(m, { gauche: file && m.t > premiere + 15 }, 1);
      }
      expect(m.t - premiere).toBeGreaterThan(50);
      if (file) expect(m.joueur.vie).toBe(HEROS.chocolat.vie);
      else expect(m.joueur.vie).toBeLessThan(HEROS.chocolat.vie);
    }
  });

  it('l’échalote se gonfle avant de se jeter ; écrasée avant, elle ne part pas', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'echalote', m.joueur.x + 150, SOL);
    jouer(m, {}, 24);
    expect(e.etat).toBe('elan');
    jouer(m, {}, ECHALOTE.elan);
    expect(m.tirs.some((t) => t.type === 'echalote' && t.cible !== undefined)).toBe(true);
    const n = monde();
    const f = ajouterEnnemi(n, 'echalote', n.joueur.x + 150, SOL);
    jouer(n, {}, 24);
    frapper(n, f, 99);
    jouer(n, {}, ECHALOTE.elan);
    expect(n.tirs).toEqual([]);
    expect(n.legumes).toBe(1);
  });

  it('l’épi sème trois grains, le navet envoie une onde par coup de tambour', () => {
    const m = monde();
    ajouterEnnemi(m, 'epi', m.joueur.x + 150, SOL).t = EPI.pause;
    jouer(m, {}, EPI.visee + 2);
    expect(m.tirs.filter((t) => t.type === 'braise')).toHaveLength(3);
    const n = monde();
    ajouterEnnemi(n, 'navet', n.joueur.x + 200, SOL).t = NAVET.pause;
    let ondes = 0;
    for (let i = 0; i < NAVET.visee + NAVET.ecart * NAVET.coups; i++) {
      jouer(n, {}, 1);
      ondes += n.evenements.filter((x) => x.type === 'frappe').length;
    }
    expect(ondes).toBe(NAVET.coups);
  });

  it('le geyser bout longtemps avant de brûler', () => {
    const m = monde('popcorn', CRATERE);
    m.joueur.invincible = 0;
    const { x } = m.joueur;
    const reste = GEYSER.alerte + GEYSER.duree;
    ajouterTir(m, { type: 'geyser', ami: false, x, y: SOL - 10, vx: 0, vy: 0, g: 0, reste });
    jouer(m, {}, GEYSER.alerte - 1);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
    jouer(m, {}, 3);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie - 1);
  });

  it('la guitare traverse toute une file de légumes', () => {
    const m = monde();
    m.joueur.fusil = 'guitare';
    m.joueur.resteFusil = 999;
    const file = [260, 300, 340].map((x) => ajouterEnnemi(m, 'radis', x, SOL));
    jouer(m, { tir: true }, 1);
    jouer(m, {}, 40);
    for (const e of file) expect(e.vie).toBeLessThan(e.vieMax);
  });

  it('le Roi Citrouille bondit sur le héros, qui peut filer dessous, puis rentre sans blesser', () => {
    const salle: Niveau = { ...CRATERE, longueur: 640 };
    for (const heros of TOUS) {
      const m = monde(heros, salle);
      const place = m.camera + m.largeurVue - 78;
      const roi = ajouterEnnemi(m, 'roi', place, SOL);
      roi.etat = 'elan';
      m.joueur.x = 260;
      m.joueur.invincible = 0;
      const etat = (): string => roi.etat;
      jouer(m, {}, ROI.accroupi);
      expect(etat()).toBe('bond');
      for (let i = 0; etat() === 'bond' && i < 100; i++) jouer(m, { droite: true }, 1);
      expect(etat()).toBe('pose');
      expect(m.joueur.vie).toBe(HEROS[heros].vie);
      m.joueur.x = place;
      for (let i = 0; etat() !== 'attente' && i < 300; i++) {
        m.tirs = [];
        jouer(m, {}, 1);
      }
      expect(etat()).toBe('attente');
      jouer(m, {}, 20);
      expect(m.joueur.vie).toBe(HEROS[heros].vie);
      expect(m.joueur.x).toBeLessThan(roi.x);
    }
  });
});

describe('le train', () => {
  const TOIT: Niveau = { ...VIDE, id: 'train', trou: 'wagons', plateformes: [] };
  const solide = (heros: Heros = 'popcorn', niveau = TOIT): Monde => {
    const m = monde(heros, niveau);
    m.joueur.invincible = 0;
    return m;
  };

  it('un trou entre deux wagons coûte une vie et renvoie en l’air : on en ressort toujours', () => {
    for (const heros of TOUS) {
      const m = solide(heros, { ...TOIT, boue: [{ x: 300, l: 250 }] });
      m.joueur.x = 330;
      jouer(m, {}, 2);
      expect(m.joueur.vie).toBe(HEROS[heros].vie - 1);
      jouer(m, { droite: true }, 200);
      expect(m.joueur.x).toBeGreaterThan(550);
      expect(m.joueur.vie).toBeGreaterThanOrEqual(HEROS[heros].vie - 3);
    }
  });

  it('la poutre siffle avant de passer, touche qui saute, jamais qui court', () => {
    for (const saute of [false, true])
      for (const heros of TOUS) {
        const m = solide(heros);
        jouer(m, {}, 1);
        lancerPoutre(m);
        expect(m.evenements).toContainEqual({ type: 'sifflet' });
        const passe = POUTRE.alerte + (m.largeurVue + POUTRE.l * 2) / POUTRE.vitesse;
        for (let i = 0; i < passe; i++) {
          // Il saute au moment où elle arrive sur lui.
          const poutre = m.tirs.find((t) => t.type === 'poutre');
          const pres = !!poutre && poutre.reste === 0 && poutre.x - m.joueur.x < 220;
          jouer(m, { droite: !saute, saut: saute && pres }, 1);
        }
        expect(m.tirs.some((t) => t.type === 'poutre')).toBe(false);
        expect(m.joueur.vie).toBe(HEROS[heros].vie - (saute ? 1 : 0));
      }
  });

  it('la poutre épargne aussi le héros debout sur une caisse', () => {
    for (const heros of TOUS) {
      const m = solide(heros, { ...TOIT, obstacles: [{ type: 'caisse', x: 300 }] });
      Object.assign(m.joueur, { x: 300, y: SOL - 60 });
      jouer(m, {}, 30);
      expect(m.joueur.y).toBeLessThan(SOL - 20);
      lancerPoutre(m);
      jouer(m, {}, 260);
      expect(m.joueur.vie).toBe(HEROS[heros].vie);
    }
  });

  it('une draisine ne charge jamais pendant qu’une poutre passe', () => {
    const m = solide();
    m.joueur.invincible = 9999;
    const e = ajouterEnnemi(m, 'draisine', m.camera + m.largeurVue - 60);
    while (e.etat !== 'elan') jouer(m, {}, 1);
    lancerPoutre(m);
    while (m.tirs.some((t) => t.type === 'poutre')) {
      expect(e.etat).toBe('elan');
      jouer(m, {}, 1);
    }
    jouer(m, {}, 2);
    expect(e.etat).toBe('charge');
  });

  it('le charbon brûle un moment sur le toit, puis s’éteint ; dans un trou, tout de suite', () => {
    const tomber = (boue: Niveau['boue']): Monde => {
      const m = solide('popcorn', { ...TOIT, boue });
      const tir = { ami: false, x: 300, y: SOL - 30, vx: 0, vy: 2, g: 0.1, reste: 200 };
      ajouterTir(m, { type: 'charbon', ...tir });
      jouer(m, {}, 30);
      return m;
    };
    const m = tomber([]);
    expect(m.tirs.map((t) => t.type)).toEqual(['charbon']);
    m.joueur.x = 300;
    jouer(m, {}, 1);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie - 1);
    jouer(m, {}, CHARBON.brule);
    expect(m.tirs).toEqual([]);
    expect(tomber([{ x: 250, l: 100 }]).tirs).toEqual([]);
  });

  it('le bandit se ramasse avant de sauter, et retombe là où était le héros', () => {
    const m = solide();
    const e = ajouterEnnemi(m, 'bandit', m.joueur.x + 180);
    const vus = new Set<string>();
    for (let i = 0; i < 200 && e.etat !== 'attente'; i++) {
      jouer(m, {}, 1);
      vus.add(e.etat);
    }
    expect([...vus].slice(-3)).toEqual(['elan', 'bond', 'attente']);
    expect(Math.abs(e.x - m.joueur.x)).toBeLessThan(40);
  });

  it('la draisine traverse l’écran, freine au bord, puis tire vers le héros', () => {
    const m = solide();
    m.joueur.invincible = 9999;
    const e = ajouterEnnemi(m, 'draisine', m.camera + m.largeurVue - 40);
    for (let i = 0; i < 400 && e.etat !== 'pose'; i++) jouer(m, {}, 1);
    expect(e.x).toBeLessThan(m.camera + 40);
    jouer(m, {}, DRAISINE.freine + DRAISINE.ecart + 2);
    expect(e.dir).toBe(1);
    expect(m.tirs.some((t) => t.type === 'pois' && t.vx > 0)).toBe(true);
  });

  it('le canon à vapeur repousse un légume, jamais un boss', () => {
    const place = (type: 'chourave' | 'loco', tire: boolean): number => {
      const m = solide();
      const e = ajouterEnnemi(m, type, 400);
      const tir = { type: 'vapeur', ami: true, vx: 6, vy: 0, g: 0, reste: 20 } as const;
      if (tire) ajouterTir(m, { ...tir, x: type === 'loco' ? 400 : 340, y: SOL - 20, touches: [] });
      jouer(m, {}, 12);
      expect(e.vie < e.vieMax).toBe(tire);
      return e.x;
    };
    expect(place('chourave', true) - place('chourave', false)).toBeGreaterThan(6);
    expect(place('loco', true)).toBe(place('loco', false));
  });

  it('la Loco-Patate charge sans jamais coincer le héros, et siffle avant ses poutres', () => {
    for (const largeurVue of [480, 880]) {
      const m = creerMonde('chocolat', { niveau: TRAIN, reprise: 5, largeurVue, graine: 3 });
      let loco = m.ennemis.find((e) => e.type === 'loco');
      let mini = Infinity;
      let sifflets = 0;
      for (let i = 0; i < 60 * 60; i++) {
        m.joueur.vie = HEROS.chocolat.vie;
        // On marche jusqu'à l'arène, puis on attend collé au bord gauche.
        jouer(m, loco ? { gauche: true } : { droite: true }, 1);
        loco ??= m.ennemis.find((e) => e.type === 'loco');
        sifflets += m.evenements.filter((e) => e.type === 'sifflet').length;
        if (loco) mini = Math.min(mini, loco.x - m.camera);
      }
      expect(loco).toBeDefined();
      expect(mini).toBeLessThan(largeurVue * 0.5);
      expect(mini).toBeGreaterThan(largeurVue * 0.48 - LOCO.charge - 1);
      expect(sifflets).toBeGreaterThan(2);
    }
  });
});

describe('les pirates', () => {
  const PONT: Niveau = { ...VIDE, id: 'pirates', trou: 'mer', plateformes: [] };

  it('le matelot arrive au bout de sa corde, lâche prise au-dessus du héros et retombe', () => {
    const m = monde('popcorn', PONT);
    m.joueur.x = 300;
    m.joueur.invincible = 999;
    const e = ajouterEnnemi(m, 'matelot', 320);
    expect(e.etat).toBe('balance');
    for (let i = 0; i < 59; i++) {
      jouer(m, {}, 1);
      expect(e.y).toBeLessThan(SOL - 40);
    }
    jouer(m, {}, MATELOT.patience);
    expect(e.etat).not.toBe('balance');
    expect(e.y).toBeLessThanOrEqual(SOL);
    expect(Math.abs(e.x - 320)).toBeLessThan(200);
  });

  it('un tonneau roule jusqu’au héros, se saute, ou se casse', () => {
    const subir = (c: (x: number) => Partial<Commande>): Monde => {
      const m = monde('chocolat', PONT);
      m.joueur.invincible = 0;
      roulerTonneau(m, 400);
      for (let i = 0; i < 170; i++) jouer(m, c(m.tirs.find((t) => !t.ami)?.x ?? 999), 1);
      return m;
    };
    expect(subir(() => ({})).joueur.vie).toBe(HEROS.chocolat.vie - 1);
    expect(subir((x) => ({ saut: x < 110 })).joueur.vie).toBe(HEROS.chocolat.vie);
    const casse = subir((x) => ({ tir: x < 390 }));
    expect(casse.joueur.vie).toBe(HEROS.chocolat.vie);
    expect(casse.bonus.some((b) => b.type === 'ecrou') || casse.joueur.ecrous > 0).toBe(true);
  });

  it('un tonneau tombe à l’eau entre deux navires', () => {
    const m = monde('popcorn', { ...PONT, boue: [{ x: 250, l: 90 }] });
    roulerTonneau(m, 400);
    let ploufs = 0;
    for (let i = 0; i < 120; i++) {
      jouer(m, {}, 1);
      ploufs += m.evenements.filter((e) => e.type === 'plouf').length;
    }
    expect(ploufs).toBe(1);
    expect(m.tirs).toHaveLength(0);
  });

  it('aucun tonneau ne surgit pendant qu’une arène bloque l’écran', () => {
    const niveau: Niveau = {
      ...PONT,
      tonneaux: [{ x: 0, l: 3000 }],
      arenes: [{ x: 100, vagues: [[{ type: 'navet', cote: 'droite', apres: 9999 }]] }],
    };
    const tonneaux = (bloque: boolean): number => {
      const m = monde('popcorn', bloque ? niveau : { ...niveau, arenes: [] });
      let vus = 0;
      for (let i = 0; i < TONNEAU.periode * 4; i++) {
        m.joueur.invincible = 99;
        jouer(m, { droite: true }, 1);
        if (i > TONNEAU.periode * 1.5) vus += m.tirs.filter((t) => t.reste === 599).length;
      }
      return vus;
    };
    expect(tonneaux(true)).toBe(0);
    expect(tonneaux(false)).toBeGreaterThan(0);
  });

  it('une roquette explose sur un tonneau et touche le légume derrière', () => {
    const m = monde('chocolat', PONT);
    roulerTonneau(m, 300);
    m.tirs[0]!.y = SOL - 14;
    const e = ajouterEnnemi(m, 'canonnier', 320, SOL);
    jouer(m, { tir: true }, 40);
    expect(e.vie).toBeLessThan(e.vieMax);
  });

  it('un canonnier ne reste jamais planté au-dessus de l’eau, et son boulet se saute', () => {
    const m = monde('popcorn', { ...PONT, boue: [{ x: 250, l: 120 }] });
    m.joueur.invincible = 999;
    const e = ajouterEnnemi(m, 'canonnier', 330, SOL);
    jouer(m, {}, 60);
    expect(e.x < 250 || e.x > 370).toBe(true);
    const n = monde('chocolat', PONT);
    n.joueur.invincible = 0;
    ajouterEnnemi(n, 'canonnier', 330, SOL);
    let tires = 0;
    for (let i = 0; i < 200; i++) {
      const b = n.tirs.find((t) => t.type === 'boulet-fer');
      if (b) tires++;
      jouer(n, { saut: b !== undefined && b.x - n.joueur.x < 62 }, 1);
    }
    expect(tires).toBeGreaterThan(0);
    expect(n.joueur.vie).toBe(HEROS.chocolat.vie);
  });

  it('le crochet du Capitaine part, revient, se saute deux fois, et ne casse pas les caisses', () => {
    const m = monde('chocolat', PONT);
    m.joueur.x = 200;
    m.joueur.invincible = 0;
    const e = ajouterEnnemi(m, 'capitaine', m.largeurVue - 66);
    e.etat = 'lance';
    let [aller, retour] = [false, false];
    for (let i = 0; i < 400 && e.etat === 'lance'; i++) {
      const c = m.tirs.find((t) => t.type === 'crochet');
      if (c) [aller, retour] = [aller || c.vx < 0, retour || c.vx > 0];
      const dans = c ? (m.joueur.x - c.x) / c.vx : 99;
      jouer(m, { saut: dans > 0 && dans < 16 }, 1);
    }
    expect([aller, retour, e.etat]).toEqual([true, true, 'attente']);
    expect(e.t).toBeLessThan(CAPITAINE.repos);
    expect(m.joueur.vie).toBe(HEROS.chocolat.vie);
  });

  it('le canon de poche traverse toute une file, puis roule', () => {
    const m = monde('popcorn', PONT);
    m.joueur.fusil = 'canon';
    m.joueur.resteFusil = 999;
    m.joueur.invincible = 999;
    const file = [160, 210, 260].map((x) => ajouterEnnemi(m, 'navet', x, SOL));
    jouer(m, { tir: true }, 1);
    jouer(m, {}, 60);
    for (const e of file) expect(e.vie).toBeLessThan(e.vieMax);
  });
});

describe('le marais', () => {
  const VASE: Niveau = { ...VIDE, id: 'marais', plateformes: [] };

  it('un champignon ressort envoie bien plus haut qu’un saut, et le rend à chaque fois', () => {
    for (const heros of TOUS) {
      const m = monde(heros, { ...VASE, ressorts: [300] });
      m.joueur.x = 300;
      m.joueur.y = SOL - 60;
      let haut = SOL;
      for (let i = 0; i < 200; i++) {
        jouer(m, {}, 1);
        haut = Math.min(haut, m.joueur.y);
      }
      expect(SOL - haut).toBeGreaterThan(176);
    }
  });

  it('la citrouille attend sous terre sans rien risquer, prévient, puis sort sans blesser', () => {
    const m = monde('popcorn', VASE);
    m.joueur.x = 300;
    const e = ajouterEnnemi(m, 'zombie', 700, SOL);
    jouer(m, {}, 60);
    expect(e.etat).toBe('enterre');
    e.x = 310;
    let coups = 0;
    for (let i = 0; i < 40; i++) {
      jouer(m, {}, 1);
      coups += pas(m);
    }
    expect(e.etat).toBe('sort');
    expect(coups).toBe(0);
    jouer(m, { gauche: true }, 60);
    expect(e.etat).toBe('marche');
  });

  it('la flammèche suit le héros, un tir l’éteint, et elle finit par s’éteindre seule', () => {
    const lance = (tir: boolean): Monde => {
      const m = monde('popcorn', VASE);
      m.joueur.x = 200;
      m.joueur.invincible = 9999;
      const { vitesse, duree, vie } = FLAMMECHE;
      const flamme = { vx: -vitesse, vy: 0, g: 0, reste: duree, vie };
      ajouterTir(m, { type: 'flammeche', ami: false, x: 420, y: SOL - 34, ...flamme });
      jouer(m, { tir }, 30);
      return m;
    };
    const feux = (m: Monde): number => m.tirs.filter((t) => t.type === 'flammeche').length;
    expect(feux(lance(true))).toBe(0);
    const m = lance(false);
    expect(feux(m)).toBe(1);
    jouer(m, {}, FLAMMECHE.duree);
    expect(feux(m)).toBe(0);
  });

  it('le follet se rallume de l’autre côté, jamais sur le héros ni hors de l’écran', () => {
    for (const x of [80, 300, 700]) {
      const m = monde('chocolat', VASE);
      m.joueur.x = x;
      const e = ajouterEnnemi(m, 'follet', x < 400 ? x + 150 : x - 150, SOL);
      for (let i = 0; i < 900; i++) {
        m.joueur.invincible = 99;
        const avant = e.x;
        jouer(m, {}, 1);
        if (Math.abs(e.x - avant) < 20) continue;
        expect(Math.abs(e.x - m.joueur.x)).toBeGreaterThan(FOLLET.distance / 3);
        expect(e.x).toBeGreaterThan(m.camera);
        expect(e.x).toBeLessThan(m.camera + m.largeurVue);
      }
    }
  });

  it('le lance-follets tourne tout seul vers le légume', () => {
    const m = monde('popcorn', VASE);
    m.joueur.x = 200;
    m.joueur.invincible = 999;
    m.joueur.fusil = 'follets';
    m.joueur.resteFusil = DUREE_FUSIL;
    const e = ajouterEnnemi(m, 'navet', 360, SOL - 90);
    e.vx = 0;
    const vie = e.vie;
    const tirs = new Set<number>();
    for (let i = 0; i < 40; i++) {
      jouer(m, { tir: true }, 1);
      for (const t of m.tirs) if (t.type === 'follets' && Math.abs(t.vy) > 0.5) tirs.add(t.id);
    }
    expect(tirs.size).toBeGreaterThan(0);
    expect(e.vie).toBeLessThan(vie);
  });

  it('le lance-follets ne vise pas un légume déjà sorti de l’écran', () => {
    const m = monde('popcorn', VASE);
    m.camera = 400;
    m.joueur.x = 440;
    m.joueur.invincible = 999;
    ajouterEnnemi(m, 'pois', 380, SOL);
    const e = ajouterEnnemi(m, 'navet', 640, SOL);
    m.joueur.fusil = 'follets';
    m.joueur.resteFusil = DUREE_FUSIL;
    jouer(m, { tir: true }, 60);
    expect(e.vie).toBeLessThan(e.vieMax / 2);
  });

  it('la vampire dort, se réveille quand on approche, et son plongeon s’évite en courant', () => {
    const m = monde('popcorn', VASE);
    m.joueur.x = 200;
    const e = ajouterEnnemi(m, 'vampire', 500, 100);
    jouer(m, {}, 60);
    expect(e.etat).toBe('dort');
    let coups = 0;
    for (let i = 0; i < 100; i++) {
      jouer(m, { droite: true }, 1);
      coups += pas(m);
    }
    expect(e.etat).not.toBe('dort');
    expect(coups).toBe(0);
  });

  it('le cri du Spectre : en haut on reste debout, en bas on saute, sans prendre le suivant', () => {
    for (const heros of TOUS)
      for (const recul of [120, 240, 400]) {
        const m = creerMonde(heros, { niveau: MARAIS, reprise: 5, largeurVue: 640 });
        m.apparitionsFaites = 999;
        m.arenesFaites = 999;
        m.niveau = { ...MARAIS, longueur: MARAIS.reprises[5]! + 700 };
        m.camera = MARAIS.reprises[5]!;
        const e = ajouterEnnemi(m, 'fantome', m.camera + m.largeurVue - 78, SOL);
        m.joueur.x = e.x - recul;
        e.etat = 'rugit';
        let cris = 0;
        for (let i = 0; i < 300; i++) {
          const onde = m.tirs.find((t) => t.type === 'onde' && t.x > m.joueur.x);
          jouer(m, { saut: onde !== undefined && onde.x - m.joueur.x < 48 }, 1);
          cris += m.evenements.filter((x) => x.type === 'hurle').length;
          expect(pas(m), `${heros} à ${recul}`).toBe(0);
        }
        expect(cris).toBeGreaterThan(1);
      }
  });

  it('à la victoire, même les citrouilles encore enterrées finissent en purée', () => {
    const m = monde('popcorn', VASE);
    const z = ajouterEnnemi(m, 'zombie', 600, SOL);
    const e = ajouterEnnemi(m, 'fantome', 400, SOL);
    e.etat = 'attente';
    frapper(m, e, 9999);
    expect(z.vie).toBeLessThanOrEqual(0);
  });

  it('le Spectre d’Ail s’arrête au-dessus de sa cible assez longtemps pour qu’on s’écarte', () => {
    const m = creerMonde('chocolat', { niveau: MARAIS, reprise: 5, graine: 3 });
    let e = m.ennemis.find((x) => x.type === 'fantome');
    let chutes = 0;
    for (let i = 0; i < 60 * 60; i++) {
      m.joueur.vie = HEROS.chocolat.vie;
      e ??= m.ennemis.find((x) => x.type === 'fantome');
      const fige = e?.etat === 'saute' && e.t > FANTOME.efface + FANTOME.suit;
      // On court se mettre à l'abri dès que son ombre se fige, vers le milieu de l'écran.
      const cote = e && e.x < m.camera + m.largeurVue / 2 ? 'droite' : 'gauche';
      const avant = e?.etat;
      jouer(m, !e ? { droite: true } : fige || e.etat === 'tombe' ? { [cote]: true } : {}, 1);
      if (avant === 'tombe') expect(pas(m)).toBe(0);
      if (avant === 'tombe' && e?.etat === 'pose') chutes++;
    }
    expect(chutes).toBeGreaterThan(2);
  });
});

describe('l’usine à soupe', () => {
  const SALLE: Niveau = { ...VIDE, id: 'usine', lave: 'soupe', plateformes: [] };

  it('le tapis emporte le héros, les légumes et les écrous, et on peut le remonter', () => {
    const m = monde('chocolat', { ...SALLE, tapis: [{ x: 0, l: 5000, v: -1.1 }] });
    m.joueur.x = 300;
    const e = ajouterEnnemi(m, 'pois', 500, SOL);
    jouer(m, {}, 60);
    expect(m.joueur.x).toBeLessThan(260);
    expect(e.x).toBeLessThan(500);
    const x = m.joueur.x;
    jouer(m, { droite: true }, 60);
    expect(m.joueur.x).toBeGreaterThan(x + 30);
    // En l'air, il n'emporte plus personne.
    const vol = monde('popcorn', { ...SALLE, tapis: [{ x: 0, l: 5000, v: -1.1 }] });
    vol.joueur.x = 300;
    jouer(vol, { saut: true }, 20);
    expect(vol.joueur.x).toBeGreaterThan(297);
  });

  it('la presse prévient, écrase tout le monde, puis barre la route sans blesser', () => {
    const m = monde('popcorn', { ...SALLE, presses: [{ x: 400, decalage: 0 }] });
    const impact = PRESSE.periode - PRESSE.pose - PRESSE.monte;
    m.joueur.x = 396;
    const e = ajouterEnnemi(m, 'navet', 410, SOL);
    e.gele = 9999;
    jouer(m, {}, impact - 1);
    m.joueur.vie = 8;
    m.joueur.invincible = 0;
    jouer(m, {}, 1);
    expect(m.joueur.vie).toBe(6);
    expect(e.vie).toBeLessThanOrEqual(0);
    // Posée, on bute dessus.
    m.joueur.invincible = 0;
    m.joueur.vx = 0;
    m.joueur.x = 300;
    jouer(m, { droite: true }, PRESSE.pose - 2);
    expect(m.joueur.x).toBeLessThan(400 - PRESSE.l / 2);
    expect(m.joueur.vie).toBe(6);
  });

  it('une presse posée écarte le héros sans le téléporter', () => {
    const m = monde('popcorn', { ...SALLE, presses: [{ x: 400, decalage: 0 }] });
    jouer(m, {}, PRESSE.periode - PRESSE.pose - PRESSE.monte + 2);
    m.joueur.x = 398;
    for (let i = 0; i < 12; i++) {
      const { x } = m.joueur;
      jouer(m, {}, 1);
      expect(Math.abs(m.joueur.x - x)).toBeLessThan(8);
    }
    expect(Math.abs(m.joueur.x - 400)).toBeGreaterThanOrEqual(PRESSE.l / 2);
  });

  it('on passe sous une presse en partant dès qu’elle remonte', () => {
    for (const heros of TOUS) {
      const m = monde(heros, { ...SALLE, presses: [{ x: 400, decalage: 0 }] });
      m.joueur.x = 330;
      jouer(m, {}, PRESSE.periode - PRESSE.monte);
      const { vie } = m.joueur;
      jouer(m, { droite: true }, 90);
      expect(m.joueur.x).toBeGreaterThan(400 + PRESSE.l / 2);
      expect(m.joueur.vie).toBe(vie);
    }
  });

  it('la conserve fermée renvoie les tirs, puis s’ouvre après son saut', () => {
    const m = monde('popcorn', SALLE);
    m.joueur.x = 200;
    const e = ajouterEnnemi(m, 'soldat', 330, SOL);
    e.etat = 'elan';
    jouer(m, { tir: true }, SOLDAT.ferme - 1);
    expect(e.vie).toBe(e.vieMax);
    m.joueur.invincible = 999;
    jouer(m, { tir: true }, 100);
    expect(e.vie).toBeLessThan(e.vieMax);
  });

  it('la soupe du chef reste à fumer là où elle tombe, puis disparaît', () => {
    const m = monde('popcorn', SALLE);
    m.joueur.x = 200;
    const e = ajouterEnnemi(m, 'chef', 380, SOL);
    e.etat = 'lance';
    let posee = 0;
    for (let i = 0; i < 140; i++) {
      m.joueur.x = 200;
      m.joueur.invincible = 99;
      jouer(m, {}, 1);
      posee += m.tirs.filter((t) => t.type === 'soupe' && t.vx === 0).length;
    }
    expect(posee).toBeGreaterThan(20);
    e.vie = 0;
    jouer(m, {}, 300);
    expect(m.tirs.filter((t) => t.type === 'soupe')).toEqual([]);
  });

  it('la carotte batteur ne lâche son fouet que sur un repère, qu’on évite en marchant', () => {
    const m = monde('chocolat', SALLE);
    m.joueur.x = 300;
    ajouterEnnemi(m, 'batteur', 300);
    let fouets = 0;
    let coups = 0;
    for (let i = 0; i < 500; i++) {
      const menace = m.ennemis[0]!.etat === 'lance' || m.tirs.length > 0;
      jouer(m, menace && m.joueur.x < 600 ? { droite: true } : {}, 1);
      fouets += m.tirs.filter((t) => t.type === 'fouet' && t.reste === 299).length;
      coups += pas(m);
    }
    expect(fouets).toBeGreaterThan(1);
    expect(coups).toBe(0);
  });

  it('perché sur une grille, on ne risque rien d’elle avant qu’elle lâche son fouet', () => {
    const m = monde('popcorn', { ...SALLE, plateformes: [{ x: 0, y: SOL - 112, l: 640 }] });
    Object.assign(m.joueur, { x: 300, y: SOL - 112, invincible: 0 });
    ajouterEnnemi(m, 'batteur', 330);
    let fouets = 0;
    // Il file toujours du même côté tant que ça tombe.
    let fuite = 'droite';
    for (let i = 0; i < 400; i++) {
      if (m.ennemis[0]!.etat !== 'lance') fuite = m.joueur.x > 320 ? 'gauche' : 'droite';
      const { vie } = m.joueur;
      const e = m.ennemis[0]!;
      const menace = (e.etat === 'lance' && e.t > 10) || m.tirs.length > 0;
      jouer(m, menace ? { [fuite]: true } : {}, 1);
      fouets += m.tirs.filter((t) => t.reste === 299).length;
      expect(m.joueur.vie).toBe(vie);
    }
    expect(fouets).toBeGreaterThan(1);
  });

  it('on échappe à l’aspiration du Mega-Mixeur furieux, et à ses presses en s’écartant', () => {
    for (const etat of ['aspire', 'rugit'] as const) {
      const m = monde('chocolat', { ...SALLE, longueur: 640 });
      const e = ajouterEnnemi(m, 'mixeur', m.largeurVue - 78, SOL);
      Object.assign(e, { etat, vie: e.vieMax * 0.4 });
      m.joueur.x = 420;
      m.joueur.invincible = 0;
      let sens = 'gauche';
      for (let i = 0; i < 320 && (e.etat as string) !== 'attente'; i++) {
        if (m.joueur.x < 60) sens = 'droite';
        else if (m.joueur.x > 400) sens = 'gauche';
        // Il ne marche pas vers une presse qui va tomber devant lui.
        const vers = sens === 'gauche' ? -1 : 1;
        const tombe = m.tirs.some((t) => {
          const devant = (t.x - m.joueur.x) * vers;
          return t.reste > PRESSE.pose + PRESSE.monte && devant > 46 && devant < 90;
        });
        jouer(m, { [sens]: !tombe }, 1);
        expect(pas(m), etat).toBe(0);
      }
    }
  });

  it('la soupe qui tombe dans une cuve ne brûle pas à la surface', () => {
    const m = monde('popcorn', { ...SALLE, boue: [{ x: 300, l: 200 }] });
    m.joueur.x = 60;
    const goutte = { vx: 0, vy: 2, g: 0.1, reste: 300, cible: 400 };
    ajouterTir(m, { type: 'soupe', ami: false, x: 400, y: SOL - 40, ...goutte });
    jouer(m, {}, 30);
    expect(m.tirs).toEqual([]);
  });

  it('le lance-conserves rebondit et touche plusieurs légumes', () => {
    const m = monde('popcorn', SALLE);
    m.joueur.x = 100;
    m.joueur.invincible = 999;
    m.joueur.fusil = 'conserve';
    m.joueur.resteFusil = DUREE_FUSIL;
    const cibles = [260, 380, 500].map((x) => ajouterEnnemi(m, 'navet', x, SOL));
    for (const e of cibles) e.gele = 9999;
    jouer(m, { tir: true }, 160);
    expect(cibles.filter((e) => e.vie < e.vieMax).length).toBeGreaterThan(1);
  });

  it('le Mega-Mixeur sans couvercle a plus mal', () => {
    const m = monde('popcorn', SALLE);
    const e = ajouterEnnemi(m, 'mixeur', 500, SOL);
    e.etat = 'attente';
    frapper(m, e, 10);
    e.etat = 'aspire';
    frapper(m, e, 10);
    expect(e.vieMax - e.vie).toBe(10 + 10 * MIXEUR.couvercleOuvert);
  });
});

describe('la forteresse du ciel', () => {
  const PONT: Niveau = { ...VIDE, id: 'ciel', trou: 'ciel', ventEnLair: true, plateformes: [] };

  it('le parachutiste descend sans blesser, puis court', () => {
    const m = monde('popcorn', PONT);
    m.joueur.x = 300;
    m.joueur.invincible = 0;
    const e = ajouterEnnemi(m, 'para', 300);
    expect(e.etat).toBe('parachute');
    for (let i = 0; i < 400 && e.etat === 'parachute'; i++) {
      jouer(m, {}, 1);
      if (e.etat === 'parachute') expect(pas(m)).toBe(0);
    }
    expect(e.y).toBe(SOL);
    expect(e.etat).toBe('marche');
  });

  it('le haricot-fusée montre sa ligne, puis traverse : on saute par-dessus', () => {
    const m = monde('chocolat', PONT);
    m.joueur.x = 320;
    m.joueur.invincible = 0;
    const e = ajouterEnnemi(m, 'haricot', m.largeurVue - 40);
    let passages = 0;
    let signal = 0;
    for (let i = 0; i < 700; i++) {
      if (e.etat === 'elan') signal++;
      if (e.etat === 'charge' && e.t === 1) {
        expect(signal).toBeGreaterThanOrEqual(HARICOT.elan - 1);
        signal = 0;
        passages++;
      }
      const devant = (m.joueur.x - e.x) * e.dir;
      jouer(m, { saut: e.etat === 'charge' && devant > 0 && devant < 130 }, 1);
      expect(pas(m)).toBe(0);
    }
    expect(passages).toBeGreaterThan(1);
  });

  it('le haricot-fusée ne blesse pas en entrant dans l’écran, même tout au bord', () => {
    const m = monde('popcorn', PONT);
    m.joueur.x = m.largeurVue - 22;
    m.joueur.invincible = 0;
    const e = ajouterEnnemi(m, 'haricot', m.largeurVue + 24);
    for (let i = 0; i < 300 && e.etat !== 'charge'; i++) {
      jouer(m, {}, 1);
      expect(pas(m)).toBe(0);
    }
    expect(e.etat).toBe('charge');
  });

  it('la clé du mécano part, puis revient dans sa main', () => {
    const m = monde('popcorn', PONT);
    m.joueur.x = 200;
    const e = ajouterEnnemi(m, 'mecano', 420, SOL);
    e.etat = 'lance';
    e.dir = -1;
    const xs: number[] = [];
    for (let i = 0; i < MECANO.visee + 170; i++) {
      m.joueur.invincible = 99;
      jouer(m, { haut: true }, 1);
      for (const t of m.tirs) if (t.type === 'cle') xs.push(t.x);
      if (xs.length && !m.tirs.length) break;
    }
    expect(Math.min(...xs)).toBeLessThan(250);
    expect(Math.abs(xs.at(-1)! - xs[0]!)).toBeLessThan(20);
    expect(m.tirs).toEqual([]);
  });

  it('une bouche d’air soulève le héros, et « bas » le laisse dessus', () => {
    const niveau: Niveau = { ...PONT, souffles: [300] };
    const m = monde('chocolat', niveau);
    m.joueur.x = 300;
    let haut: number = SOL;
    for (let i = 0; i < 90; i++) {
      jouer(m, {}, 1);
      haut = Math.min(haut, m.joueur.y);
    }
    expect(haut).toBeLessThan(SOL - SOUFFLE.h * 0.8);
    const b = monde('chocolat', niveau);
    b.joueur.x = 300;
    jouer(b, { bas: true }, 90);
    expect(b.joueur.y).toBe(SOL);
  });

  it('le vent pousse surtout les sauts', () => {
    const derive = (saut: boolean): number => {
      const m = monde('chocolat', { ...PONT, rafales: [{ x: 0, l: 3000, force: 1.2 }] });
      m.joueur.x = 300;
      let total = 0;
      for (let i = 0; i < 900; i++) {
        const { x } = m.joueur;
        jouer(m, { saut: saut && m.joueur.auSol }, 1);
        total += m.joueur.x - x;
        m.joueur.x = 300;
      }
      return total;
    };
    expect(derive(false)).toBeGreaterThan(0);
    expect(derive(true)).toBeGreaterThan(derive(false) * 2);
  });

  it('en avion, l’écran avance, on monte et descend, et rien ne fait tomber', () => {
    const m = monde('popcorn', {
      ...PONT,
      longueur: 4000,
      boue: [{ x: 300, l: 1500 }],
      vol: { de: 260, a: 1900 },
    });
    m.joueur.x = 250;
    jouer(m, { droite: true }, 20);
    expect(m.joueur.avion).toBe(1);
    const camera = m.camera;
    jouer(m, { saut: true }, 60);
    expect(m.camera).toBeCloseTo(camera + 60 * AVION.defile);
    expect(m.joueur.y).toBeCloseTo(AVION.haut);
    jouer(m, { bas: true, gauche: true, tir: true }, 100);
    expect(m.joueur.y).toBeCloseTo(SOL - AVION.bas);
    expect(m.joueur.x).toBeGreaterThanOrEqual(m.camera);
    // Il tire droit devant, même en reculant.
    expect(m.tirs.length).toBeGreaterThan(0);
    for (const t of m.tirs) expect(t.vx).toBeGreaterThan(0);
    for (let i = 0; i < 1200 && m.joueur.x < 1900; i++) jouer(m, {}, 1);
    jouer(m, {}, AVION.part + 60);
    // Revenir en arrière ne fait pas remonter dedans.
    jouer(m, { gauche: true }, 60);
    expect(m.joueur.x).toBeLessThan(1900);
    expect(m.chutes).toBe(0);
    expect(m.joueur.avion).toBe(0);
    expect(m.joueur.y).toBe(SOL);
  });

  it('les nuages rendent le héros sur le pont', () => {
    const m = monde('chocolat', { ...PONT, boue: [{ x: 300, l: 200 }] });
    m.joueur.x = 290;
    const vus = new Set<string>();
    for (let i = 0; i < 60; i++) {
      jouer(m, { droite: true }, 1);
      for (const e of m.evenements) vus.add(e.type);
    }
    expect(vus).toContain('nuage');
    expect(m.phase).toBe('jeu');
  });

  it('le lance-fusées touche un groupe d’un seul boum', () => {
    const m = monde('popcorn', PONT);
    m.joueur.x = 100;
    m.joueur.invincible = 999;
    m.joueur.fusil = 'fusees';
    m.joueur.resteFusil = DUREE_FUSIL;
    const cibles = [260, 280].map((x) => ajouterEnnemi(m, 'navet', x, SOL));
    for (const e of cibles) e.gele = 9999;
    jouer(m, { tir: true }, 40);
    expect(cibles.filter((e) => e.vie < e.vieMax)).toHaveLength(2);
  });

  it('on évite le piqué du Baron Artichaut en marchant, puis il reste planté', () => {
    for (const heros of TOUS) {
      const m = monde(heros, { ...PONT, longueur: 640 });
      const e = ajouterEnnemi(m, 'artichaut', m.largeurVue - 84, SOL - ARTICHAUT.haut);
      e.etat = 'charge';
      m.joueur.x = 400;
      m.joueur.invincible = 0;
      let plante = 0;
      for (let i = 0; i < 260 && (e.etat as string) !== 'recule'; i++) {
        const signal = e.etat === 'charge' && e.t > ARTICHAUT.suit;
        jouer(m, { gauche: signal || (e.etat as string) === 'tombe' }, 1);
        expect(pas(m), heros).toBe(0);
        if ((e.etat as string) === 'pose') plante++;
      }
      expect(plante).toBe(ARTICHAUT.plante);
      expect(Math.abs(m.joueur.x - e.x)).toBeLessThan(260);
    }
  });

  it('ses bombes qui roulent dans le vent se sautent', () => {
    const m = monde('chocolat', { ...PONT, longueur: 640 });
    const e = ajouterEnnemi(m, 'artichaut', m.largeurVue - 84, SOL - ARTICHAUT.repose);
    e.etat = 'aspire';
    m.joueur.x = 300;
    m.joueur.invincible = 0;
    let bombes = 0;
    for (let i = 0; i < 260 && (e.etat as string) !== 'attente'; i++) {
      const proche = m.tirs.some((t) => t.x > m.joueur.x && t.x - m.joueur.x < 62);
      jouer(m, { droite: m.joueur.x < 300, saut: proche }, 1);
      bombes = Math.max(bombes, m.tirs.length);
      expect(pas(m)).toBe(0);
    }
    expect(bombes).toBeGreaterThan(0);
  });
});

describe('la station de l’Empereur', () => {
  const STATION: Niveau = {
    ...VIDE,
    id: 'espace',
    trou: 'espace',
    gravite: 0.5,
    plateformes: [],
  };

  it('on saute deux fois plus haut que sur Terre, sans sortir de l’écran', () => {
    const sommet = (heros: Heros, niveau: Niveau, doubler: boolean): number => {
      const m = monde(heros, niveau);
      let haut: number = SOL;
      for (let i = 0; i < 160; i++) {
        jouer(m, { saut: i === 0 || (doubler && i === 40) }, 1);
        haut = Math.min(haut, m.joueur.y);
      }
      expect(m.joueur.y).toBe(SOL);
      return SOL - haut;
    };
    for (const heros of TOUS) {
      const terre = { ...STATION, gravite: 1 };
      expect(sommet(heros, STATION, false)).toBeGreaterThan(sommet(heros, terre, false) * 1.8);
    }
    expect(sommet('popcorn', STATION, true)).toBeCloseTo(SOL - PLAFOND);
  });

  it('le champ de force rend les deux héros à la station', () => {
    for (const heros of TOUS) {
      const m = monde(heros, { ...STATION, boue: [{ x: 300, l: 160 }] });
      m.joueur.x = 290;
      const vus = new Set<string>();
      for (let i = 0; i < 260; i++) {
        jouer(m, { droite: true }, 1);
        for (const e of m.evenements) vus.add(e.type);
      }
      expect(vus).toContain('champ');
      expect(m.joueur.x).toBeGreaterThan(460);
      expect(m.phase).toBe('jeu');
    }
  });

  it('la barrière d’énergie brûle jusqu’au plafond, puis laisse passer', () => {
    const m = monde('popcorn', { ...STATION, barrieres: [{ x: 300, decalage: 0 }] });
    Object.assign(m.joueur, { x: 300, y: 90, invincible: 0 });
    jouer(m, {}, 1);
    expect(pas(m)).toBe(0);
    m.t = FLAMME.periode - FLAMME.duree;
    m.joueur.y = 90;
    jouer(m, {}, 1);
    expect(pas(m)).toBe(1);
  });

  it('le laser du robot prévient, se saute, et s’éteint avec lui', () => {
    for (const saute of [true, false]) {
      const m = monde('chocolat', STATION);
      m.joueur.x = 200;
      m.joueur.invincible = 0;
      const e = ajouterEnnemi(m, 'robot', 420, SOL);
      Object.assign(e, { etat: 'lance', dir: -1 });
      let coups = 0;
      for (let i = 0; i < ROBOT.visee + LASER.duree + 4; i++) {
        jouer(m, { saut: saute && i === ROBOT.visee - 12 }, 1);
        if (i < ROBOT.visee - 1) expect(pas(m)).toBe(0);
        coups += pas(m);
      }
      expect(coups).toBe(saute ? 0 : 1);
    }
    const m = monde('chocolat', STATION);
    m.joueur.x = 200;
    m.joueur.invincible = 0;
    const e = ajouterEnnemi(m, 'robot', 420, SOL);
    Object.assign(e, { etat: 'lance', dir: -1 });
    jouer(m, {}, ROBOT.visee - 2);
    frapper(m, e, 99);
    jouer(m, {}, 60);
    expect(m.joueur.vie).toBe(HEROS.chocolat.vie);
  });

  it('le rayon de la soucoupe s’évite en marchant dès qu’elle s’arrête', () => {
    for (const heros of TOUS) {
      const m = monde(heros, STATION);
      m.joueur.x = 300;
      m.joueur.invincible = 0;
      const e = ajouterEnnemi(m, 'soucoupe', 300);
      let rayons = 0;
      for (let i = 0; i < 700; i++) {
        const fuit = e.etat === 'lance' && Math.abs(m.joueur.x - e.x) < 40;
        jouer(m, { droite: fuit && m.joueur.x < 560, gauche: fuit && m.joueur.x >= 560 }, 1);
        if (e.etat === 'lance' && e.t === SOUCOUPE.visee) rayons++;
        expect(pas(m), heros).toBe(0);
      }
      expect(rayons).toBeGreaterThan(1);
    }
  });

  it('l’Empereur en boule ne craint rien, se saute à l’aller et au retour, puis a le tournis', () => {
    for (const heros of TOUS) {
      const m = monde(heros, { ...STATION, longueur: 640 });
      const e = ajouterEnnemi(m, 'empereur', m.largeurVue - 84, SOL - 1);
      e.etat = 'charge';
      m.joueur.x = 280;
      m.joueur.invincible = 0;
      frapper(m, e, 50);
      expect(e.vie).toBe(e.vieMax);
      for (let i = 0; i < 400 && (e.etat as string) !== 'pose'; i++) {
        const vers = (m.joueur.x - e.x) * e.vx;
        jouer(m, { saut: vers > 0 && Math.abs(m.joueur.x - e.x) < 116 }, 1);
        expect(pas(m), heros).toBe(0);
      }
      expect(e.etat).toBe('pose');
      frapper(m, e, 10);
      expect(e.vieMax - e.vie).toBe(10 * EMPEREUR.tournisMal);
    }
  });

  it('l’Empereur flotte, mais on ne passe pas derrière lui', () => {
    const m = monde('popcorn', { ...STATION, longueur: 640 });
    const e = ajouterEnnemi(m, 'empereur', m.largeurVue - 84, SOL - EMPEREUR.repose);
    e.etat = 'attente';
    m.joueur.x = 420;
    for (let i = 0; i < 40; i++) {
      jouer(m, { droite: true }, 1);
      expect(m.joueur.x).toBeLessThan(e.x - 60);
    }
    expect(m.joueur.x).toBeGreaterThan(460);
  });

  it('ses deux lasers : on saute celui du bas, on reste par terre sous celui du haut', () => {
    for (const heros of TOUS) {
      const m = monde(heros, { ...STATION, longueur: 640 });
      const e = ajouterEnnemi(m, 'empereur', m.largeurVue - 84, SOL - EMPEREUR.repose);
      e.etat = 'canon';
      m.joueur.x = 250;
      m.joueur.invincible = 0;
      let tirs = 0;
      for (let i = 0; i < EMPEREUR.ecartLasers * 2 - 32; i++) {
        jouer(m, { saut: i === EMPEREUR.signal - 14 }, 1);
        tirs += m.evenements.filter((v) => v.type === 'tirEnnemi').length;
        expect(pas(m), heros).toBe(0);
      }
      expect(tirs).toBe(2);
    }
  });

  it('un tir éteint ses orbes', () => {
    const m = monde('popcorn', STATION);
    m.joueur.x = 100;
    const orbe = { vx: -2, vy: 0, g: 0, reste: 200, vie: 1 };
    ajouterTir(m, { type: 'orbe', ami: false, x: 260, y: SOL - 25, ...orbe });
    jouer(m, { tir: true }, 40);
    expect(m.tirs.filter((t) => t.type === 'orbe')).toEqual([]);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
  });

  it('le canon laser traverse toute la file', () => {
    const m = monde('popcorn', STATION);
    m.joueur.x = 100;
    m.joueur.invincible = 999;
    m.joueur.fusil = 'laser';
    m.joueur.resteFusil = DUREE_FUSIL;
    const cibles = [240, 320, 400].map((x) => ajouterEnnemi(m, 'navet', x, SOL));
    for (const e of cibles) e.gele = 9999;
    jouer(m, { tir: true }, 1);
    jouer(m, {}, 40);
    expect(cibles.map((e) => e.vieMax - e.vie)).toEqual([3, 3, 3]);
  });
});

describe.each([
  ['potager', JARDIN],
  ['serre', SERRE],
  ['grotte', GROTTE],
  ['frigo', SURGELES],
  ['volcan', VOLCAN],
  ['train', TRAIN],
  ['pirates', PIRATES],
  ['marais', MARAIS],
  ['usine', USINE],
  ['ciel', CIEL],
  ['espace', ESPACE],
  ['recif', RECIF],
  ['algues', ALGUES],
  ['crique', CRIQUE],
  ['epave', EPAVE],
  ['courants', COURANTS],
  ['port', PORT],
  ['abysses', ABYSSES],
  ['palais', PALAIS],
  ['fougeres', FOUGERES],
  ['nids', NIDS],
  ['cascade', CASCADE],
  ['geysers', GEYSERS],
  ['cavalcade', CAVALCADE],
  ['falaise', FALAISE],
  ['goudron', GOUDRON],
  ['cratere', CRATERE],
  ['ruelle', RUELLE],
  ['toits', TOITS],
  ['marche', MARCHE],
  ['metro', METRO],
  ['autoroute', AUTOROUTE],
  ['atelier', ATELIER],
  ['tour', TOUR],
  ['gratteciel', GRATTECIEL],
  ['dunes', DUNES],
  ['oasis', OASIS],
  ['souk', SOUK],
  ['temple', TEMPLE],
  ['tombeau', TOMBEAU],
  ['fleuve', FLEUVE],
  ['tresor', TRESOR],
  ['pyramide', PYRAMIDE],
  ['pontlevis', PONTLEVIS],
  ['foret', FORET],
  ['cuisines', CUISINES],
  ['cachots', CACHOTS],
  ['sortileges', SORTILEGES],
  ['remparts', REMPARTS],
  ['banquet', BANQUET],
  ['donjon', DONJON],
  ['autos', AUTOS],
  ['stands', STANDS],
  ['manoir', MANOIR],
  ['roue', ROUE],
  ['miroirs', MIROIRS],
  ['montagnes', MONTAGNES],
  ['voyance', VOYANCE],
  ['chapiteau', CHAPITEAU],
  ['grange', GRANGE],
  ['cave', CAVE],
  ['cuisine', CUISINE],
  ['western', WESTERN],
  ['ski', SKI],
] as const)('le niveau %s', (_, niveau) => {
  const finir = (heros: Heros, graine: number, largeurVue: number): Monde => {
    // On arrive au niveau N avec l'arme gagnée dans les N - 1 premiers.
    const arme = ORDRE.indexOf(niveau.id);
    let m = creerMonde(heros, { graine, largeurVue, niveau, arme });
    for (let i = 0; i < 60 * 60 * 12 && m.phase !== 'gagne'; i++) {
      if (m.phase === 'perdu') m = reprendre(m);
      avancer(m, robot(m));
    }
    return m;
  };

  it.each([
    ['popcorn', 480],
    ['popcorn', 780],
    ['popcorn', 880],
    ['chocolat', 480],
    ['chocolat', 780],
    ['chocolat', 880],
    ['mimou', 480],
    ['mimou', 780],
    ['mimou', 880],
    ['poupi', 480],
    ['poupi', 780],
    ['poupi', 880],
  ] as const)('se finit avec %s sur un écran de %i', (heros, largeur) => {
    const m = finir(heros, 7, largeur);
    if (process.env.BILAN)
      console.log(
        niveau.id,
        heros,
        largeur,
        `${Math.round(m.t / 60)} s`,
        `chutes ${m.chutes}`,
        m.score,
        `légumes ${m.legumes}`,
        `arme ${cranArme(m.joueur)}`,
        `reprise ${m.reprise}`,
        Math.round(m.camera),
      );
    expect(m.phase).toBe('gagne');
    // La citrouille des légumes demande un effort, mais reste possible.
    expect(m.legumes).toBeGreaterThanOrEqual(niveau.medaille);
  });

  it('est rangé dans l’ordre et ses reprises sont à l’abri', () => {
    // Rien n'attend le héros à l'endroit où il réapparaît.
    for (const r of niveau.reprises)
      expect(niveau.apparitions.filter((a) => a.x >= r && a.x < r + 110)).toEqual([]);
    const xs = niveau.apparitions.map((a) => a.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    for (const r of niveau.reprises) {
      for (const p of niveau.presses ?? []) expect(Math.abs(p.x - r)).toBeGreaterThan(PRESSE.l);
      expect(niveau.boue.some((b) => r > b.x && r < b.x + b.l)).toBe(false);
      expect(niveau.obstacles.some((o) => Math.abs(o.x - r) < 32)).toBe(false);
      expect((niveau.stalactites ?? []).some((x) => Math.abs(x - r) < 60)).toBe(false);
      expect(
        [...(niveau.flammes ?? []), ...(niveau.barrieres ?? [])].some(
          (f) => Math.abs(f.x - r) < 60,
        ),
      ).toBe(false);
    }
  });
});

describe('Mimou', () => {
  const enLair = (heros: Heros): Monde => {
    const m = monde(heros);
    m.joueur.invincible = 0;
    jouer(m, { droite: true, saut: true }, 12);
    jouer(m, { droite: true }, 2);
    return m;
  };

  it('son feu brûle toute une file de près, mais ne porte pas loin', () => {
    const m = monde('mimou');
    m.joueur.invincible = 9999;
    const file = [150, 175, 200].map((x) => ajouterEnnemi(m, 'aubergine', x, SOL));
    const loin = ajouterEnnemi(m, 'pois', 330, SOL);
    jouer(m, { tir: true }, 30);
    for (const e of file) expect(e.vie).toBeLessThan(e.vieMax);
    expect(loin.vie).toBe(loin.vieMax);
    // Et ils brûlent encore un peu après.
    const vie = file[0]!.vie;
    m.tirs = [];
    jouer(m, {}, 60);
    expect(file[0]!.vie).toBeLessThan(vie);
  });

  it('un deuxième appui en l’air la lance à travers les légumes, sans une égratignure', () => {
    const m = enLair('mimou');
    const e = ajouterEnnemi(m, 'aubergine', m.joueur.x + 50, SOL);
    const { x, y } = m.joueur;
    jouer(m, { droite: true, saut: true }, 1);
    expect(m.evenements.some((v) => v.type === 'elan')).toBe(true);
    blesser(m, 1, 1);
    jouer(m, { droite: true, saut: true }, 13);
    // Elle file presque à plat.
    expect(Math.abs(m.joueur.y - y)).toBeLessThan(46);
    expect(m.joueur.x - x).toBeGreaterThan(90);
    expect(e.vie).toBeLessThan(e.vieMax);
    expect(m.joueur.vie).toBe(HEROS.mimou.vie);
  });

  it('ne fonce qu’une fois par saut, et tout près du sol l’appui prépare le saut suivant', () => {
    const m = enLair('mimou');
    let elans = 0;
    for (let i = 0; i < 50 && !m.joueur.auSol; i++) {
      avancer(m, { ...RIEN, droite: true, saut: i % 6 < 3 });
      elans += m.evenements.filter((v) => v.type === 'elan').length;
    }
    expect(elans).toBe(1);
    const n = monde('mimou');
    n.joueur.y = SOL - 14;
    n.joueur.vy = 3;
    n.joueur.auSol = false;
    n.joueur.enLair = 30;
    jouer(n, { saut: true }, 8);
    expect(n.joueur.elan).toBe(0);
    expect(n.joueur.vy).toBeLessThan(0);
  });
});

describe('Poupi', () => {
  it('change un légume en bloc de glace, monte dessus, puis l’écrase', () => {
    const m = monde('poupi');
    m.joueur.invincible = 0;
    const e = ajouterEnnemi(m, 'patate', 160, SOL);
    for (let i = 0; i < 60 && e.gele === 0; i++) jouer(m, { tir: i === 0 }, 1);
    expect(e.gele).toBeGreaterThan(0);
    expect(e.vie).toBeGreaterThan(0);
    m.tirs = [];
    // Un saut, et il est debout sur le bloc.
    m.joueur.x = 158;
    m.joueur.y = SOL - 70;
    m.joueur.auSol = false;
    jouer(m, {}, 40);
    expect(m.joueur.auSol).toBe(true);
    expect(m.joueur.y).toBeLessThan(SOL - 30);
    expect(m.joueur.vie).toBe(HEROS.poupi.vie);
    // La glace fond : il redescend.
    e.gele = 0;
    e.vie = 0;
    jouer(m, {}, 30);
    expect(m.joueur.y).toBe(SOL);
  });

  it('la glace qui fond sous ses pieds le fait rebondir, sans le blesser', () => {
    const m = monde('poupi');
    const e = ajouterEnnemi(m, 'radis', 160, SOL);
    e.gele = 60;
    Object.assign(m.joueur, { x: 160, y: SOL - 70, auSol: false, invincible: 0 });
    jouer(m, {}, 50);
    expect(m.joueur.auSol).toBe(true);
    jouer(m, {}, 12);
    expect(m.joueur.vy).toBeLessThan(0);
    jouer(m, { gauche: true }, 40);
    expect(m.joueur.vie).toBe(HEROS.poupi.vie);
  });

  it('une bouche d’air ou un champignon arrête sa glissade : il reprend la main', () => {
    for (const piege of ['souffles', 'ressorts'] as const) {
      const m = monde('poupi', { ...VIDE, [piege]: [172] });
      Object.assign(m.joueur, { x: 130, y: SOL - 60, auSol: false, enLair: 30, vy: 0 });
      jouer(m, { droite: true, saut: true }, 1);
      expect(m.joueur.elan).toBeGreaterThan(0);
      for (let i = 0; i < 60 && m.joueur.elan > 0; i++) jouer(m, {}, 1);
      expect([piege, m.joueur.auSol]).toEqual([piege, false]);
      const { x } = m.joueur;
      jouer(m, { gauche: true }, 30);
      expect(m.joueur.x).toBeLessThan(x);
    }
  });

  it('son élan s’arrête quand le niveau est gagné', () => {
    const m = monde('poupi');
    m.joueur.elan = 20;
    m.fin = 1;
    jouer(m, {}, 1);
    expect(m.joueur.elan).toBe(0);
  });

  it('ne gèle jamais un boss, mais lui fait mal', () => {
    const m = monde('poupi');
    const tank = ajouterEnnemi(m, 'tank', 260, SOL);
    jouer(m, { tir: true }, 60);
    expect(tank.gele).toBe(0);
    expect(tank.vie).toBeLessThan(tank.vieMax);
  });

  it('un deuxième appui en l’air : il plonge et glisse sous les tirs', () => {
    const m = monde('poupi');
    m.joueur.invincible = 0;
    jouer(m, { droite: true, saut: true }, 12);
    jouer(m, { droite: true }, 2);
    jouer(m, { droite: true, saut: true }, 2);
    for (let i = 0; i < 40 && !m.joueur.auSol; i++) jouer(m, {}, 1);
    const { x } = m.joueur;
    ajouterTir(m, {
      type: 'pois',
      ami: false,
      x: x + 60,
      y: SOL - 34,
      vx: -4,
      vy: 0,
      g: 0,
      reste: 90,
    });
    const e = ajouterEnnemi(m, 'aubergine', x + 90, SOL);
    jouer(m, {}, 24);
    expect(m.joueur.x - x).toBeGreaterThan(100);
    expect(e.gele).toBeGreaterThan(0);
    expect(m.joueur.vie).toBe(HEROS.poupi.vie);
    // Et il s'arrête tout seul.
    jouer(m, {}, 60);
    expect(m.joueur.elan).toBe(0);
    expect(Math.abs(m.joueur.vx)).toBeLessThan(0.1);
  });
});

describe('les arènes et la fin', () => {
  it('un pois dépassé sans l’écraser ne bloque pas l’arène', () => {
    const m = creerMonde('popcorn', { largeurVue: 640 });
    m.apparitionsFaites = 99;
    m.camera = 1420;
    m.joueur.x = 1600;
    ajouterEnnemi(m, 'pois', 1350, SOL);
    for (let i = 0; i < 60 * 90 && m.arenesFaites === 0; i++) avancer(m, robot(m));
    expect(m.arenesFaites).toBe(1);
  });

  it('un tir encore en vol ne détruit pas le tank après la chute du héros', () => {
    const m = monde();
    const tank = ajouterEnnemi(m, 'tank', 300, SOL);
    tank.vie = 1;
    m.joueur.invincible = 0;
    ajouterTir(m, { type: 'mais', ami: true, x: 200, y: 260, vx: 8, vy: 0, g: 0, reste: 60 });
    blesser(m, 99, 1);
    jouer(m, {}, 200);
    expect(tank.vie).toBe(1);
    expect(m.phase).toBe('perdu');
  });

  it('même graine et mêmes boutons donnent exactement la même partie', () => {
    const a = creerMonde('popcorn', { graine: 3 });
    const b = creerMonde('popcorn', { graine: 3 });
    for (let i = 0; i < 1500; i++) {
      avancer(a, robot(a));
      avancer(b, robot(b));
    }
    expect(a).toEqual(b);
  });
});
