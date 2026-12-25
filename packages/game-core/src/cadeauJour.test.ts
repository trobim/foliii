import { describe, expect, it } from 'vitest';
import { CADEAUX_JOUR } from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import { agir, creerFerme, migrerFerme, texteDe } from './index';

const T0 = Date.UTC(2026, 11, 26, 9);
const recevoir = (f: ReturnType<typeof creerFerme>, numero: number) =>
  agir(f, { type: 'cadeauJour', numero }, T0);

describe('cadeau du jour à la ferme', () => {
  it('donne chaque cadeau une seule fois, et Piquou le dit', () => {
    const f = creerFerme(T0);
    const un = recevoir(f, 1);
    expect(un.ok).toBe(true);
    expect(un.ferme.pieces - f.pieces).toBe(CADEAUX_JOUR[0]!.farm.pieces);
    expect(texteDe(un.message)).toBe('Ton cadeau du jour : 20 pièces !');
    const encore = recevoir(un.ferme, 1);
    expect(encore.ok).toBe(false);
    expect(encore.ferme.pieces).toBe(un.ferme.pieces);
  });

  it('rattrape les cadeaux ouverts sans passer à la ferme, sept au plus', () => {
    const f = creerFerme(T0);
    const semaine = CADEAUX_JOUR.reduce((s, c) => s + c.farm.pieces, 0);
    for (const numero of [7, 700]) {
      const r = recevoir(f, numero);
      expect(r.ferme.pieces - f.pieces).toBe(semaine);
      expect(r.ferme.champignons - f.champignons).toBe(1);
      expect(r.ferme.cadeauJour).toBe(numero);
      expect(texteDe(r.message)).toContain(`${semaine} pièces et un champignon`);
    }
  });

  it('se garde dans la sauvegarde ; un numéro abîmé est oublié', () => {
    const { ferme } = recevoir(creerFerme(T0), 3);
    const relue = migrerFerme(JSON.parse(JSON.stringify(ferme)));
    expect(relue?.cadeauJour).toBe(3);
    expect(FermeSchema.parse(relue).cadeauJour).toBe(3);
    expect(migrerFerme({ ...ferme, cadeauJour: 'x' })?.cadeauJour).toBeUndefined();
    expect(ActionSchema.safeParse({ type: 'cadeauJour', numero: 0 }).success).toBe(false);
    expect(recevoir(ferme, Number.NaN).ok).toBe(false);
  });
});
