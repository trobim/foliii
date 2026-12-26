import { afterEach, describe, expect, it, vi } from 'vitest';
import { garderFermes, lireFermes, renvoyerSiFerme } from './acces';

function appareil(joueurId = 'lina') {
  const garde = new Map([['foliii.compte.v1', JSON.stringify({ joueur: { id: joueurId } })]]);
  const stockage = {
    getItem: (cle: string) => garde.get(cle) ?? null,
    setItem: (cle: string, v: string) => void garde.set(cle, v),
  };
  const replace = vi.fn();
  vi.stubGlobal('localStorage', stockage);
  vi.stubGlobal('location', { replace });
  return { stockage, replace };
}

afterEach(() => vi.unstubAllGlobals());

describe('jeux fermés par l’admin', () => {
  it('un jeu fermé renvoie à la page des jeux, un jeu ouvert s’ouvre', () => {
    const { stockage, replace } = appareil();
    expect(renvoyerSiFerme('guard')).toBe(false);
    garderFermes(stockage, 'lina', { guard: 'travaux' });
    expect(renvoyerSiFerme('pop')).toBe(false);
    expect(replace).not.toHaveBeenCalled();
    expect(renvoyerSiFerme('guard')).toBe(true);
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('ne vaut que pour le joueur à qui on l’a dit', () => {
    const { stockage } = appareil('noah');
    garderFermes(stockage, 'lina', { guard: 'bientot' });
    expect(renvoyerSiFerme('guard')).toBe(false);
    expect(lireFermes(stockage, 'lina')).toEqual({ guard: 'bientot' });
  });

  it('une note illisible ne ferme rien', () => {
    const { stockage } = appareil();
    stockage.setItem('foliii.jeux-fermes.v1', '{');
    expect(renvoyerSiFerme('guard')).toBe(false);
  });
});
