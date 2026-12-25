import { describe, expect, it } from 'vitest';
import { MONDES, MONDES_AVENTURE_IDS, TEXTES_MONDES, TYPES } from '@foliii/content';
import { creerFerme, etatMonde, type Ferme } from '@foliii/game-core';
import { aUneIllustration } from './Illustrations';
import {
  EMBLEMES,
  cadenasAventure,
  estPageMonde,
  indiceAventure,
  nomHeros,
  texteAdoptionsMonde,
  toucherSauvage,
} from './mondes';
import { obtenableMaintenant } from './neige';
import { sonDeLAction } from './sons';

const T0 = 1_700_000_000_000;

describe.each(MONDES_AVENTURE_IDS)('l’interface du monde %s', (id) => {
  const ferme: Ferme = creerFerme(T0);
  const vue = etatMonde(ferme, id, T0);
  const type = (cherche: string) => TYPES.find((t) => t.id === cherche)!;

  it('a son dessin, le nom de son héros et le compte des adoptions', () => {
    expect(aUneIllustration(EMBLEMES[id])).toBe(true);
    expect(nomHeros(id)).not.toBe('');
    expect(texteAdoptionsMonde(id, 2)).toContain('2');
  });

  it('un toucher : aventure, adopter, attendre, ou rien', () => {
    const s = vue.sauvages[0]!;
    const plein = { ...s, confiance: s.max, pleine: true };
    expect(toucherSauvage(undefined, vue, false)).toBe('rien');
    expect(toucherSauvage(s, vue, false)).toBe('aventure');
    expect(toucherSauvage(plein, vue, false)).toBe('adopter');
    expect(toucherSauvage(plein, vue, true)).toBe('attente');
    const vide = { adoptions: { stock: 0, max: 2 } };
    expect(toucherSauvage(plein, vide, false)).toBe('attente');
  });

  it('le carnet : cadenas avec le niveau, puis un indice, et la page s’ouvre avec le portail', () => {
    expect(cadenasAventure(id)).toContain(`${MONDES[id].niveauDeblocage}`);
    const sauvage = type(MONDES[id].typeSauvage);
    expect(indiceAventure(sauvage)).toBe(TEXTES_MONDES[id].carnet.indiceSauvage);
    expect(obtenableMaintenant(sauvage, ferme)).toBe(false);
    expect(obtenableMaintenant(sauvage, { ...ferme, xp: 1_000_000 })).toBe(true);
  });

  it('l’arrivée s’annonce une seule fois, et fait la fête', () => {
    const typeId = MONDES[id].typeSauvage;
    const message = { groupe: 'carnet', cle: 'nouvellePage', valeurs: {} } as const;
    expect(estPageMonde({ type: 'nouvellePage', typeId, message })).toBe(true);
    expect(estPageMonde({ type: 'nouvellePage', typeId: 'skinny', message })).toBe(false);
    const action = { type: 'momentMonde', monde: id, cible: 'x' } as const;
    expect(sonDeLAction(action, { ok: true })).toBe('crunch');
    expect(sonDeLAction(action, { ok: true, monde: { monde: id, adopte: 'x' } })).toBe('bravo');
  });
});
