import { describe, expect, it } from 'vitest';
import {
  AVIS_MAX_CARACTERES,
  AVIS_PAR_JOUR,
  AvisSchema,
  CODES_ERREUR,
  CodeErreurSchema,
  CodeSecretSchema,
  CodeTemporaireSchema,
  ConflitSchema,
  CreerCompteReponseSchema,
  CreerCompteSchema,
  EnregistrerFermeReponseSchema,
  EnregistrerFermeSchema,
  EntrerReponseSchema,
  EntrerSchema,
  ErreurSchema,
  FERME_MAX_OCTETS,
  FermeServeurSchema,
  CreerInvitationSchema,
  InvitationCreeeSchema,
  InvitationSchema,
  JoueurSchema,
  ListeAvisSchema,
  ListeInvitationsSchema,
  MoiSchema,
  OkSchema,
  PseudoSchema,
  RafraichirReponseSchema,
  RafraichirSchema,
  SessionSchema,
  clePseudo,
} from './index';

const besoins = { satiete: 72.5, hydratation: 80, bonheur: 64.25, dernierCalinLe: 0 };
const heros = (id: string, sexe: 'male' | 'femelle') => ({
  id,
  nom: id,
  ...besoins,
  type: id,
  sexe,
  neLe: 1_000,
});
/** Une ferme v6 valide, minimale. */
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
    foin: { i: 6, j: 1 },
    gamelle: { i: 5, j: 2 },
    biberon: { i: 5, j: 0 },
    mangeoire: { i: 5, j: 1 },
    abreuvoir: { i: 5, j: 0 },
  },
};

const UUID = '5b0c3a8e-2f4d-4c1a-9e7b-1d2c3b4a5f60';
const session = { accessToken: 'a.b.c', refreshToken: 'r1', expireLe: 1_765_555_200_000 };
const joueur = { id: UUID, pseudo: 'Cactus-42', admin: false };
const quand = '2026-12-12T15:00:00.123456+00:00';

describe('constantes partagées', () => {
  it('a les limites du contrat J4', () => {
    expect(AVIS_MAX_CARACTERES).toBe(300);
    expect(AVIS_PAR_JOUR).toBe(5);
    expect(FERME_MAX_OCTETS).toBe(256 * 1024);
  });
});

describe('erreurs', () => {
  it('connaît exactement les codes du contrat', () => {
    expect([...CODES_ERREUR].sort()).toEqual(
      [
        'pseudoPris',
        'pseudoInvalide',
        'pseudoRefuse',
        'codeSecretCourt',
        'codeSecretFacile',
        'invitationInvalide',
        'identifiantsFaux',
        'nonConnecte',
        'fermeInvalide',
        'conflit',
        'tropDePseudos',
        'tropDAvis',
        'pasAdmin',
        'enPause',
        'placesPrises',
        'reseau',
        'interne',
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
        'partieInvalide',
        'plusDeGouter',
      ].sort(),
    );
    for (const code of CODES_ERREUR) {
      expect(ErreurSchema.parse({ erreur: code })).toEqual({ erreur: code });
    }
    expect(CodeErreurSchema.safeParse('boum').success).toBe(false);
    expect(ErreurSchema.safeParse({}).success).toBe(false);
  });

  it('un conflit porte la ferme et la révision du serveur', () => {
    const c = ConflitSchema.parse({ erreur: 'conflit', ferme, revision: 4 });
    expect(c.revision).toBe(4);
    expect(c.ferme.version).toBe(6);
    expect(ConflitSchema.safeParse({ erreur: 'interne', ferme, revision: 4 }).success).toBe(false);
    expect(ConflitSchema.safeParse({ erreur: 'conflit', ferme, revision: -1 }).success).toBe(false);
    expect(
      ConflitSchema.safeParse({ erreur: 'conflit', ferme: { version: 5 }, revision: 1 }).success,
    ).toBe(false);
  });
});

describe('PseudoSchema', () => {
  it('accepte lettres (accents compris), chiffres et tiret, et retire les espaces autour', () => {
    expect(PseudoSchema.parse('  Zoé-du-77 ')).toBe('Zoé-du-77');
    expect(PseudoSchema.parse('abc')).toBe('abc');
    expect(PseudoSchema.parse('a'.repeat(16))).toBe('a'.repeat(16));
    expect(PseudoSchema.parse('Çaça')).toBe('Çaça');
  });

  it('ramène un accent décomposé à sa forme composée', () => {
    const decompose = 'Zoé';
    expect(PseudoSchema.parse(decompose)).toBe('Zoé');
  });

  it('refuse trop court, trop long, espaces, symboles, émojis, autres alphabets', () => {
    for (const mauvais of [
      'ab',
      '  ab  ',
      'a'.repeat(17),
      'Zoé Lou',
      'zoé_lou',
      'zoé.lou',
      'a@b.c',
      'pig🐹s',
      'Ѕаша', // cyrillique : se confond avec du latin
      '',
    ]) {
      expect(PseudoSchema.safeParse(mauvais).success, mauvais).toBe(false);
    }
  });
});

describe('clePseudo', () => {
  it('met en minuscules et retire les accents', () => {
    expect(clePseudo('Zoé-du-77')).toBe('zoe-du-77');
    expect(clePseudo('ÇAÇA')).toBe('caca');
    expect(clePseudo('  Élodie ')).toBe('elodie');
    expect(clePseudo('Zoé')).toBe('zoe');
  });

  it('propriété : deux pseudos qui ne diffèrent que par la casse ou les accents ont la même clé', () => {
    const paires: [string, string][] = [
      ['Mélo', 'melo'],
      ['MÉLO', 'mélo'],
      ['Noël-3', 'noel-3'],
      ['ÅÄÖ', 'aao'],
      ['Ñandú', 'nandu'],
    ];
    for (const [a, b] of paires) expect(clePseudo(a)).toBe(clePseudo(b));
  });

  it('propriété : la clé est stable (idempotente) et ne contient ni majuscule ni accent', () => {
    for (const p of ['Zoé', 'ÀÉÎÕÜ', 'abc-123', 'Çédille', 'ÿ']) {
      const cle = clePseudo(p);
      expect(clePseudo(cle)).toBe(cle);
      expect(cle).toBe(cle.toLowerCase());
      expect(cle).toMatch(/^[a-z0-9-]*$/);
    }
  });
});

describe('CodeSecretSchema et InvitationSchema', () => {
  it('code secret : 6 à 64 caractères, gardé tel quel', () => {
    expect(CodeSecretSchema.parse(' abc12 ')).toBe(' abc12 ');
    expect(CodeSecretSchema.safeParse('abc12').success).toBe(false);
    expect(CodeSecretSchema.safeParse('x'.repeat(65)).success).toBe(false);
    expect(CodeSecretSchema.parse('x'.repeat(64))).toHaveLength(64);
  });

  it('invitation : espaces retirés, majuscules, 4 à 40', () => {
    expect(InvitationSchema.parse('  cactus-7k2p ')).toBe('CACTUS-7K2P');
    expect(InvitationSchema.safeParse(' ab ').success).toBe(false);
    expect(InvitationSchema.safeParse('A'.repeat(41)).success).toBe(false);
  });
});

describe('session et joueur', () => {
  it('valide une session et un joueur', () => {
    expect(SessionSchema.parse(session)).toEqual(session);
    expect(SessionSchema.safeParse({ ...session, accessToken: '' }).success).toBe(false);
    expect(JoueurSchema.parse(joueur)).toEqual(joueur);
    expect(JoueurSchema.safeParse({ ...joueur, id: 'pas-un-uuid' }).success).toBe(false);
  });
});

describe('créer un compte', () => {
  const base = { pseudo: ' Piquou ', codeSecret: 'secret1', invitation: 'abcd-ef' };

  it('normalise pseudo et invitation, ferme absente', () => {
    expect(CreerCompteSchema.parse(base)).toEqual({
      pseudo: 'Piquou',
      codeSecret: 'secret1',
      invitation: 'ABCD-EF',
    });
  });

  it('accepte une ferme de n’importe quelle version (migrée ensuite par le serveur)', () => {
    const ancienne = { version: 1, cochons: [] };
    expect(CreerCompteSchema.parse({ ...base, ferme: ancienne }).ferme).toEqual(ancienne);
    expect(CreerCompteSchema.parse({ ...base, ferme }).ferme).toEqual(ferme);
  });

  it('refuse une ferme qui n’est pas un objet', () => {
    for (const f of ['ferme', 3, [1, 2], null]) {
      expect(CreerCompteSchema.safeParse({ ...base, ferme: f }).success).toBe(false);
    }
  });

  it('refuse un pseudo, un code ou une invitation invalides', () => {
    expect(CreerCompteSchema.safeParse({ ...base, pseudo: 'a b' }).success).toBe(false);
    expect(CreerCompteSchema.safeParse({ ...base, codeSecret: '123' }).success).toBe(false);
    expect(CreerCompteSchema.safeParse({ ...base, invitation: '' }).success).toBe(false);
  });

  it('réponse : session, joueur, ferme v6 et révision', () => {
    const r = CreerCompteReponseSchema.parse({ session, joueur, ferme, revision: 1 });
    expect(r.joueur.pseudo).toBe('Cactus-42');
    expect(
      CreerCompteReponseSchema.safeParse({ session, joueur, ferme: null, revision: 1 }).success,
    ).toBe(false);
  });
});

describe('entrer, rafraîchir, moi', () => {
  it('entrer', () => {
    expect(EntrerSchema.parse({ pseudo: 'Zoé ', codeSecret: 'secret1' })).toEqual({
      pseudo: 'Zoé',
      codeSecret: 'secret1',
    });
    expect(EntrerSchema.safeParse({ pseudo: 'Zoé' }).success).toBe(false);
    expect(EntrerReponseSchema.parse({ session, joueur })).toEqual({ session, joueur });
  });

  it('rafraîchir', () => {
    expect(RafraichirSchema.parse({ refreshToken: 'r1' })).toEqual({ refreshToken: 'r1' });
    expect(RafraichirSchema.safeParse({ refreshToken: '' }).success).toBe(false);
    expect(RafraichirReponseSchema.parse({ session })).toEqual({ session });
  });

  it('moi', () => {
    expect(MoiSchema.parse({ joueur })).toEqual({ joueur });
  });
});

describe('ferme sur le serveur', () => {
  it('lecture : ferme ou null, révision entière ≥ 0', () => {
    expect(FermeServeurSchema.parse({ ferme: null, revision: 0 })).toEqual({
      ferme: null,
      revision: 0,
    });
    expect(FermeServeurSchema.parse({ ferme, revision: 3 }).revision).toBe(3);
    expect(FermeServeurSchema.safeParse({ ferme: null, revision: 1.5 }).success).toBe(false);
    expect(FermeServeurSchema.safeParse({ ferme: null, revision: -1 }).success).toBe(false);
  });

  it('enregistrement : ferme v6 obligatoire, réponse avec la nouvelle révision', () => {
    expect(EnregistrerFermeSchema.parse({ ferme, revision: 2 }).revision).toBe(2);
    expect(EnregistrerFermeSchema.safeParse({ ferme: null, revision: 2 }).success).toBe(false);
    expect(
      EnregistrerFermeSchema.safeParse({ ferme: { ...ferme, version: 4 }, revision: 2 }).success,
    ).toBe(false);
    expect(EnregistrerFermeReponseSchema.parse({ revision: 3 })).toEqual({ revision: 3 });
  });
});

describe('avis', () => {
  it('humeur obligatoire, texte nettoyé et facultatif', () => {
    expect(AvisSchema.parse({ humeur: 'adore', texte: '  Trop bien !  ' })).toEqual({
      humeur: 'adore',
      texte: 'Trop bien !',
    });
    expect(AvisSchema.parse({ humeur: 'bof', texte: '   ' }).texte).toBe('');
    expect(AvisSchema.parse({ humeur: 'bug' }).texte).toBe('');
    expect(
      AvisSchema.parse({ humeur: 'bug', texte: 'ça rame', ecran: 'boutique', version: 'abc123' }),
    ).toEqual({ humeur: 'bug', texte: 'ça rame', ecran: 'boutique', version: 'abc123' });
  });

  it('refuse une humeur inconnue ou un texte trop long', () => {
    expect(AvisSchema.safeParse({ humeur: 'super', texte: '' }).success).toBe(false);
    expect(AvisSchema.safeParse({ texte: 'coucou' }).success).toBe(false);
    expect(AvisSchema.parse({ humeur: 'adore', texte: 'a'.repeat(300) }).texte).toHaveLength(300);
    expect(AvisSchema.safeParse({ humeur: 'adore', texte: 'a'.repeat(301) }).success).toBe(false);
    expect(
      AvisSchema.safeParse({ humeur: 'adore', texte: '', ecran: 'x'.repeat(200) }).success,
    ).toBe(false);
  });

  it('réponse ok', () => {
    expect(OkSchema.parse({ ok: true })).toEqual({ ok: true });
    expect(OkSchema.safeParse({ ok: false }).success).toBe(false);
  });
});

describe('administration', () => {
  it('invitation créée et code temporaire', () => {
    const creee = { code: 'ABCD-1234', expireLe: quand };
    expect(InvitationCreeeSchema.parse(creee)).toEqual(creee);
    // Une page d'avant n'envoie pas de nom.
    expect(CreerInvitationSchema.parse({})).toEqual({
      nom: '',
      pieces: null,
      amis: [],
      groupe: null,
    });
    expect(CreerInvitationSchema.parse({ nom: ' Cousins ' })).toMatchObject({ nom: 'Cousins' });
    expect(CreerInvitationSchema.safeParse({ nom: 'x'.repeat(25) }).success).toBe(false);
    expect(CodeTemporaireSchema.parse({ codeTemporaire: 'tmp-123456' }).codeTemporaire).toBe(
      'tmp-123456',
    );
    expect(CodeTemporaireSchema.safeParse({ codeTemporaire: '123' }).success).toBe(false);
  });

  it('liste des invitations', () => {
    const libre = { id: UUID, apercu: 'ABCD', etat: 'libre', creeLe: quand, expireLe: quand };
    const utilisee = {
      id: 7,
      apercu: 'WXYZ',
      etat: 'utilisee',
      utiliseePar: 'Zoé',
      creeLe: quand,
      expireLe: null,
    };
    const l = ListeInvitationsSchema.parse({ invitations: [libre, utilisee] });
    expect(l.invitations).toHaveLength(2);
    expect(
      ListeInvitationsSchema.safeParse({ invitations: [{ ...libre, apercu: 'ABCDE' }] }).success,
    ).toBe(false);
    expect(
      ListeInvitationsSchema.safeParse({ invitations: [{ ...libre, etat: 'perdue' }] }).success,
    ).toBe(false);
    expect(
      ListeInvitationsSchema.safeParse({ invitations: [{ ...libre, creeLe: 'hier' }] }).success,
    ).toBe(false);
  });

  it('liste des avis', () => {
    const avis = {
      id: 12,
      pseudo: 'Zoé',
      humeur: 'bug',
      texte: 'Le nid clignote',
      ecran: null,
      version: 'abc',
      lu: false,
      fait: false,
      reponse: null,
      creeLe: quand,
    };
    expect(ListeAvisSchema.parse({ avis: [avis] }).avis[0]).toEqual(avis);
    expect(ListeAvisSchema.safeParse({ avis: [{ ...avis, lu: 'non' }] }).success).toBe(false);
  });
});
