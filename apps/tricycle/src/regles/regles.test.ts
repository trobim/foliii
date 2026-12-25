import { describe, expect, it } from 'vitest';
import {
  avancer,
  BON,
  commencer,
  creerNiveau,
  DEBUTANT,
  DERNIER_NIVEAU,
  etoiles,
  jouer,
  lire,
  milieu,
  niveauEnCours,
  noter,
  placeClient,
  servis,
  piloter,
  POPCORN,
  sauter,
  TRICYCLE,
  TURBO,
  VIDE,
  type Partie,
} from './index';

const NIVEAUX = Array.from({ length: DERNIER_NIVEAU }, (_, i) => creerNiveau(i + 1));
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
  it('un débutant gagne toujours le premier, puis de moins en moins, sans jamais être bloqué', () => {
    const gagnes = NIVEAUX.map(
      (n) =>
        Array.from({ length: 40 }, (_, k) => etoiles(jouer(n, DEBUTANT, k + 1)) > 0).filter(Boolean)
          .length / 40,
    );
    expect(gagnes[0]).toBeGreaterThanOrEqual(0.95);
    for (const part of gagnes.slice(1)) {
      expect(part).toBeGreaterThan(0.2);
      expect(part).toBeLessThan(0.95);
    }
    expect(gagnes[4]).toBeLessThan(gagnes[1]!);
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
  it('se refait à l’identique', () => expect(creerNiveau(3)).toEqual(creerNiveau(3)));
});

describe('la conduite', () => {
  it('zigzaguer à fond renverse la carriole, puis on repart en arrière avec un cœur de moins', () => {
    const p = commencer(NIVEAUX[4]!);
    p.s = p.niveau.longueur - 1600;
    p.x = milieu(p.niveau, p.s);
    p.touchees.fill(true);
    const vus: string[] = [];
    for (let t = 0; t < 3 && p.etat === 'roule'; t += 1 / 60) {
      p.elan = 1;
      piloter(p, Math.floor(t / 0.28) % 2 ? 1 : -1);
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
    p.s = n.choses.find((c) => c.genre === 'buche')!.s - 90;
    p.elan = 1;
    p.x = p.cible = milieu(n, p.s);
    return p;
  };
  it('une bûche se saute, sinon on tombe', () => {
    const roule = devantUneBuche();
    expect(rouler(roule, 0.6, () => roule.x)).toContain('tombe');
    const saute = devantUneBuche();
    sauter(saute);
    const vus = rouler(saute, 0.7, () => saute.x);
    expect(vus).toContain('atterrit');
    expect(vus).not.toContain('tombe');
  });
  it('trois chutes, et c’est la panne : aucune étoile', () => {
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
    p.s = c.s - 60;
    p.x = placeClient(n, c) - c.cote * 40;
    p.popcorn = popcorn;
    return p;
  };
  it('sert un client en passant dans son rond, une seule fois', () => {
    const p = devantUnClient(9);
    const vus = rouler(p, 0.8, () => p.x);
    expect(vus.filter((q) => q === 'servi')).toHaveLength(1);
    expect(servis(p)).toBe(1);
  });
  it('sans assez de popcorn, personne n’est servi', () => {
    const p = devantUnClient(POPCORN.cornet - 1);
    p.touchees.fill(true);
    expect(rouler(p, 1.2, () => p.x)).toContain('vide');
  });
  it('assez de clients de suite donnent le turbo', () => {
    const p = devantUnClient(9);
    p.suite = TURBO.suite - 1;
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
