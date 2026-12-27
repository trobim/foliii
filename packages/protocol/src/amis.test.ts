import { describe, expect, it } from 'vitest';
import { EMOJIS_AMIS } from '../../content/src/index';
import {
  CODES_ERREUR,
  CadeauReponseSchema,
  CadeauSchema,
  ClassementSchema,
  CochonCadeauSchema,
  CochonSchema,
  ContenuCadeauSchema,
  DemandeAmiSchema,
  EMOJIS_AMIS_PROTOCOLE,
  EmojiAmiSchema,
  EmojisLusSchema,
  EnvoyerEmojiSchema,
  ErreurSchema,
  FermeAmiSchema,
  IdJoueurSchema,
  ListeAmisSchema,
  NouvellesSchema,
  OffrirCadeauSchema,
  OuvrirCadeauSchema,
} from './index';

const UUID = '5f0c9a8e-3b1d-4c2a-9e7f-1a2b3c4d5e6f';
const UUID2 = '6a1d9b8e-3b1d-4c2a-9e7f-1a2b3c4d5e6f';
const QUAND = '2026-12-12T15:00:00.123+00:00';

const besoins = { satiete: 72.5, hydratation: 80, bonheur: 64.25, dernierCalinLe: 0 };
const heros = (id: string, sexe: 'male' | 'femelle') => ({
  id,
  nom: id,
  ...besoins,
  type: id,
  sexe,
  neLe: 1_000,
});
const ferme = {
  version: 6,
  creeLe: 1_000,
  majLe: 2_000,
  proprete: 100,
  champignons: 0,
  champignonsMajLe: 2_000,
  visites: 1,
  cochons: [heros('popcorn', 'male'), heros('chocolat', 'femelle')],
  carnet: { types: { popcorn: 1, chocolat: 1 }, recettes: [] },
  nid: { etat: 'vide' },
  prochainId: 1,
  voyages: [],
  pieces: 0,
  xp: 0,
  achats: [],
  villageois: [],
  envie: null,
  quete: { index: 0, progres: 0 },
  marche: { graine: 1, arrivees: 0, envies: 0, prochaineArriveeLe: 0, prochaineEnvieLe: 0 },
  disposition: {
    foin: { i: 6, j: 2, rotation: 0 },
    gamelle: { i: 5, j: 2, rotation: 0 },
    biberon: { i: 5, j: 0, rotation: 0 },
    mangeoire: { i: 5, j: 2, rotation: 0 },
    abreuvoir: { i: 5, j: 0, rotation: 0 },
  },
};

const bebe = {
  nom: 'Noisette',
  type: 'abyssin',
  sexe: 'femelle',
  ageMs: 300_000,
  satiete: 60,
  hydratation: 70.5,
  bonheur: 80,
};

describe('émojis', () => {
  it('les 6 émojis dessinés de content, dans le même ordre', () => {
    expect([...EMOJIS_AMIS_PROTOCOLE]).toEqual([...EMOJIS_AMIS]);
    for (const e of EMOJIS_AMIS) expect(EmojiAmiSchema.parse(e)).toBe(e);
    expect(EmojiAmiSchema.safeParse('😀').success).toBe(false);
    expect(EnvoyerEmojiSchema.parse({ emoji: 'coeur' })).toEqual({ emoji: 'coeur' });
    expect(EnvoyerEmojiSchema.safeParse({ emoji: 'coeur', texte: 'salut' }).success).toBe(false);
  });

  it('marquer lus : une liste d’ids bornée', () => {
    expect(EmojisLusSchema.parse({ ids: [1, 2, UUID] })).toEqual({ ids: [1, 2, UUID] });
    expect(EmojisLusSchema.safeParse({ ids: [] }).success).toBe(false);
    expect(
      EmojisLusSchema.safeParse({ ids: Array.from({ length: 101 }, (_, i) => i + 1) }).success,
    ).toBe(false);
  });
});

describe('cadeaux', () => {
  it('CochonCadeau strict : champs connus seulement, besoins bornés', () => {
    expect(CochonCadeauSchema.parse(bebe)).toEqual(bebe);
    expect(CochonCadeauSchema.parse({ ...bebe, nomDonne: true }).nomDonne).toBe(true);
    const mauvais = [
      { ...bebe, id: 'bebe-1' },
      { ...bebe, parents: ['a', 'b'] },
      { ...bebe, garde: true },
      { ...bebe, satiete: 101 },
      { ...bebe, bonheur: -1 },
      { ...bebe, hydratation: Number.NaN },
      { ...bebe, ageMs: -1 },
      { ...bebe, ageMs: 1.5 },
      { ...bebe, ageMs: 25 * 3600 * 1000 },
      { ...bebe, sexe: 'autre' },
      { ...bebe, nom: '' },
      { ...bebe, nom: 'Noi sette' },
      { ...bebe, nom: 'N'.repeat(25) },
      { ...bebe, type: 'Abyssin!' },
      { ...bebe, type: 'a'.repeat(33) },
    ];
    for (const m of mauvais) expect(CochonCadeauSchema.safeParse(m).success).toBe(false);
    const sansNom: Record<string, unknown> = { ...bebe };
    delete sansNom.nom;
    expect(CochonCadeauSchema.safeParse(sansNom).success).toBe(false);
  });

  it('Cadeau : un bébé ou un champignon, rien d’autre', () => {
    expect(CadeauSchema.parse({ type: 'cochon', cochon: bebe })).toEqual({
      type: 'cochon',
      cochon: bebe,
    });
    expect(CadeauSchema.parse({ type: 'champignon' })).toEqual({ type: 'champignon' });
    expect(CadeauSchema.safeParse({ type: 'champignon', n: 5 }).success).toBe(false);
    expect(CadeauSchema.safeParse({ type: 'pieces' }).success).toBe(false);
    expect(CadeauSchema.safeParse({ type: 'cochon' }).success).toBe(false);
  });

  it('offrir : contenu + révision', () => {
    const corps = { contenu: { type: 'cochon', cochonId: 'bebe-3' }, revision: 4 };
    expect(OffrirCadeauSchema.parse(corps)).toEqual(corps);
    expect(OffrirCadeauSchema.parse({ contenu: { type: 'champignon' }, revision: 0 })).toBeTruthy();
    expect(OffrirCadeauSchema.safeParse({ contenu: { type: 'champignon' } }).success).toBe(false);
    expect(ContenuCadeauSchema.safeParse({ type: 'cochon', cochonId: '' }).success).toBe(false);
    expect(
      ContenuCadeauSchema.safeParse({ type: 'cochon', cochonId: 'bebe-3', cochon: bebe }).success,
    ).toBe(false);
    expect(OuvrirCadeauSchema.parse({ revision: 2 })).toEqual({ revision: 2 });
    expect(OuvrirCadeauSchema.safeParse({ revision: -1 }).success).toBe(false);
    expect(CadeauReponseSchema.parse({ ferme, revision: 5 }).revision).toBe(5);
  });
});

describe('ferme et cochon d’Inde offert', () => {
  it('offertPar optionnel, 16 caractères au plus', () => {
    const recu = { ...heros('bebe-1', 'male'), type: 'abyssin', parents: ['ami:1:a', 'ami:1:b'] };
    expect(CochonSchema.parse({ ...recu, offertPar: 'Lulu' }).offertPar).toBe('Lulu');
    expect(CochonSchema.parse(recu).offertPar).toBeUndefined();
    expect(CochonSchema.safeParse({ ...recu, offertPar: '' }).success).toBe(false);
    expect(CochonSchema.safeParse({ ...recu, offertPar: 'L'.repeat(17) }).success).toBe(false);
    expect(
      FermeAmiSchema.safeParse({
        pseudo: 'Lulu',
        ferme: { ...ferme, cochons: [...ferme.cochons, { ...recu, offertPar: 'Zoé' }] },
      }).success,
    ).toBe(true);
  });
});

describe('amis', () => {
  it('liste, demandes, classement', () => {
    const liste = {
      amis: [{ id: UUID, pseudo: 'Lulu', avatar: 'dessin-rock', niveau: 3, carnet: 7 }],
      demandesRecues: [{ id: UUID2, pseudo: 'Zoé', avatar: 'dessin-rock' }],
      demandesEnvoyees: [],
      groupes: [{ id: 1, nom: 'Famille', amis: [UUID] }],
    };
    expect(ListeAmisSchema.parse(liste)).toEqual(liste);
    // Un serveur d'avant n'envoie pas les groupes.
    expect(ListeAmisSchema.parse({ ...liste, groupes: undefined }).groupes).toEqual([]);
    expect(
      ListeAmisSchema.safeParse({ ...liste, amis: [{ ...liste.amis[0], id: 'pas-un-uuid' }] })
        .success,
    ).toBe(false);
    expect(DemandeAmiSchema.parse({ pseudo: '  Lulu ' })).toEqual({ pseudo: 'Lulu' });
    expect(DemandeAmiSchema.safeParse({ pseudo: 'L' }).success).toBe(false);
    expect(IdJoueurSchema.safeParse(UUID).success).toBe(true);
    expect(IdJoueurSchema.safeParse('42').success).toBe(false);
    const classement = {
      lignes: [
        { pseudo: 'Lulu', avatar: 'dessin-rock', niveau: 3, xp: 120, carnet: 7, moi: false },
        { pseudo: 'Moi', avatar: 'dessin-rock', niveau: 1, xp: 0, carnet: 2, moi: true },
      ],
    };
    expect(ClassementSchema.parse(classement)).toEqual(classement);
    expect(
      ClassementSchema.safeParse({ lignes: [{ ...classement.lignes[0], xp: 1.5 }] }).success,
    ).toBe(false);
  });

  it('nouvelles de la boîte aux lettres', () => {
    const nouvelles = {
      cadeaux: [
        { id: 7, dePseudo: 'Lulu', cadeau: { type: 'cochon', cochon: bebe }, creeLe: QUAND },
        { id: UUID, dePseudo: 'Zoé', cadeau: { type: 'champignon' }, creeLe: QUAND },
      ],
      emojis: [{ id: 3, dePseudo: 'Lulu', emoji: 'bravo', creeLe: QUAND, lu: false }],
      demandes: 1,
      cadeauDuJourFait: false,
    };
    expect(NouvellesSchema.parse(nouvelles)).toEqual(nouvelles);
    expect(
      NouvellesSchema.safeParse({
        ...nouvelles,
        emojis: [{ id: 3, dePseudo: 'Lulu', emoji: 'licorne', creeLe: QUAND, lu: false }],
      }).success,
    ).toBe(false);
    expect(NouvellesSchema.safeParse({ ...nouvelles, demandes: -1 }).success).toBe(false);
  });

  it('nouveaux codes d’erreur du contrat J5', () => {
    for (const code of [
      'pasAmis',
      'dejaAmis',
      'joueurInconnu',
      'soiMeme',
      'tropDAmis',
      'tropDeDemandes',
      'cadeauDejaFait',
      'cadeauImpossible',
      'cabanePleine',
      'tropDEmojis',
    ]) {
      expect(CODES_ERREUR).toContain(code);
      expect(ErreurSchema.parse({ erreur: code })).toEqual({ erreur: code });
    }
  });
});
