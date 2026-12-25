import { describe, expect, it } from 'vitest';
import {
  avancer,
  commencer,
  etoilesDe,
  neuve,
  poser,
  SEAU_PENDU,
  tourner,
  type Essai,
  type Piece,
} from '.';

const loupe = () => neuve('loupe', 335, 232);
const seau = () => neuve('seau', SEAU_PENDU.x + 9, SEAU_PENDU.y - 7);
const rampe = (dx = 0, dy = 0) => neuve('rampe', 950 + dx, 432 + dy);

function jouer(...pieces: Piece[]): Essai {
  pieces.forEach(poser);
  const e = commencer(pieces);
  while (!e.fin) avancer(e, 24);
  return e;
}

describe('la cuisine', () => {
  it('se gagne avec la loupe, le seau et la rampe', () => {
    const e = jouer(loupe(), seau(), rampe());
    expect(e.fin).toBe('pop');
    expect(e.t).toBeLessThan(9);
    expect(etoilesDe(e)).toEqual([true, true, false]);
  });

  it('pardonne une rampe posée un peu à côté', () => {
    for (const [dx, dy] of [
      [-30, 0],
      [25, 10],
      [0, -20],
    ] as const)
      expect(jouer(loupe(), seau(), rampe(dx, dy)).fin).toBe('pop');
  });

  it('se gagne aussi avec le ressort penché, qui fait attraper l’étoile', () => {
    const ressort = neuve('ressort', 864, 540);
    tourner(ressort);
    expect(etoilesDe(jouer(loupe(), seau(), ressort))).toEqual([true, true, true]);
  });

  it('ne donne pas l’étoile du peu d’objets quand on en pose quatre', () => {
    const e = jouer(loupe(), seau(), rampe(), neuve('miroir', 1280, 400));
    expect(etoilesDe(e)).toEqual([true, false, false]);
  });

  it('dit ce qui a manqué', () => {
    expect(jouer().fin).toBe('glace');
    expect(jouer(neuve('loupe', 200, 500)).fin).toBe('glace');
    expect(jouer(loupe()).fin).toBe('eau');
    expect(jouer(loupe(), neuve('seau', 540, 560)).fin).toBe('crochet');
    const rate = jouer(loupe(), seau());
    expect(rate.fin).toBe('grain');
    expect(rate.t).toBeLessThan(16);
  });

  it('le miroir détourne le soleil', () => {
    const miroir = neuve('miroir', 240, 190);
    expect(jouer(miroir, loupe(), seau(), rampe()).fin).toBe('glace');
  });

  it('finit pareil quel que soit le rythme de l’écran', () => {
    const lent = commencer([loupe(), seau(), rampe()].map((p) => (poser(p), p)));
    const vif = commencer(lent.pieces);
    while (!lent.fin) avancer(lent, 12);
    while (!vif.fin) avancer(vif, 1);
    expect(vif.grain).toEqual(lent.grain);
  });
});
