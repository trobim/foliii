import { describe, expect, it } from 'vitest';
import type { DuelCannon } from '@foliii/protocol';
import type { TirEnRoute } from './compte';
import { Facteur } from './duels';

const AMI = '22222222-2222-4222-8222-222222222222';
const TIR = { sorte: 'boulet', angle: 1, force: 0.5 } as const;
const OUI = { id: AMI } as DuelCannon;

function monde() {
  const garde = new Map<string, string>();
  const stockage = {
    getItem: (c: string) => garde.get(c) ?? null,
    setItem: (c: string, v: string) => void garde.set(c, v),
  };
  const envoyes: number[] = [];
  const recus: (DuelCannon | null)[] = [];
  const serveur: { reponse: DuelCannon | 'refuse' | null } = { reponse: OUI };
  const compte = {
    joueurId: 'zoe',
    envoyerTir: async (t: TirEnRoute) => {
      envoyes.push(t.rang);
      return serveur.reponse;
    },
  };
  const ouvrir = () => new Facteur(compte, stockage, (_, d) => recus.push(d));
  return { ouvrir, serveur, envoyes, recus, garde };
}

describe('mes tirs en route', () => {
  it('attendent le retour d’Internet, même si le jeu a été fermé', async () => {
    const m = monde();
    m.serveur.reponse = null;
    expect(await m.ouvrir().poster(AMI, 1, 4, TIR)).toBe(false);
    m.serveur.reponse = OUI;
    const plusTard = m.ouvrir();
    expect(await plusTard.envoyer()).toBe(true);
    expect(m.envoyes).toEqual([4, 4]);
    expect(m.recus).toEqual([OUI]);
    // Une seule fois.
    await plusTard.envoyer();
    await m.ouvrir().envoyer();
    expect(m.envoyes).toHaveLength(2);
  });

  it('partent un par un, dans l’ordre', async () => {
    const m = monde();
    const f = m.ouvrir();
    await Promise.all([f.poster(AMI, 1, 0, TIR), f.poster(AMI, 1, 1, TIR), f.envoyer()]);
    expect(m.envoyes).toEqual([0, 1]);
  });

  it('un tir refusé emporte les suivants du même duel, et le dit', async () => {
    const m = monde();
    m.serveur.reponse = null;
    const f = m.ouvrir();
    await f.poster(AMI, 1, 0, TIR);
    await f.poster(AMI, 1, 1, TIR);
    m.serveur.reponse = 'refuse';
    expect(await f.envoyer()).toBe(true);
    expect(m.recus).toEqual([null]);
    expect(m.envoyes).toEqual([0, 0, 0]);
  });

  it('une sauvegarde abîmée ne bloque rien', async () => {
    const m = monde();
    m.garde.set('popcorn-cannon.tirs.zoe', '{oups');
    expect(await m.ouvrir().envoyer()).toBe(true);
  });
});
