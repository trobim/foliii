import { describe, expect, it } from 'vitest';
import { CADEAUX_JOUR } from '@foliii/content/cadeauJour';
import { NIVEAUX_METAL, PartieMetalSchema, type PartieMetal } from '@foliii/protocol';
import {
  avancer,
  butAffiche,
  creerMonde,
  donnerMission,
  DUREE_FUSIL,
  finir,
  finirMission,
  fusionner,
  jourA,
  jourDe,
  mettreFusilDeCote,
  nouvellePartie,
  ouvrir,
  prendreCaisse,
  prochaineArme,
  recevoirCadeaux,
  reprendre,
  RIEN,
  type Monde,
} from './index';

const neuve = nouvellePartie('11111111-1111-4111-8111-111111111111', 'chocolat');
const gagne = (options: Partial<Monde> = {}): Monde => ({
  ...creerMonde('chocolat'),
  phase: 'gagne',
  score: 5000,
  ...options,
});
const avancee = ['potager', 'serre', 'grotte'].reduce<PartieMetal>(
  (p, n) => finir(p, n as (typeof NIVEAUX_METAL)[number], gagne()),
  neuve,
);
const jours = Array.from({ length: 40 }, (_, i) => jourA(Date.UTC(2026, 11, 26, 11) + i * 864e5));

describe('le cadeau du jour', () => {
  it('range une arme par cadeau, une seule fois, et la partie reste lisible', () => {
    const p = recevoirCadeaux(neuve, 2);
    expect(jourDe(p).caisses).toEqual([1, 2]);
    expect(recevoirCadeaux(p, 2)).toBe(p);
    expect(jourDe(recevoirCadeaux(neuve, 50)).caisses).toHaveLength(3);
    expect(PartieMetalSchema.parse(p)).toEqual(p);
    expect(PartieMetalSchema.parse(neuve)).toEqual(neuve);
  });

  it('met l’arme en main au départ, puis vide la caisse', () => {
    const p = recevoirCadeaux(neuve, 1);
    const { joueur } = ouvrir(p, 'potager', 1);
    expect(joueur.fusil).toBe(CADEAUX_JOUR[0]!.metal.fusil);
    expect(joueur.resteFusil).toBe(CADEAUX_JOUR[0]!.metal.secondes * 60);
    expect(prochaineArme(prendreCaisse(p))).toBeNull();
    expect(ouvrir(prendreCaisse(p), 'potager', 1).joueur.fusil).toBeNull();
  });

  it('l’arme de la caisse survit à une arme ramassée et à une chute', () => {
    const m = creerMonde('popcorn', { cadeau: { fusil: 'canon', secondes: 60 } });
    const j = m.joueur;
    mettreFusilDeCote(j);
    Object.assign(j, { fusil: 'pois', resteFusil: 1, dureeFusil: DUREE_FUSIL });
    expect(reprendre(m).joueur).toMatchObject({ fusil: 'canon', resteFusil: 3600 });
    avancer(m, RIEN);
    expect(j).toMatchObject({ fusil: 'canon', resteFusil: 3600, dureeFusil: 3600 });
    const ramassee = creerMonde('popcorn');
    Object.assign(ramassee.joueur, { fusil: 'pois', resteFusil: 100 });
    expect(reprendre(ramassee).joueur.fusil).toBeNull();
  });
});

describe('la mission du jour', () => {
  it('attend un premier niveau fini, puis reste la même toute la journée', () => {
    expect(donnerMission(neuve, jours[0]!)).toBe(neuve);
    const p = donnerMission(avancee, jours[0]!);
    expect(donnerMission(p, jours[0]!)).toBe(p);
    expect(PartieMetalSchema.parse(p)).toEqual(p);
  });

  it('change chaque jour et passe par tous les défis et tous les niveaux finis', () => {
    const missions = jours.map((j) => jourDe(donnerMission(avancee, j)).mission!);
    expect(new Set(missions.map((m) => m.defi)).size).toBe(4);
    expect(new Set(missions.map((m) => m.niveau))).toEqual(new Set(['potager', 'serre', 'grotte']));
    missions.slice(1).forEach((m, i) => expect(m.defi).not.toBe(missions[i]!.defi));
  });

  it('une victoire parfaite réussit chaque défi, une fois, et donne une arme', () => {
    for (const j of jours.slice(0, 4)) {
      const p = donnerMission(avancee, j);
      const { niveau } = jourDe(p).mission!;
      const bravo = gagne({ legumes: 99 });
      const q = finirMission(p, niveau, bravo);
      expect(jourDe(q)).toMatchObject({ reussies: 1, caisses: [1], mission: { faite: true } });
      expect(finirMission(q, niveau, bravo)).toBe(q);
      const ailleurs = NIVEAUX_METAL.find((n) => n !== niveau)!;
      expect(finirMission(p, ailleurs, bravo)).toBe(p);
      const rate = gagne({ chutes: 1, score: 10 });
      rate.joueur.vie = 1;
      expect(finirMission(p, niveau, rate)).toBe(p);
    }
  });

  it('le score à refaire suit la difficulté choisie', () => {
    const record = finir(neuve, 'potager', gagne({ difficulte: 'difficile', score: 15_000 }));
    const p = jours
      .map((j) => donnerMission(record, j))
      .find((q) => jourDe(q).mission!.defi === 'score')!;
    const mission = jourDe(p).mission!;
    expect(butAffiche({ ...p, difficulte: 'difficile' }, mission)).toBe(13_500);
    expect(butAffiche({ ...p, difficulte: 'moyen' }, mission)).toBe(9_000);
    const reussit = (difficulte: 'moyen' | 'difficile', score: number) =>
      jourDe(finirMission(p, 'potager', gagne({ difficulte, score }))).mission!.faite;
    expect(reussit('moyen', 9_000)).toBe(true);
    expect(reussit('difficile', 9_000)).toBe(false);
  });

  it('deux appareils : rien de gagné ne se perd', () => {
    const p = donnerMission(avancee, jours[0]!);
    const q = finirMission(p, jourDe(p).mission!.niveau, gagne({ legumes: 99 }));
    for (const f of [fusionner(p, q), fusionner(q, p)])
      expect(jourDe(f)).toMatchObject({ reussies: 1, caisses: [1], mission: { faite: true } });
    expect(fusionner(neuve, q).jour).toEqual(q.jour);
    // L'un réussit la mission, l'autre reçoit deux cadeaux : les trois armes sont là.
    const r = recevoirCadeaux(p, 2);
    for (const f of [fusionner(q, r), fusionner(r, q)])
      expect(jourDe(f)).toMatchObject({ cadeau: 2, reussies: 1, caisses: [1, 2, 1] });
    // Une arme déjà utilisée sur un appareil ne revient pas.
    for (const f of [fusionner(r, prendreCaisse(r)), fusionner(prendreCaisse(r), r)])
      expect(jourDe(f).caisses).toEqual([2]);
  });
});
