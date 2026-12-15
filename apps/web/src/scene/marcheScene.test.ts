import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  NIVEAUX,
  TERRAINS_AVANT_NIVEAU,
  VILLAGEOIS,
  type VillageoisId,
} from '@foliii/content';
import { creerFerme } from '@foliii/game-core';
import {
  NB_PLACES,
  marcheEnScene,
  synchroniserAffiches,
  terrainsEnScene,
  type Affiche,
  type VillageoisEnScene,
} from './marcheScene';
import { marcheDe } from './marchePlan';
import { poseJoie } from './CochonPromeneur';

const v = (id: VillageoisId): VillageoisEnScene => ({
  id,
  visuel: VILLAGEOIS.find((x) => x.id === id)!.visuel,
  icone: 'biberon',
});

describe('marcheEnScene', () => {
  it('ferme neuve : personne à la barrière, mangeoire pas encore payable, abreuvoir au cadenas', () => {
    const m = marcheEnScene(creerFerme(0));
    expect(m.villageois).toEqual([]);
    expect(m.emplacements.mangeoire).toBe('pasAssez');
    expect(m.emplacements.abreuvoir).toBe('niveau');
    expect(m.niveauCabane).toBe(1);
  });

  it('montre les villageois (avec la race demandée) et les achats faits', () => {
    const ferme = {
      ...creerFerme(0),
      achats: ['mangeoire' as const, 'cabane' as const],
      villageois: [
        {
          id: 'tao' as const,
          arriveLe: 0,
          commande: { type: 'type' as const, race: 'abyssin' as const },
        },
        { id: 'ines' as const, arriveLe: 0, commande: { type: 'bebe' as const } },
      ],
    };
    const m = marcheEnScene(ferme);
    expect(m.villageois.map((x) => [x.id, x.icone, x.race])).toEqual([
      ['tao', 'race', 'abyssin'],
      ['ines', 'biberon', undefined],
    ]);
    expect(m.emplacements.mangeoire).toBe('achete');
    expect(m.niveauCabane).toBe(2);
  });
});

describe('marcheEnScene : extensions (bandes achetées et terrains à acheter)', () => {
  const avecXp = (xp: number, pieces = 0) => ({ ...creerFerme(0), xp, pieces });

  it('donne les bandes achetées de chaque côté', () => {
    const f = creerFerme(0);
    expect(marcheEnScene(f).bandes).toEqual({ gauche: 0, arriere: 0, droite: 0, avant: 0 });
    const g = {
      ...f,
      achats: [...f.achats, 'enclos' as const],
      extensions: { enclos: { cote: 'arriere' as const } },
    };
    expect(marcheEnScene(g).bandes).toEqual({
      gauche: 0,
      arriere: 1,
      droite: 0,
      avant: 0,
      // Le vrai côté de chaque extension : la scène connaît le genre de chaque bande.
      extensions: { enclos: { cote: 'arriere' } },
    });
  });

  it('montre le terrain TERRAINS_AVANT_NIVEAU niveau avant celui de l’achat (cadenas), puis avec le prix', () => {
    const jardin = ACHATS.find((a) => a.id === 'enclos')!;
    const xpDe = (n: number) => NIVEAUX.find((x) => x.niveau === n)!.xp;
    // Trop tôt : rien.
    expect(terrainsEnScene(avecXp(xpDe(jardin.niveau - TERRAINS_AVANT_NIVEAU - 1)))).toBeNull();
    // TERRAINS_AVANT_NIVEAU niveau(x) avant : cadenas.
    expect(terrainsEnScene(avecXp(xpDe(jardin.niveau - TERRAINS_AVANT_NIVEAU)))).toMatchObject({
      achat: 'enclos',
      etat: 'niveau',
      niveau: jardin.niveau,
      // Un seul terrain à la fois : le premier côté libre.
      cotes: ['gauche'],
    });
    // Le bon niveau : pas assez de pièces, puis disponible.
    expect(terrainsEnScene(avecXp(xpDe(jardin.niveau), 0))?.etat).toBe('pasAssez');
    expect(terrainsEnScene(avecXp(xpDe(jardin.niveau), jardin.prix))).toMatchObject({
      etat: 'disponible',
      prix: jardin.prix,
    });
    expect(marcheEnScene(avecXp(xpDe(jardin.niveau), jardin.prix)).terrains?.etat).toBe(
      'disponible',
    );
  });

  it('après le jardin, le terrain du potager ; plus de terrain une fois les trois achetés', () => {
    const f = avecXp(10_000, 1_000);
    const g = {
      ...f,
      achats: [...f.achats, 'enclos' as const],
      extensions: { enclos: { cote: 'gauche' as const } },
    };
    expect(terrainsEnScene(g)).toMatchObject({ achat: 'potager', cotes: ['arriere'] });
    const h = {
      ...g,
      achats: [...g.achats, 'potager' as const, 'verger' as const],
      extensions: {
        ...g.extensions,
        potager: { cote: 'arriere' as const },
        verger: { cote: 'droite' as const },
      },
    };
    expect(terrainsEnScene(h)).toBeNull();
  });
});

describe('synchroniserAffiches', () => {
  let n = 0;
  const numero = () => ++n;

  it('au premier affichage, les villageois sont déjà là ; ensuite, ils arrivent', () => {
    const a = synchroniserAffiches([], [v('tao')], [], true, numero);
    expect(a.map((x) => [x.villageois.id, x.etat, x.place])).toEqual([['tao', 'present', 0]]);
    const b = synchroniserAffiches(a, [v('tao'), v('ines')], [], false, numero);
    expect(b.map((x) => [x.villageois.id, x.etat, x.place])).toEqual([
      ['tao', 'present', 0],
      ['ines', 'arrive', 1],
    ]);
  });

  it('ne change rien (même tableau) si rien ne change', () => {
    const a = synchroniserAffiches([], [v('tao')], [], true, numero);
    expect(synchroniserAffiches(a, [v('tao')], [], false, numero)).toBe(a);
  });

  it('un villageois servi part avec le cochon d’Inde confié ; sa place reste prise', () => {
    const a = synchroniserAffiches([], [v('tao'), v('ines'), v('marius')], [], true, numero);
    const depart = { cochonId: 'bebe-3', type: 'abyssin' as const, villageoisId: 'tao' as const };
    const b = synchroniserAffiches(
      a,
      [v('ines'), v('marius'), v('mamie-rose')],
      [depart],
      false,
      numero,
    );
    const tao = b.find((x) => x.villageois.id === 'tao')!;
    expect(tao.etat).toBe('part');
    expect(tao.cochon).toEqual(depart);
    // La nouvelle venue prend la place de secours (les 3 autres sont prises).
    const mamie = b.find((x) => x.villageois.id === 'mamie-rose')!;
    expect(mamie.place).toBe(3);
    expect(new Set(b.map((x) => x.place)).size).toBe(4);
    for (const t of [8, 10, 12, 14]) expect(NB_PLACES).toBe(marcheDe(t).placesVillageois.length);
  });

  it('un villageois pas servi repart seul (« À demain ! »), sa place se libère', () => {
    const a = synchroniserAffiches([], [v('tao')], [], true, numero);
    const b = synchroniserAffiches(a, [], [], false, numero);
    expect(b[0]).toMatchObject({ etat: 'part', cochon: null });
    const c = synchroniserAffiches(b, [v('ines')], [], false, numero);
    expect(c.find((x: Affiche) => x.villageois.id === 'ines')!.place).toBe(0);
  });

  it('le départ du cochon d’Inde peut arriver un rendu plus tard', () => {
    const a = synchroniserAffiches([], [v('tao')], [], true, numero);
    const b = synchroniserAffiches(a, [], [], false, numero);
    const depart = { cochonId: 'bebe-1', type: 'americain' as const, villageoisId: 'tao' as const };
    const c = synchroniserAffiches(b, [], [depart], false, numero);
    expect(c[0]!.cochon).toEqual(depart);
  });
});

describe('saut de joie (popcorning)', () => {
  it('trois petits bonds et un tour complet, posé avant et après, jamais NaN', () => {
    expect(poseJoie(-1)).toEqual({ hauteur: 0, tour: 0 });
    expect(poseJoie(1)).toEqual({ hauteur: 0, tour: 0 });
    expect(poseJoie(Number.NaN)).toEqual({ hauteur: 0, tour: 0 });
    let max = 0;
    for (let u = 0; u < 1; u += 0.01) {
      const p = poseJoie(u);
      expect(Number.isFinite(p.hauteur) && Number.isFinite(p.tour)).toBe(true);
      max = Math.max(max, p.hauteur);
    }
    expect(max).toBeGreaterThan(0.2);
    expect(poseJoie(0.99).tour).toBeCloseTo(Math.PI * 2);
  });
});
