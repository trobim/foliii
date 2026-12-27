import { describe, expect, it } from 'vitest';
import { TraceTricycleSchema, type TraceTricycle } from '@foliii/protocol';
import {
  ALLURE,
  avancer,
  BON,
  commencer,
  conclure,
  doitLancer,
  fantome,
  tracer,
  viser,
  creerNiveau,
  DEBUTANT,
  FAITS_MAIN,
  etoiles,
  jouer,
  lancer,
  lire,
  milieu,
  niveauEnCours,
  noter,
  placeClient,
  servis,
  piloter,
  POPCORN,
  TRICYCLE,
  TURBO,
  VIDE,
  type Partie,
} from './index';

const NIVEAUX = Array.from({ length: FAITS_MAIN }, (_, i) => creerNiveau(i + 1));
const rouler = (p: Partie, secondes: number, cible: (t: number) => number): string[] => {
  const vus: string[] = [];
  for (let t = 0; t < secondes; t += 1 / 60) {
    p.cible = cible(t);
    avancer(p, 1 / 60);
    vus.push(...p.evenements.splice(0).map((e) => e.quoi));
  }
  return vus;
};

describe('les niveaux du village', () => {
  it.each(NIVEAUX)('le niveau $numero se gagne en entier', (n) => {
    const p = jouer(n, BON);
    expect(p.evenements.filter((e) => e.quoi === 'tombe')).toEqual([]);
    expect(etoiles(p)).toBe(3);
  });
  it('un débutant maladroit gagne partout, mais tout servir reste un défi', () => {
    const parties = NIVEAUX.map((n) =>
      Array.from({ length: 40 }, (_, k) => etoiles(jouer(n, DEBUTANT, k + 1))),
    );
    const part = (e: number[], min: number): number => e.filter((x) => x >= min).length / e.length;
    for (const [i, e] of parties.entries()) {
      // Le dernier du village a le droit de résister un peu.
      expect(part(e, 1)).toBeGreaterThanOrEqual(i < 4 ? 0.9 : 0.8);
      expect(part(e, 3)).toBeLessThan(0.6);
    }
    expect(part(parties[4]!, 2)).toBeLessThan(part(parties[0]!, 2));
  });
  it.each(NIVEAUX)('sans bouger, on perd le niveau $numero', (n) => {
    const p = commencer(n);
    for (let k = 0; k < 18_000 && p.etat !== 'arrive' && p.etat !== 'panne'; k++) {
      p.cible = milieu(n, p.s);
      avancer(p, 1 / 60);
    }
    expect(etoiles(p)).toBe(0);
  });
  it('dure entre 15 et 60 secondes, de plus en plus long', () => {
    const durees = NIVEAUX.map((n) => n.longueur / ((n.vitesse[0] + n.vitesse[1]) / 2));
    expect([...durees].sort((a, b) => a - b)).toEqual(durees);
    expect(durees[0]).toBeGreaterThan(15);
    expect(durees.at(-1)).toBeLessThan(60);
  });
  it('sans fin : chaque niveau fabriqué se gagne en entier, même par un maladroit', () => {
    for (const n of [6, 7, 10, 11, 15, 23, 40, 65, 120, 365, 2000]) {
      const niveau = creerNiveau(n);
      expect(etoiles(jouer(niveau, BON)), `niveau ${n}`).toBe(3);
      const gagnes = [1, 2, 3, 4, 5, 6].filter((k) => etoiles(jouer(niveau, DEBUTANT, k)) > 0);
      expect(gagnes.length, `niveau ${n}, maladroit`).toBeGreaterThanOrEqual(3);
    }
  });
  it('se refait à l’identique', () => expect(creerNiveau(3)).toEqual(creerNiveau(3)));
});

describe('la conduite', () => {
  it('zigzaguer en fonçant renverse la carriole, puis on repart en arrière avec un cœur de moins', () => {
    const p = commencer(NIVEAUX[4]!);
    p.s = p.niveau.longueur - 1600;
    p.x = milieu(p.niveau, p.s);
    p.touchees.fill(true);
    const vus: string[] = [];
    for (let t = 0; t < 3 && p.etat === 'roule'; t += 1 / 60) {
      p.elan = 1;
      piloter(p, Math.floor(t / 0.28) % 2 ? 1 : -1, 1);
      avancer(p, 1 / 60);
      vus.push(...p.evenements.splice(0).map((e) => e.quoi));
    }
    expect(vus).toContain('alerte');
    expect(p.etat).toBe('tombe');
    const ici = p.s;
    while (p.etat === 'tombe') avancer(p, 1 / 60);
    expect(p.coeurs).toBe(TRICYCLE.coeurs - 1);
    expect(p.s).toBeCloseTo(Math.max(0, ici - TRICYCLE.recul));
  });
  it('zigzaguer à l’allure normale ne renverse pas', () => {
    const p = commencer(NIVEAUX[2]!);
    p.touchees.fill(true);
    for (let t = 0; t < 4; t += 1 / 60) {
      piloter(p, Math.floor(t / 0.28) % 2 ? 1 : -1);
      avancer(p, 1 / 60);
    }
    expect(p.coeurs).toBe(TRICYCLE.coeurs);
  });
  it('pousser fonce, tirer freine, lâcher revient à l’allure du niveau', () => {
    const a = (pousse: number): number => {
      const p = commencer(NIVEAUX[0]!);
      for (let t = 0; t < 2; t += 1 / 60) {
        piloter(p, 0, pousse);
        avancer(p, 1 / 60);
      }
      return p.allure;
    };
    expect(a(1)).toBeCloseTo(ALLURE.vite, 2);
    expect(a(-1)).toBeCloseTo(ALLURE.lente, 2);
    expect(a(0)).toBeCloseTo(1);
  });
  it('sans toucher la manette, il garde sa place sur la route', () => {
    const p = commencer(NIVEAUX[4]!);
    p.touchees.fill(true);
    p.x = p.cible = 40;
    for (let t = 0; t < 8; t += 1 / 60) {
      piloter(p, 0);
      avancer(p, 1 / 60);
    }
    expect(p.x - milieu(p.niveau, p.s)).toBeCloseTo(40);
  });
  it('changer de côté une fois ne renverse pas', () => {
    const p = commencer(NIVEAUX[4]!);
    p.s = 60;
    for (let t = 0; t < 1; t += 1 / 60) {
      piloter(p, t < 0.4 ? -1 : 1);
      avancer(p, 1 / 60);
    }
    expect(p.coeurs).toBe(TRICYCLE.coeurs);
  });

  const devantUneBuche = (): Partie => {
    const n = NIVEAUX[1]!;
    const p = commencer(n);
    p.s = n.choses.find((c) => c.genre === 'buche')!.s - 70;
    p.elan = 1;
    p.x = p.cible = milieu(n, p.s);
    return p;
  };
  it('une bûche se contourne, sinon on tombe', () => {
    expect(rouler(devantUneBuche(), 1, () => 0)).toContain('tombe');
    const p = devantUneBuche();
    p.x = p.cible = p.x - 2 * Math.sign(p.niveau.choses.find((c) => c.genre === 'buche')!.dx) * 45;
    expect(rouler(p, 1, () => p.x)).not.toContain('tombe');
  });
  it('quatre chutes, et c’est la panne : aucune étoile', () => {
    const p = devantUneBuche();
    p.coeurs = 1;
    p.clients.fill('servi');
    expect(rouler(p, 3, () => p.x)).toContain('panne');
    expect(etoiles(p)).toBe(0);
  });
  it('en turbo, la bûche vole et le tricycle continue', () => {
    const p = devantUneBuche();
    p.turbo = 2;
    const vus = rouler(p, 0.6, () => p.x);
    expect(vus).toContain('buche');
    expect(vus).not.toContain('tombe');
  });

  const devantUnClient = (popcorn: number): Partie => {
    const n = NIVEAUX[0]!;
    const p = commencer(n);
    const c = n.clients[0]!;
    p.s = c.s - 20;
    p.elan = 1;
    p.x = placeClient(n, c) - c.cote * 40;
    p.popcorn = popcorn;
    return p;
  };
  it('un cornet lancé au bon moment sert le client, une seule fois', () => {
    const p = devantUnClient(9);
    lancer(p);
    const vus = rouler(p, 0.8, () => p.x);
    expect(vus.filter((q) => q === 'servi')).toHaveLength(1);
    expect(servis(p)).toBe(1);
    expect(p.popcorn).toBeLessThanOrEqual(9 - POPCORN.cornet + 3);
  });
  it('lancé trop tôt, il tombe dans l’herbe et coûte quand même son popcorn', () => {
    const p = devantUnClient(9);
    p.touchees.fill(true);
    p.s -= 100;
    lancer(p);
    const vus = rouler(p, 0.5, () => p.x);
    expect(vus).toContain('perdu');
    expect(vus).not.toContain('servi');
    expect(p.popcorn).toBe(9 - POPCORN.cornet);
  });
  it('passer sans lancer ne sert personne', () => {
    const p = devantUnClient(9);
    expect(rouler(p, 2, () => p.x)).toContain('rate');
    expect(servis(p)).toBe(0);
  });
  it('sans assez de popcorn, rien ne part', () => {
    const p = devantUnClient(POPCORN.cornet - 1);
    lancer(p);
    expect(p.cornets).toEqual([]);
    expect(p.evenements).toContainEqual({ quoi: 'vide' });
  });
  it('assez de clients de suite donnent le turbo', () => {
    const p = devantUnClient(9);
    p.suite = TURBO.suite - 1;
    lancer(p);
    expect(rouler(p, 0.8, () => p.x)).toContain('turbo');
    expect(p.turbo).toBeGreaterThan(0);
  });
});

describe('la progression', () => {
  it('garde le meilleur et ouvre le niveau suivant', () => {
    const p = noter(noter(noter(VIDE, 1, 2), 1, 1), 2, 3);
    expect(p.etoiles).toEqual([2, 3]);
    expect(niveauEnCours(p)).toBe(3);
    expect(noter(p, 5, 3)).toBe(p);
    expect(noter(p, 3, 0)).toBe(p);
  });
  it('relit une sauvegarde, même abîmée', () => {
    expect(lire(JSON.stringify({ version: 1, etoiles: [3, 1] })).etoiles).toEqual([3, 1]);
    for (const s of [null, '', '{', '{"version":2}', '{"version":1,"etoiles":[9]}'])
      expect(lire(s)).toBe(VIDE);
  });
});

it('le cadeau du jour remplit la carriole, sans déborder', () => {
  expect(commencer(NIVEAUX[1]!, 4).popcorn).toBe(NIVEAUX[1]!.popcorn + 4);
  expect(commencer(NIVEAUX[1]!, 99).popcorn).toBe(POPCORN.plein);
});

describe('un défi', () => {
  it('garde le trajet, et l’ami le revoit à la même heure', () => {
    const p = commencer(creerNiveau(3));
    const trace: TraceTricycle = [];
    const vus: { t: number; s: number; x: number }[] = [];
    let t = 0;
    while (p.etat !== 'arrive' && p.etat !== 'panne') {
      piloter(p, (viser(p, BON.vue) - p.x) / 60);
      if (doitLancer(p)) lancer(p);
      tracer(trace, p, t);
      vus.push({ t, s: p.s, x: p.x });
      avancer(p, 1 / 60);
      t += 1 / 60;
    }
    const fini = conclure(trace, p);
    expect(TraceTricycleSchema.safeParse(fini).success).toBe(true);
    expect(servis(p)).toBeGreaterThan(0);
    expect(fini.at(-1)![2]).toBe(servis(p));
    for (const v of vus.filter((_, i) => i % 50 === 0)) {
      const f = fantome(fini, v.t);
      expect(Math.abs(f.s - v.s)).toBeLessThan(25);
      expect(Math.abs(f.x - v.x)).toBeLessThan(25);
    }
    // Après la fin, il attend à l'arrivée.
    expect(fantome(fini, t + 60)).toMatchObject({ s: Math.round(p.s), servis: servis(p) });
  });
});
