import { describe, expect, it } from 'vitest';
import {
  aChoisir,
  allerVers,
  avancer,
  CARAMEL,
  choisirMachine,
  commencer,
  creerNiveau,
  DEBUTANT,
  enChemin,
  EXPERT,
  LISIERE,
  permis,
  PETITS_CHOUX,
  prendreBonus,
  prix,
  reste,
  Robot,
  ROUAGE,
  terrainDe,
  TERRAINS,
  USINE,
  type Caractere,
  type GenreMachine,
  type GenreZombie,
  type Partie,
} from './index';

const DT = 1 / 30;
/** Deux tours des mondes, puis des niveaux très lointains. */
const NIVEAUX = [...Array.from({ length: 30 }, (_, i) => i + 1), 48, 53, 57, 100, 1000];
function jouer(numero: number, c: Caractere | null): Partie {
  const p = commencer(creerNiveau(numero));
  const robot = c && new Robot(c);
  while (p.etat === 'joue' && p.temps < 600) {
    avancer(p, robot?.jouer(p, DT) ?? { x: 0, y: 0 }, DT);
    p.evenements.length = 0;
  }
  return p;
}
const bilan = (p: Partie): string =>
  `${p.etat} ${Math.round(p.temps)}s popcorn ${p.popcorn} poche ${p.poche} machines ${p.machines.map((m) => m.taille).join('')}`;

describe('Popcorn', () => {
  it.each(TERRAINS)('$nom : monte jusqu’en haut de la route', (terrain) => {
    const { routes } = terrain;
    const p = commencer(creerNiveau(NIVEAUX.find((n) => terrainDe(n) === terrain)!));
    for (const { x, y } of routes.map((r) => r.sur(0, 0))) {
      allerVers(p, x, y);
      for (let i = 0; i < 150; i++) {
        // La route est libre : rien ne l'arrête.
        p.zombies = [];
        avancer(p, { x: 0, y: 0 }, DT);
      }
      expect(p.heros.y).toBeLessThanOrEqual(150);
      expect(Math.abs(p.heros.x - x)).toBeLessThan(20);
    }
  });
  it('tire dès le haut ; les machines attendent un peu', () => {
    const premierCoup = (p: Partie): number => {
      for (let i = 0; i < 900; i++) {
        avancer(p, { x: 0, y: 0 }, DT);
        const touche = p.zombies.find((z) => z.pv < z.fiche.pv);
        if (touche) return touche.y;
      }
      return Infinity;
    };
    const seul = commencer(creerNiveau(1));
    Object.assign(seul.heros, { x: 1500, y: 150 });
    const haut = premierCoup(seul);
    expect(haut).toBeLessThan(LISIERE - 100);
    const tour = commencer(creerNiveau(1));
    tour.machines[0]!.taille = 3;
    tour.machines[0]!.genre = 'tour';
    // Son éclat peut toucher le voisin, un peu plus haut que la lisière.
    const y = premierCoup(tour);
    expect(y).toBeGreaterThan(haut + 60);
    expect(y).toBeLessThan(Infinity);
  });
});

describe('les zombies en chemin', () => {
  it('se montrent au-dessus du départ, puis entrent sans sauter', () => {
    const p = commencer(creerNiveau(1));
    const premier = p.file[0]!;
    while (p.file[0] === premier) {
      const vu = enChemin(p, 440).find((z) => z.id === premier.id);
      avancer(p, { x: 0, y: 0 }, DT);
      if (p.file[0] === premier) continue;
      const entre = p.zombies.find((z) => z.id === premier.id)!;
      expect(Math.hypot(entre.x - vu!.x, entre.y - vu!.y)).toBeLessThan(14);
    }
    expect(enChemin(p, 440).every((z) => z.y < 0)).toBe(true);
  });
});

describe('la route', () => {
  it.each(TERRAINS)('$nom : va du haut de l’image à la porte de l’usine', ({ routes }) => {
    for (const route of routes) {
      expect(route.sur(0, 0).y).toBeLessThan(0);
      const fin = route.sur(route.longueur, 0);
      expect(Math.hypot(fin.x - USINE.x, fin.y - USINE.y)).toBeLessThan(180);
    }
  });
  it.each(TERRAINS)('$nom : vient d’au-dessus de l’écran, sans saut', ({ routes }) => {
    for (const route of routes) {
      expect(route.sur(-800, 0).y).toBeLessThan(-440);
      for (const voie of [-1, 0, 1])
        for (let d = -800; d < 100; d += 8) {
          const [a, b] = [route.sur(d, voie), route.sur(d + 8, voie)];
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${voie} à ${d}`).toBeLessThan(35);
        }
    }
  });
  it.each(TERRAINS)('$nom : ne passe sur aucun carré', ({ routes, places }) => {
    for (const route of routes)
      for (let d = 0; d < route.longueur; d += 20)
        for (const m of places) {
          const { x, y } = route.sur(d, 0);
          expect(Math.hypot(x - m.x, y - m.y), `${m.x} ${m.y} à ${d}`).toBeGreaterThan(120);
        }
  });
  it.each(TERRAINS)('$nom : les carrés ne se touchent pas', ({ places }) => {
    for (const a of places)
      for (const b of places)
        if (a !== b)
          expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThan(185);
  });
  it('ne repasse jamais deux fois de suite par le même dessin', () => {
    for (let n = 1; n < 60; n++) expect(terrainDe(n)).not.toBe(terrainDe(n + 1));
  });
});

describe('une partie', () => {
  it('ne donne rien à qui ne bouge jamais', () => {
    expect(bilan(jouer(1, null))).toMatch(/^perdu/);
  });
  it.each(NIVEAUX)('niveau %i : un bon joueur gagne tout', (n) => {
    const p = jouer(n, EXPERT);
    expect(bilan(p)).toMatch(/^gagne/);
    expect(prix(p), bilan(p)).toBe(3);
  });
  it.each(NIVEAUX)('niveau %i : un débutant gagne aussi', (n) => {
    const p = jouer(n, DEBUTANT);
    expect(bilan(p)).toMatch(/^gagne/);
  });
  it('fait payer le juste prix, et demande de revenir pour agrandir', () => {
    const p = commencer(creerNiveau(1));
    const tour = p.machines[0]!;
    p.poche = 100;
    Object.assign(p.heros, { x: tour.x, y: tour.y });
    for (let t = 0; t < 3; t += DT) avancer(p, { x: 0, y: 0 }, DT);
    expect(tour.taille).toBe(1);
    expect(reste(tour)).toBe(25);
    expect(p.machines.every((m) => m.ouvert)).toBe(true);
    expect(p.poche).toBeLessThanOrEqual(100 - 6 + 10);
  });

  it('court là où on touche, en contournant l’usine', () => {
    const p = commencer({
      numero: 1,
      vagues: [{ genre: 'tomate', rangs: 1, large: 1, ecart: 99 }],
    });
    allerVers(p, USINE.x + 5, 1465);
    for (let t = 0; t < 4; t += DT) {
      avancer(p, { x: 0, y: 0 }, DT);
      expect(Math.hypot(p.heros.x - USINE.x, p.heros.y - USINE.y)).toBeGreaterThan(USINE.rayon - 1);
    }
    expect(p.heros.but).toBeNull();
    expect(p.heros.y).toBeCloseTo(1465, 0);
  });
  it.each([1, 6, 11])('niveau %i : tous les rouages tombent à portée de Popcorn', (n) => {
    const p = commencer(creerNiveau(n));
    const robot = new Robot(EXPERT);
    while (p.etat === 'joue') {
      avancer(p, robot.jouer(p, DT), DT);
      for (const r of p.rouages) {
        const pied = permis(r.x, r.y);
        expect(Math.hypot(r.x - pied.x, r.y - pied.y)).toBeLessThan(ROUAGE.aimant);
      }
    }
  });
  it('toucher encore une machine demande la taille suivante', () => {
    const p = commencer(creerNiveau(1));
    const tour = p.machines[0]!;
    p.poche = 40;
    for (const taille of [1, 2]) {
      allerVers(p, 0, 0, tour);
      for (let t = 0; t < 4; t += DT) avancer(p, { x: 0, y: 0 }, DT);
      expect(tour.taille).toBe(taille);
    }
  });
});

/** Une partie déjà bien lancée, avec une seule machine de ce genre et un groupe devant elle. */
function essai(genre: GenreMachine, zombies: GenreZombie = 'aubergine'): Partie {
  const p = commencer({
    numero: 7,
    vagues: [{ genre: zombies, rangs: 5, large: 2, ecart: 0.4, pause: 0 }],
  });
  const m = p.machines[0]!;
  choisirMachine(m, genre);
  m.taille = 3;
  p.pauses.length = 0;
  // Popcorn reste loin : c'est la machine qu'on regarde.
  Object.assign(p.heros, { x: 1376, y: 1330 });
  return p;
}
const passer = (p: Partie, secondes: number, voir: (p: Partie) => void = () => {}): void => {
  for (let t = 0; t < secondes; t += DT) {
    avancer(p, { x: 0, y: 0 }, DT);
    voir(p);
    p.evenements.length = 0;
  }
};

describe('les nouvelles machines', () => {
  it('la catapulte touche tout un groupe d’un coup', () => {
    const p = essai('catapulte');
    let plus = 0;
    passer(p, 14, (q) => {
      if (q.evenements.some((e) => e.quoi === 'boum'))
        plus = Math.max(plus, q.evenements.filter((e) => e.quoi === 'touche').length);
    });
    expect(plus).toBeGreaterThan(2);
  });
  it('le caramel colle, le ventilo fait reculer', () => {
    const colle = essai('caramel');
    let frein = 1;
    passer(colle, 14, (q) => q.zombies.forEach((z) => (frein = Math.min(frein, z.frein))));
    expect(frein).toBe(CARAMEL.frein[2]);
    const vent = essai('ventilo');
    let recule = false;
    const avant = new Map<number, number>();
    passer(vent, 14, (q) =>
      q.zombies.forEach((z) => {
        recule ||= z.d < (avant.get(z.id) ?? 0);
        avant.set(z.id, z.d);
      }),
    );
    expect(recule).toBe(true);
  });
  it('le ventilo ne bloque jamais la route pour toujours', () => {
    const p = essai('ventilo');
    passer(p, 90);
    expect(p.popcorn).toBeLessThan(USINE.popcorn);
  });
  it('se choisit sur un carré libre, tant que rien n’est versé', () => {
    const p = commencer(creerNiveau(7));
    const m = p.machines[0]!;
    expect(aChoisir(p, m)).toBe(true);
    choisirMachine(m, 'ventilo');
    choisirMachine(m, 'eclair');
    expect(reste(m)).toBe(30);
    m.verse = 1;
    choisirMachine(m, 'tour');
    expect(m.genre).toBe('eclair');
    // Au niveau 1, le premier carré est déjà une tour.
    const premier = commencer(creerNiveau(1));
    expect(aChoisir(premier, premier.machines[0]!)).toBe(false);
  });
});

describe('les surprises', () => {
  it('propose deux fois trois bonus différents, et attend qu’on choisisse', () => {
    const p = commencer(creerNiveau(8));
    let fois = 0;
    for (let i = 0; i < 9000 && fois < 2; i++) {
      p.popcorn = USINE.popcorn;
      avancer(p, { x: 0, y: 0 }, DT);
      if (!p.choix) continue;
      fois++;
      expect(new Set(p.choix).size).toBe(3);
      // Rien à réparer : on ne le propose pas.
      expect(p.choix).not.toContain('dome');
      const { temps } = p;
      avancer(p, { x: 0, y: 0 }, DT);
      expect(p.temps).toBe(temps);
      prendreBonus(p, p.choix[0]!);
      expect(p.choix).toBeNull();
    }
    expect(fois).toBe(2);
  });
  it('gelés, les zombies ne bougent plus', () => {
    const p = essai('atelier');
    passer(p, 4);
    p.choix = ['gel'];
    prendreBonus(p, 'gel');
    const avant = p.zombies.map((z) => z.d);
    passer(p, 1);
    // Personne n'arrive non plus : ils s'entasseraient à l'entrée.
    expect(p.zombies.map((z) => z.d)).toEqual(avant);
  });
  it('un gros chou éclate en petits choux, un radis laisse son sac', () => {
    const p = essai('tour', 'chou');
    let choux = 0;
    const petits = new Set<number>();
    passer(p, 40, (q) => {
      choux += q.evenements.filter((e) => e.quoi === 'eclate' && e.zombie.genre === 'chou').length;
      for (const z of q.zombies) if (z.genre === 'bruxelles') petits.add(z.id);
    });
    expect(choux).toBeGreaterThan(2);
    expect(petits.size).toBe(choux * PETITS_CHOUX);
    const r = essai('tour', 'radis');
    let rouages = 0;
    passer(r, 14, (q) => (rouages = Math.max(rouages, q.rouages.length)));
    expect(rouages).toBeGreaterThan(8);
  });
  it('un radis qui s’échappe ne mange rien', () => {
    const p = essai('atelier', 'radis');
    p.machines[0]!.taille = 0;
    passer(p, 40);
    expect(p.popcorn).toBe(USINE.popcorn);
  });
});
