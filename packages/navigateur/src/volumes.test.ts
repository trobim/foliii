import { describe, expect, it } from 'vitest';
import { Volume } from './volumes';

const boite = (depart: Record<string, string> = {}) => {
  const m = new Map(Object.entries(depart));
  return {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  };
};

describe('Volume', () => {
  it('garde la force d’aujourd’hui tant que rien n’est réglé', () => {
    const v = new Volume(boite(), 'coupe', 'niveau');
    expect([v.allume, v.niveau, v.force]).toEqual([true, 50, 1]);
  });
  it('respecte un son coupé avant l’arrivée des curseurs', () => {
    const v = new Volume(boite({ coupe: '1' }), 'coupe', 'niveau');
    expect([v.allume, v.niveau, v.force]).toEqual([false, 0, 0]);
  });
  it('rallumer remet la force d’avant, même après un rechargement', () => {
    const b = boite();
    const v = new Volume(b, 'coupe', 'niveau');
    v.regler(80);
    v.basculer();
    expect(v.force).toBe(0);
    const w = new Volume(b, 'coupe', 'niveau');
    w.basculer();
    expect([w.niveau, w.force]).toEqual([80, 1.6]);
  });
  it('le curseur à zéro coupe, le bouger rallume', () => {
    const v = new Volume(boite(), 'coupe', 'niveau');
    v.regler(0);
    expect(v.allume).toBe(false);
    v.regler(30);
    expect([v.allume, v.niveau]).toEqual([true, 30]);
  });
  it('glisser jusqu’à zéro puis rallumer remet la force d’avant le glissé', () => {
    const v = new Volume(boite(), 'coupe', 'niveau');
    v.regler(80);
    v.fixer();
    for (const n of [50, 10, 0]) v.regler(n);
    v.fixer();
    v.basculer();
    expect(v.niveau).toBe(80);
  });
  it('marche sans stockage', () => {
    const interdit = () => {
      throw new Error('interdit');
    };
    const v = new Volume({ getItem: interdit, setItem: interdit }, 'coupe', 'niveau');
    v.regler(20);
    expect(v.niveau).toBe(20);
  });
});
