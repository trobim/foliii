import { describe, expect, it } from 'vitest';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import { agir, creerFerme, migrerFerme, texteDe, type CadeauFerme } from './index';

const T0 = Date.UTC(2026, 11, 26, 9);
const recevoir = (f: ReturnType<typeof creerFerme>, ...cadeaux: CadeauFerme[]) =>
  agir(f, { type: 'cadeauxLettres', cadeaux }, T0);

describe('cadeaux de l’admin à la ferme', () => {
  it('donne les pièces une seule fois, même si les lettres reviennent', () => {
    const f = creerFerme(T0);
    const un = recevoir(f, { id: 7, quoi: 'pieces', nombre: 200 });
    expect(un.ferme.pieces - f.pieces).toBe(200);
    expect(texteDe(un.message)).toBe('Un cadeau pour toi : 200 pièces !');
    const deux = recevoir(
      un.ferme,
      { id: 9, quoi: 'pieces', nombre: 50 },
      { id: 7, quoi: 'pieces', nombre: 200 },
    );
    expect(deux.ferme.pieces - un.ferme.pieces).toBe(50);
    expect(recevoir(deux.ferme, { id: 9, quoi: 'pieces', nombre: 50 }).ok).toBe(false);
  });

  it('range un objet dans la réserve ; déjà acheté, il devient son prix en pièces', () => {
    const f = creerFerme(T0);
    const un = recevoir(f, { id: 1, quoi: 'objet', objet: 'tunnel' });
    expect(un.ferme.achats).toContain('tunnel');
    expect(un.ferme.reserve).toEqual(['tunnel']);
    expect(texteDe(un.message)).toContain('réserve');
    const deux = recevoir(un.ferme, { id: 2, quoi: 'objet', objet: 'tunnel' });
    expect(deux.ferme.pieces - un.ferme.pieces).toBe(60);
    expect(deux.ferme.reserve).toEqual(['tunnel']);
    expect(recevoir(f, { id: 3, quoi: 'objet', objet: 'cabane' }).ok).toBe(false);
    // Un objet inconnu garde sa place : lui et la suite arriveront avec la mise à jour.
    const trois = recevoir(
      f,
      { id: 1, quoi: 'pieces', nombre: 50 },
      { id: 2, quoi: 'objet', objet: 'cabane' },
      { id: 3, quoi: 'pieces', nombre: 50 },
    );
    expect([trois.ferme.pieces - f.pieces, trois.ferme.derniereLettre]).toEqual([50, 1]);
  });

  it('se garde dans la sauvegarde', () => {
    const { ferme } = recevoir(creerFerme(T0), { id: 3, quoi: 'objet', objet: 'serre' });
    const relue = migrerFerme(JSON.parse(JSON.stringify(ferme)));
    expect(relue).toMatchObject({ derniereLettre: 3, reserve: ['serre'] });
    expect(FermeSchema.parse(relue).derniereLettre).toBe(3);
    const action = { type: 'cadeauxLettres', cadeaux: [{ id: 0, quoi: 'pieces', nombre: 1 }] };
    expect(ActionSchema.safeParse(action).success).toBe(false);
  });
});
