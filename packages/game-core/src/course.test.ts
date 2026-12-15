import { describe, expect, it } from 'vitest';
import { COURSE } from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import { agir, creerFerme, migrerFerme, texteDe } from './index';
import { coursesPayeesRestantes, etatCourse, finirCourse, jourCourse } from './course';

const T0 = Date.UTC(2026, 11, 15, 9, 0, 0);
const HEURE = 3_600_000;

describe('course : prix calculé par game-core', () => {
  it('1re place : pièces et XP du contenu, meilleure place retenue', () => {
    const f = creerFerme(T0);
    const r = finirCourse(f, 1, T0);
    expect(r.pieces).toBe(COURSE.recompenses[0]!.pieces);
    expect(r.ferme.pieces).toBe(f.pieces + COURSE.recompenses[0]!.pieces);
    expect(r.ferme.xp).toBe(f.xp + COURSE.recompenses[0]!.xp);
    expect(etatCourse(r.ferme).meilleure).toBe(1);
  });

  it('même 4e, on gagne un petit quelque chose', () => {
    const r = finirCourse(creerFerme(T0), 4, T0);
    expect(r.pieces).toBeGreaterThan(0);
    expect(r.xp).toBeGreaterThan(0);
  });

  it('seules les premières courses du jour rapportent, puis ça revient le lendemain', () => {
    let f = creerFerme(T0);
    for (let k = 0; k < COURSE.coursesPayeesParJour; k++) {
      expect(coursesPayeesRestantes(f, T0)).toBe(COURSE.coursesPayeesParJour - k);
      f = finirCourse(f, 2, T0 + k).ferme;
    }
    const sans = finirCourse(f, 1, T0 + 10);
    expect(sans.pieces).toBe(0);
    expect(sans.xp).toBe(0);
    expect(sans.ferme.pieces).toBe(f.pieces);
    expect(etatCourse(sans.ferme).meilleure).toBe(1);
    expect(texteDe(sans.message)).toBe('Prix du jour déjà gagnés');
    expect(coursesPayeesRestantes(f, T0 + 24 * HEURE)).toBe(COURSE.coursesPayeesParJour);
    expect(finirCourse(f, 3, T0 + 24 * HEURE).pieces).toBe(COURSE.recompenses[2]!.pieces);
  });

  it('le jour change à minuit de Zurich, heure d’hiver comme d’été', () => {
    const hiver = Date.UTC(2026, 11, 15, 23, 0, 0); // minuit à Zurich (UTC + 1)
    expect(jourCourse(hiver - 1)).toBe(jourCourse(hiver) - 1);
    const ete = Date.UTC(2026, 6, 15, 22, 0, 0); // minuit à Zurich (UTC + 2)
    expect(jourCourse(ete - 1)).toBe(jourCourse(ete) - 1);
    expect(jourCourse(ete + 23 * HEURE)).toBe(jourCourse(ete));
  });

  it('une horloge qui recule ne rend pas les prix du jour', () => {
    let f = creerFerme(T0);
    for (let k = 0; k < COURSE.coursesPayeesParJour; k++) f = finirCourse(f, 1, T0).ferme;
    const hier = T0 - 24 * HEURE;
    expect(coursesPayeesRestantes(f, hier)).toBe(0);
    expect(finirCourse(f, 1, hier).pieces).toBe(0);
  });

  it('place hors de 1 à 4 : erreur', () => {
    expect(() => finirCourse(creerFerme(T0), 0, T0)).toThrow();
    expect(() => finirCourse(creerFerme(T0), 2.5, T0)).toThrow();
  });

  it('action `finirCourse` : passe par agir, accepte par le protocole, sauvegarde relue', () => {
    expect(ActionSchema.safeParse({ type: 'finirCourse', place: 2 }).success).toBe(true);
    expect(ActionSchema.safeParse({ type: 'finirCourse', place: 5 }).success).toBe(false);
    const r = agir(creerFerme(T0), { type: 'finirCourse', place: 1 }, T0);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toContain(String(COURSE.recompenses[0]!.pieces));
    const relue = migrerFerme(JSON.parse(JSON.stringify(r.ferme)));
    expect(relue?.course).toEqual(r.ferme.course);
    expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
  });

  it('une ferme sans course (ancienne sauvegarde) se relit et a l’arche de départ', () => {
    const f = creerFerme(T0);
    const brute = JSON.parse(JSON.stringify(f));
    delete brute.course;
    delete brute.disposition.course;
    const relue = migrerFerme(brute);
    expect(relue).not.toBeNull();
    expect(relue!.course).toBeUndefined();
    expect(relue!.disposition.course).toBeDefined();
    expect(FermeSchema.safeParse(brute).success).toBe(true);
  });

  it('ancienne sauvegarde avec un objet sur la case de l’arche : l’objet reste, l’arche s’écarte', () => {
    const f = creerFerme(T0);
    const brute = JSON.parse(JSON.stringify(f));
    delete brute.disposition.course;
    const caseArche = f.disposition.course;
    brute.disposition.piquou = { i: caseArche.i, j: caseArche.j, rotation: 0 };
    const relue = migrerFerme(brute)!;
    expect(relue.disposition.piquou).toMatchObject({ i: caseArche.i, j: caseArche.j });
    expect(relue.disposition.course).not.toMatchObject({ i: caseArche.i, j: caseArche.j });
  });
});
