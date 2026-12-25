import { describe, expect, it } from 'vitest';
import { HYBRIDES_NEIGE, MONDES, NIVEAUX, TYPES, TYPES_HYBRIDES } from '@foliii/content';
import { agir, avancerFerme, creerFerme, type Ferme } from '@foliii/game-core';
import {
  bientotMonde,
  cadenasPage,
  groupesVerrouilles,
  pageObtenable,
  secretsRanges,
  secretsVisibles,
  indicePageCachee,
  lireVues,
  precisionPage,
  pagesEnOrdre,
  pagesNouvelles,
} from './carnet';
import { identiteCochon, origineCochon } from './MenuCochon';
import { obtenableMaintenant } from './neige';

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
    expect(indicePageCachee(type('braise'))).toContain('Mont Braise');
    expect(indicePageCachee(type('comete'))).toContain('Espace');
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
    expect(race).toBe('Héros');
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

/** Une ferme au niveau de la porte de glace (NIVEAUX : 1900 XP pour le niveau 10). */
const niveau10 = (): Ferme => ({ ...creerFerme(T0), xp: 1900 });

/*
 * Ces tests valent que `givre` et `poupi` aient `obtenable: false` ou `true` dans le contenu :
 * pour la Neige, c'est la porte de glace qui décide (obtenableMaintenant).
 */
describe('J2+ et J7 : cadenas des mondes', () => {
  it('les pages des mondes sont groupées par monde, Neige d’abord, avec leur cadenas', () => {
    const ferme = creerFerme(T0);
    const groupes = groupesVerrouilles(pagesEnOrdre(ferme), ferme);
    expect(groupes[0]?.origine).toBe('neige');
    expect(bientotMonde('volcan')).toBe('Monde Volcan, bientôt');
    const ids = groupes.flatMap((g) => g.pages.map((p) => p.type.id));
    expect(ids.sort()).toEqual(
      TYPES.filter((t) => !obtenableMaintenant(t, ferme))
        .map((t) => t.id)
        .sort(),
    );
    for (const g of groupes) for (const p of g.pages) expect(p.type.origine).toBe(g.origine);
  });

  it('porte fermée : Givre et Poupi sous le cadenas « Monde Neige, niveau 10 »', () => {
    const ferme = creerFerme(T0);
    expect(cadenasPage('neige')).toBe('Monde Neige, niveau 10');
    const neige = groupesVerrouilles(pagesEnOrdre(ferme), ferme).find((g) => g.origine === 'neige');
    expect(neige?.pages.map((p) => p.type.id).sort()).toEqual(
      ['givre', 'poupi', ...HYBRIDES_NEIGE.map((t) => t.id)].sort(),
    );
  });

  it('porte ouverte : Givre et Poupi sont des pages cachées ordinaires, avec leur indice', () => {
    const ferme = niveau10();
    const pages = pagesEnOrdre(ferme);
    const groupes = groupesVerrouilles(pages, ferme);
    expect(groupes.some((g) => g.origine === 'neige')).toBe(false);
    expect(groupes.length).toBeGreaterThan(0);
    const givre = pages.find((p) => p.type.id === 'givre')!;
    const poupi = pages.find((p) => p.type.id === 'poupi')!;
    expect(pageObtenable(givre, ferme)).toBe(true);
    expect(pageObtenable(poupi, ferme)).toBe(true);
    expect(indicePageCachee(givre.type)).toContain('Mont Givre');
    expect(indicePageCachee(poupi.type)).toContain('grotte');
    // Les mondes qui ont leur portail disent leur niveau.
    expect(cadenasPage('volcan')).toBe('Monde Volcan, niveau 12');
    expect(cadenasPage('jungle')).toBe('Monde Jungle, niveau 14');
    expect(cadenasPage('espace')).toBe('Monde Espace, niveau 16');
  });

  it('hybrides : secrets cachés porte fermée, puis « ??? + ??? », puis « Givre + ??? »', () => {
    const hybrides = (f: Ferme) =>
      secretsVisibles(f).filter((s) => s.recette.parents[0] === 'givre');
    expect(hybrides(creerFerme(T0))).toEqual([]);
    const ferme = niveau10();
    expect(hybrides(ferme)).toHaveLength(HYBRIDES_NEIGE.length);
    expect(hybrides(ferme)[0]!.parentsConnus).toEqual([false, false]);
    const avecGivre = {
      ...ferme,
      carnet: { ...ferme.carnet, types: { ...ferme.carnet.types, givre: 1 } },
    };
    expect(hybrides(avecGivre)[0]!.parentsConnus).toEqual([true, false]);
    const trouve = {
      ...avecGivre,
      carnet: { ...avecGivre.carnet, recettes: ['givre+americain'] },
    };
    expect(hybrides(trouve)[0]!.parentsConnus).toEqual([true, true]);
    expect(indicePageCachee(TYPES_HYBRIDES[0]!)).toContain('Neige');
  });

  it('chaque monde ouvert amène ses secrets ; un mélange attend ses deux mondes', () => {
    const secrets = (f: Ferme) =>
      secretsVisibles(f)
        .map((s) => TYPES.find((t) => t.id === s.recette.resultat)!)
        .filter((t) => t.mondes);
    const niveau = (xp: number) => ({ ...creerFerme(T0), xp });
    const volcan = NIVEAUX.find((n) => n.niveau === MONDES.volcan.niveauDeblocage)!.xp;
    const mondes = (f: Ferme) => new Set(secrets(f).flatMap((t) => t.mondes!));
    expect(mondes(niveau(volcan))).toEqual(new Set(['neige', 'volcan']));
    expect(secrets(niveau(volcan)).map((t) => t.id)).toContain('vapeur');
    expect(secrets(niveau(volcan)).map((t) => t.id)).not.toContain('aurore');
    expect(secrets(niveau(1_000_000))).toHaveLength(TYPES_HYBRIDES.length);
    // Les deux sauvages au carnet : le duo est écrit, reste à l'essayer.
    const f = niveau(1_000_000);
    const avec = {
      ...f,
      carnet: { ...f.carnet, types: { ...f.carnet.types, givre: 1, braise: 1 } },
    };
    const vapeur = secretsVisibles(avec).find((s) => s.recette.resultat === 'vapeur')!;
    expect(vapeur.parentsConnus).toEqual([true, true]);
    // À l'écran : une ligne « Givre + ??? » pour tout ce qu'on en ignore encore.
    const lignes = secretsRanges({
      ...avec,
      carnet: { ...avec.carnet, recettes: ['givre+americain'] },
    });
    expect(lignes[0]).toMatchObject({ decouverte: true, combien: 1 });
    expect(lignes.reduce((n, l) => n + l.combien, 0)).toBe(secretsVisibles(avec).length);
    const givre = lignes.find((l) => l.recette.parents[0] === 'givre' && !l.decouverte)!;
    // 8 races de la ferme, et les mélanges avec la Liane et la Comète (pas encore rencontrées).
    expect(givre.combien).toBe(8 + 2);
    expect(lignes.find((l) => l.recette.resultat === 'vapeur')?.combien).toBe(1);
    // Un sauvage connu est toujours écrit en premier : une seule ligne « Liane + ??? ».
    const liane = secretsRanges({ ...f, carnet: { ...f.carnet, types: { liane: 1 } } });
    expect(liane.map((l) => l.combien)).toContain(9 + 3);
    const type = (id: string) => TYPES.find((t) => t.id === id)!;
    expect(indicePageCachee(type('soleil'))).toContain('Volcan');
    expect(indicePageCachee(type('luciole'))).toMatch(/Jungle.*Espace/);
  });

  it('un Givre adopté au Mont Givre : « Adopté au Mont Givre » sur sa fiche', () => {
    expect(origineCochon({ adopteAu: 'neige' })).toBe('Adopté au Mont Givre');
    expect(origineCochon({})).toBeNull();
  });
});
