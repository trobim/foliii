import { describe, expect, it } from 'vitest';
import { NOUVEAUTES } from '@foliii/content';
import type { Evenement } from '@foliii/game-core';
import {
  JOURNAL_MAX,
  ajouterAuJournal,
  cleJournal,
  ecrireJournal,
  entreesDesEvenements,
  iconeBulle,
  lireJournal,
  texteEntree,
  toutVu,
  type EntreeJournal,
} from './journal';
import { stockageEnMemoire } from './sauvegarde';

const FERME = 1_700_000_000_000;

describe('journal de Piquou', () => {
  it('ajoute en tête (le plus récent d’abord), pas vu, 20 entrées au plus', () => {
    let j: EntreeJournal[] = [];
    j = ajouterAuJournal(j, [{ genre: 'page', type: 'Abyssin' }], 1);
    j = ajouterAuJournal(
      j,
      [
        { genre: 'naissance', nom: 'Noisette', n: 1 },
        { genre: 'adoption', prenom: 'Inès', nom: 'Caramel', pieces: 30 },
      ],
      2,
    );
    expect(j.map((e) => e.genre)).toEqual(['adoption', 'naissance', 'page']);
    expect(j.every((e) => !e.vu)).toBe(true);
    for (let i = 0; i < 30; i++) j = ajouterAuJournal(j, [{ genre: 'page', type: `T${i}` }], 3 + i);
    expect(j).toHaveLength(JOURNAL_MAX);
    expect(j[0]).toMatchObject({ genre: 'page', type: 'T29' });
  });

  it('toutVu marque tout ; se relit par compte et par ferme', () => {
    const s = stockageEnMemoire();
    const j = ajouterAuJournal([], [{ genre: 'naissance', nom: 'Noisette', n: 1 }], 5);
    ecrireJournal(s, 'joueur-1', FERME, toutVu(j));
    expect(lireJournal(s, 'joueur-1', FERME)).toEqual([
      { genre: 'naissance', nom: 'Noisette', n: 1, quand: 5, vu: true },
    ]);
    // Une autre ferme (nouvelle partie) ou un autre compte repartent à vide.
    expect(lireJournal(s, 'joueur-1', FERME + 1)).toEqual([]);
    expect(lireJournal(s, 'joueur-2', FERME)).toEqual([]);
    expect(cleJournal(null)).toBe('foliii.journal.v1.local');
  });

  it('un journal abîmé ne casse rien : les entrées inconnues sont ignorées', () => {
    const s = stockageEnMemoire();
    s.setItem(cleJournal(null), '{pas du json');
    expect(lireJournal(s, null, FERME)).toEqual([]);
    s.setItem(
      cleJournal(null),
      JSON.stringify({
        ferme: FERME,
        entrees: [
          { genre: 'page', type: 'Abyssin', quand: 1, vu: false },
          { genre: 'inconnu', quand: 1, vu: false },
          { genre: 'nouveaute', id: 'pasUneCarte', quand: 1, vu: false },
        ],
      }),
    );
    expect(lireJournal(s, null, FERME)).toHaveLength(1);
  });

  it('naissances et pages du carnet viennent des annonces de game-core', () => {
    const evenements = [
      {
        type: 'naissance',
        parents: ['popcorn', 'chocolat'],
        bebes: ['bebe-1'],
        message: { groupe: 'reproduction', cle: 'naissanceUn', valeurs: { nom: 'Noisette' } },
      },
      {
        type: 'naissance',
        parents: ['popcorn', 'chocolat'],
        bebes: ['bebe-2', 'bebe-3'],
        message: { groupe: 'reproduction', cle: 'naissancePlusieurs', valeurs: { n: 2 } },
      },
      {
        type: 'nouvellePage',
        typeId: 'abyssin',
        message: { groupe: 'carnet', cle: 'nouvellePage', valeurs: { type: 'Abyssin' } },
      },
      { type: 'carnetComplet', message: { groupe: 'carnet', cle: 'complet', valeurs: {} } },
    ] as unknown as Evenement[];
    const entrees = entreesDesEvenements(evenements);
    expect(entrees).toEqual([
      { genre: 'naissance', nom: 'Noisette', n: 1 },
      { genre: 'naissance', nom: '', n: 2 },
      { genre: 'page', type: 'Abyssin' },
    ]);
    const textes = ajouterAuJournal([], entrees, 1).map(texteEntree);
    expect(textes).toEqual([
      'Nouvelle page : Abyssin',
      '2 bébés à la ferme !',
      'Bienvenue à Noisette !',
    ]);
    expect(
      texteEntree({
        genre: 'adoption',
        prenom: 'Inès',
        nom: 'Caramel',
        pieces: 30,
        quand: 1,
        vu: false,
      }),
    ).toBe('Inès a adopté Caramel');
    expect(texteEntree({ genre: 'nouveaute', id: 'course', quand: 1, vu: false })).toBe(
      NOUVEAUTES.find((c) => c.id === 'course')!.titre,
    );
  });
});

describe('bulle au-dessus de Piquou', () => {
  const bebe = ajouterAuJournal([], [{ genre: 'naissance', nom: 'Noisette', n: 1 }], 1);
  const guide = ajouterAuJournal([], [{ genre: 'nouveaute', id: 'course' }], 1);

  it('rien sans nouvelle', () => {
    expect(iconeBulle({ recompense: false, journal: [], nouveauteDue: false })).toBeNull();
    expect(
      iconeBulle({ recompense: false, journal: toutVu(bebe), nouveauteDue: false }),
    ).toBeNull();
  });

  it('priorité : étoile > bébé > livre', () => {
    const tout = [...bebe, ...guide];
    expect(iconeBulle({ recompense: true, journal: tout, nouveauteDue: true })).toBe('etoile');
    expect(iconeBulle({ recompense: false, journal: tout, nouveauteDue: true })).toBe('bebe');
    expect(iconeBulle({ recompense: false, journal: guide, nouveauteDue: false })).toBe('livre');
    expect(iconeBulle({ recompense: false, journal: [], nouveauteDue: true })).toBe('livre');
  });

  it('la carte ouverte efface le bébé et le livre, pas l’étoile', () => {
    const vu = toutVu([...bebe, ...guide]);
    expect(iconeBulle({ recompense: false, journal: vu, nouveauteDue: false })).toBeNull();
    expect(iconeBulle({ recompense: true, journal: vu, nouveauteDue: false })).toBe('etoile');
  });
});
