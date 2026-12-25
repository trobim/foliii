import { describe, expect, it } from 'vitest';
import { CHAMPIGNONS, SERRE, type AchatId } from '@foliii/content';
import {
  agir,
  avancerFerme,
  casesPossibles,
  creerFerme,
  etatSerre,
  migrerFerme,
  type Ferme,
} from './index';
import { HEURE } from './etat';

const T0 = Date.UTC(2026, 11, 25, 10);
const POUSSE = SERRE.pousseHeures * HEURE;

/** Une ferme de niveau 23 qui vient d'acheter la serre à T0. */
function avecSerre(): Ferme {
  const f: Ferme = { ...creerFerme(T0), xp: 10_250, pieces: 5000, cadeauxNiveau: 23 };
  const r = agir(f, { type: 'acheter', achat: 'serre' }, T0);
  expect(r.ok).toBe(true);
  return r.ferme;
}
/** Rien ne pousse d'autre : le stock de champignons est plein, il ne se recharge pas. */
const cueillir = (f: Ferme, t: number) => agir(f, { type: 'cueillirSerre' }, t);

describe('serre à champignons', () => {
  it('sans serre : pas d’état, et cueillir est un refus gentil', () => {
    const f = creerFerme(T0);
    expect(f.serre).toBeUndefined();
    expect(etatSerre(f, T0)).toBeNull();
    expect(cueillir(f, T0)).toMatchObject({ ok: false, message: { cle: 'rienIci' } });
  });

  it('un champignon toutes les SERRE.pousseHeures, SERRE.max au plus, jeu fermé compris', () => {
    const f = avecSerre();
    expect(etatSerre(f, T0)).toEqual({ prets: 0, progression: 0, prochainLe: T0 + POUSSE });
    expect(etatSerre(f, T0 + POUSSE * 1.5)).toEqual({
      prets: 1,
      progression: 0.5,
      prochainLe: T0 + 2 * POUSSE,
    });
    const plus_tard = avancerFerme(f, T0 + 100 * POUSSE);
    expect(etatSerre(plus_tard, T0 + 100 * POUSSE)).toEqual({
      prets: SERRE.max,
      progression: 1,
      prochainLe: null,
    });
  });

  it('cueillir trop tôt : refus avec le temps qui reste, rien ne change', () => {
    const f = avecSerre();
    const r = cueillir(f, T0 + HEURE);
    expect(r).toMatchObject({ ok: false, message: { cle: 'serre.pousse' } });
    expect(r.message!.valeurs.duree).toBe(`${SERRE.pousseHeures - 1} h`);
    expect(r.ferme.serre).toEqual(f.serre);
  });

  it('cueillir dépasse le stock maximal et garde le temps déjà commencé', () => {
    const f = avecSerre();
    const t = T0 + 2 * POUSSE + HEURE;
    const r = cueillir(f, t);
    expect(r).toMatchObject({ ok: true, message: { cle: 'serre.cueilli', valeurs: { n: 2 } } });
    expect(r.ferme.champignons).toBe(CHAMPIGNONS.stockMax + 2);
    expect(etatSerre(r.ferme, t)).toMatchObject({ prets: 0, prochainLe: T0 + 3 * POUSSE });
    // Deux fois de suite : rien de plus.
    expect(cueillir(r.ferme, t).ok).toBe(false);
  });

  it('serre pleine : la pousse repart au moment de la cueillette', () => {
    const t = T0 + 50 * POUSSE;
    const r = cueillir(avecSerre(), t);
    expect(r.ferme.champignons).toBe(CHAMPIGNONS.stockMax + SERRE.max);
    expect(etatSerre(r.ferme, t)).toMatchObject({ prets: 0, prochainLe: t + POUSSE });
  });

  it('rangée ou vendue : les champignons prêts rejoignent le stock, la pousse recommence', () => {
    const t = T0 + 2 * POUSSE;
    const rangee = agir(avecSerre(), { type: 'rangerObjet', objet: 'serre' }, t);
    expect(rangee.ok).toBe(true);
    expect(rangee.ferme.serre).toBeUndefined();
    expect(rangee.ferme.champignons).toBe(CHAMPIGNONS.stockMax + 2);
    expect(etatSerre(rangee.ferme, t)).toBeNull();
    const vendue = agir(avecSerre(), { type: 'vendreObjet', objet: 'serre' }, t);
    expect(vendue.ferme.achats).not.toContain<AchatId>('serre');
    expect(vendue.ferme.champignons).toBe(CHAMPIGNONS.stockMax + 2);
  });

  it('ranger puis ressortir ne redonne rien ; déplacer garde la pousse', () => {
    const t = T0 + 2 * POUSSE;
    const rangee = agir(avecSerre(), { type: 'rangerObjet', objet: 'serre' }, t).ferme;
    const pose = casesPossibles(rangee, 'serre', 0)[0]!;
    const sortie = agir(
      rangee,
      { type: 'sortirDeReserve', objet: 'serre', vers: pose, rotation: 0 },
      t,
    );
    expect(sortie.ok).toBe(true);
    expect(sortie.ferme.champignons).toBe(CHAMPIGNONS.stockMax + 2);
    expect(etatSerre(sortie.ferme, t)).toMatchObject({ prets: 0, prochainLe: t + POUSSE });
    const f = avecSerre();
    const ailleurs = casesPossibles(f, 'serre', 0).at(-1)!;
    const bougee = agir(
      f,
      { type: 'deplacerObjet', objet: 'serre', vers: ailleurs, rotation: 0 },
      t,
    );
    expect(bougee.ok).toBe(true);
    expect(etatSerre(bougee.ferme, t)).toMatchObject({ prets: 2 });
  });

  it('la sauvegarde garde la pousse ; abîmée ou dans le futur, elle recommence', () => {
    const f = avecSerre();
    const relire = (serre: unknown) => migrerFerme(JSON.parse(JSON.stringify({ ...f, serre })))!;
    expect(relire(f.serre).serre).toEqual({ depuis: T0 });
    expect(relire({ depuis: 'hier' }).serre).toBeUndefined();
    const t = T0 + HEURE;
    expect(avancerFerme(relire(undefined), t).serre).toEqual({ depuis: t });
    expect(avancerFerme(relire({ depuis: t + 9 * HEURE }), t).serre).toEqual({ depuis: t });
  });
});
