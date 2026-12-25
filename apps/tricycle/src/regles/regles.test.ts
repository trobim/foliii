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
  TRICYCLE,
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
  it.each(NIVEAUX)('un débutant gagne presque toujours le niveau $numero', (n) => {
    const gagnes = Array.from({ length: 20 }, (_, k) => etoiles(jouer(n, DEBUTANT, k + 1)) > 0);
    expect(gagnes.filter(Boolean).length).toBeGreaterThanOrEqual(17);
  });
  it.each(NIVEAUX)('sans bouger, on perd le niveau $numero', (n) => {
    const p = commencer(n);
    for (let k = 0; k < 18_000 && p.etat !== 'arrive'; k++) {
      p.cible = milieu(n, p.s);
      avancer(p, 1 / 60);
    }
    expect(p.etat).toBe('arrive');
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
  it('un grand coup d’un bord à l’autre et retour renverse la carriole, puis on repart en arrière', () => {
    const p = commencer(NIVEAUX[4]!);
    rouler(p, 2, () => 0);
    const avant = p.popcorn;
    const vus = rouler(p, 1.5, (t) => (Math.floor(t / 0.3) % 2 ? 130 : -130));
    expect(vus).toContain('alerte');
    expect(vus).toContain('tombe');
    expect(p.popcorn).toBeLessThanOrEqual(avant - TRICYCLE.perdus);
    const ici = p.s;
    while (p.etat === 'tombe') avancer(p, 1 / 60);
    expect(p.evenements.at(-1)).toEqual({ quoi: 'repart' });
    expect(p.s).toBeCloseTo(ici - TRICYCLE.recul);
  });
  it('changer de côté une fois ne renverse pas', () => {
    const p = commencer(NIVEAUX[4]!);
    rouler(p, 2, () => -80);
    expect(rouler(p, 1, () => 80)).not.toContain('tombe');
  });
  it('sert un client en passant dans son rond, une seule fois', () => {
    const n = NIVEAUX[0]!;
    const p = commencer(n);
    p.s = n.clients[0]!.s - 60;
    p.x = placeClient(n, n.clients[0]!) + 40;
    rouler(p, 1, () => p.x);
    expect(servis(p)).toBe(1);
    expect(p.popcorn).toBe(n.popcorn - 1);
  });
  it('sans popcorn, personne n’est servi ; un sac en redonne', () => {
    const n = NIVEAUX[2]!;
    const p = commencer(n);
    p.popcorn = 0;
    const sac = n.choses.findIndex((c) => c.genre === 'sac');
    p.s = n.choses[sac]!.s - 60;
    p.x = milieu(n, p.s);
    expect(rouler(p, 0.6, () => milieu(n, p.s))).toContain('sac');
    expect(p.popcorn).toBeGreaterThan(0);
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
