import { describe, expect, it } from 'vitest';
import { AVENTURES } from '@foliii/content';
import { ActionSchema, COLONNE_AVENTURE_MAX, FermeSchema } from '../../protocol/src/index';
import { colonnesAventures, colonnesValides, deplacerAventure } from './aventures';
import { agir, creerFerme } from './ferme';
import { migrerFerme } from './migration';

describe('coin des aventures : la place et la course glissent', () => {
  const ferme = creerFerme(0);

  it('part de AVENTURES.depart, qui est valide', () => {
    expect(colonnesAventures(ferme)).toEqual(AVENTURES.depart);
    expect(colonnesValides(AVENTURES.depart)).toBe(true);
  });

  it('accepte une pose sans chevauchement, dans les deux ordres', () => {
    const r = deplacerAventure(ferme, { place: 0, course: 8 });
    expect(r.ok).toBe(true);
    expect(colonnesAventures(r.ferme)).toEqual({ place: 0, course: 8 });
    const s = deplacerAventure(r.ferme, { place: 16, course: 8 });
    expect(s.ok).toBe(true);
    expect(colonnesValides({ place: 12, course: 4 })).toBe(true);
  });

  it('refuse un chevauchement (écart compris) ou une colonne hors bornes, ferme inchangée', () => {
    for (const c of [
      { place: 0, course: 4 },
      { place: 0, course: 2 },
      { place: 3, course: 5 },
      { place: -1, course: 5 },
      { place: AVENTURES.colonneMax + 1, course: 5 },
      { place: 0, course: 5.5 },
    ]) {
      const r = deplacerAventure(ferme, c);
      expect(r.ok, JSON.stringify(c)).toBe(false);
      expect(r.ferme).toBe(ferme);
      expect(r.message).toEqual({ groupe: 'placement', cle: 'aventureTouche', valeurs: {} });
    }
  });

  it('passe par agir (action deplacerAventure)', () => {
    const r = agir(ferme, { type: 'deplacerAventure', place: 13, course: 5 }, 0);
    expect(r.ok).toBe(true);
    expect(r.ferme.aventures).toEqual({ place: 13, course: 5 });
  });

  it('les bornes du protocole sont celles du contenu', () => {
    expect(COLONNE_AVENTURE_MAX).toBe(AVENTURES.colonneMax);
  });
});

describe('coin des aventures : protocole', () => {
  it('l’action et la ferme déplacée passent le schéma', () => {
    const action = { type: 'deplacerAventure', place: 0, course: 9 } as const;
    expect(ActionSchema.parse(action)).toEqual(action);
    const r = deplacerAventure(creerFerme(0), { place: 0, course: 9 });
    expect(FermeSchema.parse(r.ferme).aventures).toEqual({ place: 0, course: 9 });
  });
});

describe('coin des aventures : sauvegarde', () => {
  const recharger = (f: unknown) => migrerFerme(JSON.parse(JSON.stringify(f)));

  it('la position choisie survit au rechargement', () => {
    const r = deplacerAventure(creerFerme(0), { place: 13, course: 5 });
    expect(recharger(r.ferme)?.aventures).toEqual({ place: 13, course: 5 });
  });

  it('une position abîmée est oubliée sans casser la ferme', () => {
    for (const aventures of [
      { place: 0, course: 2 },
      { place: 0.5, course: 9 },
      { place: 0, course: 41 },
      { place: '0', course: 9 },
      'nimporte',
    ]) {
      const f = recharger({ ...creerFerme(0), aventures });
      expect(f).not.toBeNull();
      expect(f?.aventures).toBeUndefined();
      expect(colonnesAventures(f!)).toEqual(AVENTURES.depart);
    }
  });
});
