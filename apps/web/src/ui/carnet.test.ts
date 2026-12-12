import { describe, expect, it } from 'vitest';
import { TYPES } from '@foliii/content';
import { agir, avancerFerme, creerFerme, type Ferme } from '@foliii/game-core';
import {
  bientotMonde,
  groupesVerrouilles,
  indicePageCachee,
  lireVues,
  precisionPage,
  pagesEnOrdre,
  pagesNouvelles,
} from './carnet';
import { identiteCochon } from './MenuCochon';

const T0 = 1_800_000_000_000;

/** Une ferme où le premier duo, venu au nid préparé, a eu sa première portée. */
function apresNaissance(): Ferme {
  const f = creerFerme(T0);
  const contente = {
    ...f,
    cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
  };
  const lancee = agir(
    contente,
    { type: 'preparerNid', miniDefiReussi: true, graine: 12 },
    T0,
  ).ferme;
  expect(lancee.nid.etat).toBe('occupe');
  return avancerFerme(lancee, T0 + 4 * 60_000);
}

describe('carnet', () => {
  it('une page par type : les pages obtenues d’abord (dorées en tête), les cachées ensuite', () => {
    const pages = pagesEnOrdre(creerFerme(T0));
    expect(pages).toHaveLength(TYPES.length);
    const dorees = pages.filter((p) => p.type.pageDoree).map((p) => p.type.id);
    expect(dorees).toEqual(['popcorn', 'chocolat']);
    expect(pages.slice(0, 2).map((p) => p.type.id)).toEqual(dorees);
    const premiereCachee = pages.findIndex((p) => !p.obtenu);
    expect(pages.slice(premiereCachee).every((p) => !p.obtenu)).toBe(true);
  });

  it('au départ, seules les pages de Popcorn et Chocolat sont obtenues', () => {
    const obtenues = pagesEnOrdre(creerFerme(T0)).filter((p) => p.obtenu);
    expect(obtenues.map((p) => p.type.id).sort()).toEqual(['chocolat', 'popcorn']);
  });

  it('« Nouveau ! » sur les pages obtenues pas encore vues, jamais sur une page cachée', () => {
    const f = apresNaissance();
    const vues = new Set(['popcorn', 'chocolat']);
    const nouvelles = pagesNouvelles(f, vues);
    expect(nouvelles.size).toBeGreaterThan(0);
    for (const id of nouvelles) expect((f.carnet.types[id] ?? 0) > 0).toBe(true);
    expect(nouvelles.has('popcorn')).toBe(false);
    expect(pagesNouvelles(f, new Set(Object.keys(f.carnet.types))).size).toBe(0);
  });

  it('précision pour le lecteur d’écran : la rareté, ou « Page cachée »', () => {
    const [americain] = pagesEnOrdre({
      ...creerFerme(T0),
      carnet: { types: { americain: 3 }, recettes: [] },
    });
    expect(precisionPage(americain!)).toBe(', Commun');
    const skinny = pagesEnOrdre(creerFerme(T0)).find((p) => p.type.id === 'skinny')!;
    expect(precisionPage(skinny)).toBe(', Page cachée (Rare)');
  });

  it('une page cachée dit où chercher : à la ferme ou dans un monde', () => {
    const type = (id: string) => TYPES.find((t) => t.id === id)!;
    expect(indicePageCachee(type('skinny'))).toMatch(/ferme/);
    expect(indicePageCachee(type('givre'))).toContain('Neige');
  });

  it('relit les pages vues, même abîmées', () => {
    expect(lireVues(null).size).toBe(0);
    expect(lireVues('{oups').size).toBe(0);
    expect([...lireVues('["popcorn", 3, "abyssin"]')]).toEqual(['popcorn', 'abyssin']);
  });
});

describe('fiche compacte', () => {
  it('Popcorn : mâle, héros de la ferme, sans mention de bébé', () => {
    const popcorn = creerFerme(T0).cochons.find((c) => c.id === 'popcorn')!;
    const { sexe, race, etat } = identiteCochon(popcorn, false, false);
    expect(sexe?.symbole).toBe('♂');
    expect(race).toBe('Héros de la ferme');
    expect(etat).toBeNull();
  });

  it('un bébé : sa race et « Bébé » ; un parent au nid : « Au nid douillet »', () => {
    const f = apresNaissance();
    const bebe = f.cochons.find((c) => c.parents)!;
    const id = identiteCochon(bebe, true, false);
    expect(id.race).toBe(TYPES.find((t) => t.id === bebe.type)?.nom);
    expect(id.etat).toBe('Bébé');
    const chocolat = f.cochons.find((c) => c.id === 'chocolat')!;
    expect(identiteCochon(chocolat, false, true).etat).toBe('Au nid douillet');
    expect(identiteCochon(chocolat, false, true).sexe?.symbole).toBe('♀');
  });
});

describe('J2+ : cadenas « Monde Neige, bientôt »', () => {
  it('les pages des mondes sont groupées par monde, Neige d’abord, avec leur cadenas', () => {
    const groupes = groupesVerrouilles(pagesEnOrdre(creerFerme(T0)));
    expect(groupes[0]?.origine).toBe('neige');
    expect(bientotMonde('neige')).toBe('Monde Neige, bientôt');
    const ids = groupes.flatMap((g) => g.pages.map((p) => p.type.id));
    expect(ids.sort()).toEqual(
      TYPES.filter((t) => !t.obtenable)
        .map((t) => t.id)
        .sort(),
    );
    for (const g of groupes) for (const p of g.pages) expect(p.type.origine).toBe(g.origine);
  });
});
