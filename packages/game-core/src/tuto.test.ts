/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  CACHE_CACHE,
  ETAPES_TUTO,
  ETAPES_TUTO_IDS,
  NIVEAUX,
  NOUVEAUTES,
  NOUVEAUTES_IDS,
  REPRODUCTION,
  TEXTES_TUTO,
  type IdNouveau,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import {
  ActionSchema,
  EtapeTutoSchema,
  FermeSchema,
  IdNouveauSchema,
} from '../../protocol/src/index';
import {
  agir,
  creerFerme,
  etapeTuto,
  etatTuto,
  etapeTutoEnAttente,
  migrerFerme,
  nouveautesAMontrer,
  nouveauVu,
  texteDe,
  type Action,
  type Cochon,
  type EtapeTutoEtat,
  type Ferme,
} from './index';

const SEC = 1_000;
const MIN = 60 * SEC;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
/** XP du début d'un niveau (NIVEAUX de packages/content). */
const xpDuNiveau = (n: number) => NIVEAUX.find((x) => x.niveau === n)!.xp;

/** Une ferme sans arrivée ni envie avant longtemps, au tuto donné. */
function calme(etape: EtapeTutoEtat = 'fini', vus: IdNouveau[] = []): Ferme {
  const f = creerFerme(T0);
  return {
    ...f,
    marche: {
      ...f.marche,
      prochaineArriveeLe: T0 + 1e4 * HEURE,
      prochaineEnvieLe: T0 + 1e4 * HEURE,
    },
    tuto: { etape, vus },
  };
}

let n = 0;
/** Un cochon d'Inde né à la ferme (adulte), parents fictifs. */
function ne(p: Partial<Cochon> = {}): Cochon {
  n += 1;
  return {
    id: `t-${n}`,
    nom: `Test${n}`,
    satiete: 50,
    hydratation: 50,
    bonheur: 50,
    dernierCalinLe: 0,
    type: 'americain',
    sexe: 'male',
    neLe: T0 - REPRODUCTION.adulteMinutes * MIN,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}

/** Joue une action une seconde après T0 (rien d'autre ne bouge sur une ferme calme). */
const jouer = (f: Ferme, action: Action) => agir(f, action, T0 + SEC);

/** Une ferme v6 sauvegardée par un ancien jeu : sans le champ `tuto`. */
function sansTuto(f: Ferme): unknown {
  const copie: Partial<Ferme> = JSON.parse(JSON.stringify(f));
  delete copie.tuto;
  return copie;
}

describe('tuto : ferme neuve et protocole', () => {
  it('une ferme neuve démarre à « bienvenue », aucune carte vue', () => {
    const f = creerFerme(T0);
    expect(f.tuto).toEqual({ etape: 'bienvenue', vus: [] });
    expect(etapeTuto(f)?.id).toBe('bienvenue');
    expect(etapeTuto(f)).toBe(ETAPES_TUTO[0]);
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });

  it('le protocole accepte une ferme sans `tuto` (ancienne) et refuse une étape inconnue', () => {
    const f = creerFerme(T0);
    expect(FermeSchema.safeParse(sansTuto(f)).success).toBe(true);
    expect(FermeSchema.safeParse({ ...f, tuto: { etape: 'dodo', vus: [] } }).success).toBe(false);
    expect(FermeSchema.safeParse({ ...f, tuto: { etape: 'fini', vus: ['zut'] } }).success).toBe(
      false,
    );
    expect(
      FermeSchema.safeParse({ ...f, tuto: { etape: 'fini', vus: ['envie', 'envie'] } }).success,
    ).toBe(false);
  });

  it('le protocole recopie les ids du contenu (étapes et cartes « Nouveau ! »)', () => {
    expect(EtapeTutoSchema.options).toEqual([...ETAPES_TUTO_IDS, 'propose', 'fini']);
    expect(IdNouveauSchema.options).toEqual([...NOUVEAUTES_IDS]);
  });

  it('le protocole accepte les 6 actions du tuto', () => {
    const actions: Action[] = [
      { type: 'tutoSuivant' },
      { type: 'tutoPasser' },
      { type: 'tutoRevoir' },
      { type: 'tutoAccepter' },
      { type: 'tutoRefuser' },
      { type: 'tutoVu', id: 'cacheCache' },
    ];
    for (const a of actions) expect(ActionSchema.safeParse(a).success).toBe(true);
    expect(ActionSchema.safeParse({ type: 'tutoVu', id: 'zut' }).success).toBe(false);
  });
});

describe('tuto : migration d’une ancienne ferme', () => {
  it('sans `tuto` : Piquou propose, les cartes déjà débloquées sont vues sauf le cache-cache', () => {
    const vieille = { ...calme(), xp: xpDuNiveau(10) };
    const f = migrerFerme(sansTuto(vieille))!;
    expect(f.tuto?.etape).toBe('propose');
    const vus = f.tuto!.vus;
    expect(vus).not.toContain('cacheCache');
    for (const id of ['course', 'cabane', 'construire', 'jardin', 'potager', 'verger', 'neige']) {
      expect(vus).toContain(id);
    }
    // Niveau 10 : la boîte aux lettres attend, la carte des copains est vue.
    expect(vus).toContain('copains');
    // Jamais eu d'envie ni de Pérou possible : ces cartes restent à voir.
    expect(vus).not.toContain('envie');
    expect(vus).not.toContain('perou');
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });

  it('niveau 1 : seule la course (arche toujours là) est marquée vue', () => {
    const f = migrerFerme(sansTuto(calme()))!;
    expect(f.tuto).toEqual({ etape: 'propose', vus: ['course'] });
  });

  it('une envie déjà proposée ou un voyage au Pérou comptent comme déjà vus', () => {
    const base = calme();
    const vieille: Ferme = {
      ...base,
      marche: { ...base.marche, envies: 2 },
      voyages: [
        { cochonId: 'x', nom: 'X', type: 'americain', parti: T0 - HEURE, carte: 'machu-picchu' },
      ],
    };
    const vus = migrerFerme(sansTuto(vieille))!.tuto!.vus;
    expect(vus).toContain('envie');
    expect(vus).toContain('perou');
  });

  it('propriété : la carte du cache-cache n’est jamais marquée vue par la migration', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 0, max: 20 }), (xp, e) => {
        const base = calme();
        const vieille = { ...base, xp, marche: { ...base.marche, envies: e } };
        const f = migrerFerme(sansTuto(vieille))!;
        return f.tuto!.etape === 'propose' && !f.tuto!.vus.includes('cacheCache');
      }),
    );
  });

  it('un `tuto` lisible est gardé ; abîmé : proposé ; ids inconnus et doublons oubliés', () => {
    const f = calme('nid', ['envie']);
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))!.tuto).toEqual({
      etape: 'nid',
      vus: ['envie'],
    });
    expect(migrerFerme({ ...f, tuto: { etape: 'dodo', vus: [] } })!.tuto!.etape).toBe('propose');
    expect(migrerFerme({ ...f, tuto: 'oui' })!.tuto!.etape).toBe('propose');
    expect(
      migrerFerme({ ...f, tuto: { etape: 'fini', vus: ['envie', 'zut', 'envie', 'course'] } })!
        .tuto,
    ).toEqual({ etape: 'fini', vus: ['envie', 'course'] });
  });
});

describe('tuto : premiers pas', () => {
  it('bouton, caméra : `tutoSuivant` avance ; pas sur une étape qui attend une action', () => {
    let f = calme('bienvenue');
    f = jouer(f, { type: 'tutoSuivant' }).ferme;
    expect(f.tuto?.etape).toBe('camera');
    const r = jouer(f, { type: 'tutoSuivant' });
    expect(r.ok).toBe(true);
    expect(r.ferme.tuto?.etape).toBe('nourrir');
    expect(texteDe(r.message)).toBe(ETAPES_TUTO.find((e) => e.id === 'nourrir')!.consigne);
    const refus = jouer(r.ferme, { type: 'tutoSuivant' });
    expect(refus.ok).toBe(false);
    expect(refus.ferme.tuto).toEqual(r.ferme.tuto);
  });

  it('les actions du jeu terminent leur étape, de « nourrir » jusqu’à « fini »', () => {
    let f: Ferme = {
      ...calme('nourrir'),
      cochons: calme().cochons.map((c) => ({ ...c, satiete: 50, hydratation: 50 })),
      pieces: 500,
    };
    f = jouer(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' }).ferme;
    expect(f.tuto?.etape).toBe('boire');
    f = jouer(f, { type: 'eau', cochonId: 'chocolat' }).ferme;
    expect(f.tuto?.etape).toBe('nettoyer');
    // Cabane déjà propre : l'étape compte quand même (contrat).
    const propre = jouer(f, { type: 'nettoyer' });
    expect(propre.ok).toBe(false);
    f = propre.ferme;
    expect(f.tuto?.etape).toBe('nid');
    f = jouer(f, { type: 'preparerNid', miniDefiReussi: true, graine: 7 }).ferme;
    expect(f.tuto?.etape).toBe('carnet');
    // Carnet : pas avant la première naissance.
    expect(etapeTutoEnAttente(f)).toBe(true);
    expect(jouer(f, { type: 'tutoSuivant' }).ok).toBe(false);
    f = { ...f, prochainId: 3, cochons: [...f.cochons, ne({ id: 'bebe-1' })] };
    expect(etapeTutoEnAttente(f)).toBe(false);
    f = jouer(f, { type: 'tutoSuivant' }).ferme;
    expect(f.tuto?.etape).toBe('villageois');
    // Personne à la barrière : le tuto attend gentiment.
    expect(etapeTutoEnAttente(f)).toBe(true);
    f = { ...f, villageois: [{ id: 'ines', arriveLe: T0, commande: { type: 'bebe' } }] };
    expect(etapeTutoEnAttente(f)).toBe(false);
    f = jouer(f, { type: 'servirVillageois', villageoisId: 'ines', cochonId: 'bebe-1' }).ferme;
    expect(f.tuto?.etape).toBe('achat');
    const achat = jouer(f, { type: 'acheter', achat: 'mangeoire' });
    expect(achat.ok).toBe(true);
    expect(achat.ferme.tuto?.etape).toBe('fini');
    expect(etapeTuto(achat.ferme)).toBeNull();
  });

  it('une action ratée ou d’une autre étape ne fait pas avancer (pas de saut)', () => {
    const f = calme('nourrir');
    // Popcorn n'a plus faim (départ à 80, seuil 95 : on le gave).
    const gave = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 50 })),
    };
    expect(etapeTutoEnAttente(gave)).toBe(true);
    const r = jouer(gave, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' });
    expect(r.ok).toBe(false);
    expect(r.ferme.tuto?.etape).toBe('nourrir');
    // Boire avant de manger : l'étape « boire » ne sera pas sautée plus tard.
    const eau = jouer(gave, { type: 'eau', cochonId: 'chocolat' });
    expect(eau.ok).toBe(true);
    expect(eau.ferme.tuto?.etape).toBe('nourrir');
  });

  it('une étape déjà faite par l’état se termine dès qu’on l’atteint (nid lancé, achat fait)', () => {
    const base = calme('nettoyer');
    const f: Ferme = {
      ...base,
      proprete: 10,
      nid: { etat: 'prepare', bonusMiniDefi: true, graine: 1 },
    };
    expect(jouer(f, { type: 'nettoyer' }).ferme.tuto?.etape).toBe('carnet');

    const g: Ferme = {
      ...calme('villageois'),
      achats: ['mangeoire'],
      villageois: [{ id: 'ines', arriveLe: T0, commande: { type: 'bebe' } }],
      cochons: [...base.cochons, ne({ id: 'b' })],
    };
    const r = jouer(g, { type: 'servirVillageois', villageoisId: 'ines', cochonId: 'b' });
    expect(r.ferme.tuto?.etape).toBe('fini');
  });

  it('mangeoire ou abreuvoir déjà achetés : nourrir et boire sont sautés (plus de Foin ni d’Eau)', () => {
    const avecMangeoire: Ferme = { ...calme('nourrir'), achats: ['mangeoire'] };
    expect(etatTuto(avecMangeoire).etape).toBe('boire');
    expect(etapeTuto(avecMangeoire)?.id).toBe('boire');
    const lesDeux: Ferme = { ...calme('nourrir'), achats: ['mangeoire', 'abreuvoir'] };
    expect(etapeTuto(lesDeux)?.id).toBe('nettoyer');
    const revu = jouer(lesDeux, { type: 'tutoRevoir' }).ferme;
    expect(jouer(revu, { type: 'tutoSuivant' }).ferme.tuto?.etape).toBe('camera');
    expect(etapeTuto({ ...revu, tuto: { etape: 'camera', vus: [] } })?.id).toBe('camera');
  });

  it('passer, revoir, accepter, refuser', () => {
    const f = { ...calme('nid', ['envie']), pieces: 42, quete: { index: 2, progres: 1 } };
    const passe = jouer(f, { type: 'tutoPasser' });
    expect(passe.ok).toBe(true);
    expect(passe.ferme.tuto).toEqual({ etape: 'fini', vus: ['envie'] });
    expect(texteDe(passe.message)).toBe(TEXTES_TUTO.passe);
    expect(jouer(passe.ferme, { type: 'tutoPasser' }).ok).toBe(false);

    const revu = jouer(passe.ferme, { type: 'tutoRevoir' });
    expect(revu.ok).toBe(true);
    expect(revu.ferme.tuto).toEqual({ etape: 'bienvenue', vus: ['envie'] });
    expect(revu.ferme.pieces).toBe(42);
    expect(revu.ferme.quete).toEqual({ index: 2, progres: 1 });

    const propose = calme('propose');
    expect(jouer(propose, { type: 'tutoSuivant' }).ok).toBe(false);
    expect(jouer(propose, { type: 'tutoAccepter' }).ferme.tuto?.etape).toBe('bienvenue');
    const non = jouer(propose, { type: 'tutoRefuser' });
    expect(non.ferme.tuto?.etape).toBe('fini');
    expect(texteDe(non.message)).toBe(TEXTES_TUTO.proposition.plusTard);
    expect(jouer(calme('nid'), { type: 'tutoAccepter' }).ok).toBe(false);
    expect(jouer(calme('nid'), { type: 'tutoRefuser' }).ok).toBe(false);
  });

  it('tutoVu : une seule fois par carte', () => {
    const r = jouer(calme(), { type: 'tutoVu', id: 'cacheCache' });
    expect(r.ok).toBe(true);
    expect(r.ferme.tuto?.vus).toEqual(['cacheCache']);
    expect(nouveauVu(r.ferme, 'cacheCache')).toBe(true);
    const encore = jouer(r.ferme, { type: 'tutoVu', id: 'cacheCache' });
    expect(encore.ok).toBe(false);
    expect(encore.ferme.tuto?.vus).toEqual(['cacheCache']);
  });

  it('propriété : le tuto ne donne ni pièces ni XP, son état reste valide', () => {
    const actionTuto: fc.Arbitrary<Action> = fc.oneof(
      fc.constant<Action>({ type: 'tutoSuivant' }),
      fc.constant<Action>({ type: 'tutoPasser' }),
      fc.constant<Action>({ type: 'tutoRevoir' }),
      fc.constant<Action>({ type: 'tutoAccepter' }),
      fc.constant<Action>({ type: 'tutoRefuser' }),
      fc.constantFrom(...NOUVEAUTES_IDS).map((id): Action => ({ type: 'tutoVu', id })),
    );
    const etapes = [...ETAPES_TUTO_IDS, 'propose', 'fini'] as const;
    fc.assert(
      fc.property(fc.constantFrom(...etapes), fc.array(actionTuto, { maxLength: 25 }), (e, as) => {
        let f = calme(e);
        for (const a of as) f = jouer(f, a).ferme;
        const vus = f.tuto!.vus;
        return (
          f.pieces === 0 &&
          f.xp === 0 &&
          new Set(vus).size === vus.length &&
          FermeSchema.safeParse(f).success
        );
      }),
    );
  });
});

describe('tuto : cartes « Nouveau ! »', () => {
  const ids = (f: Ferme, ctx?: Parameters<typeof nouveautesAMontrer>[1]) =>
    nouveautesAMontrer(f, ctx).map((c) => c.id);

  it('jamais pendant les premiers pas ni pendant la proposition', () => {
    expect(ids({ ...calme('nid'), xp: xpDuNiveau(10) })).toEqual([]);
    expect(ids({ ...calme('propose'), xp: xpDuNiveau(10) })).toEqual([]);
  });

  it('niveau 1 après le tuto : la course (l’arche est là dès le début)', () => {
    expect(ids(calme())).toEqual(['course']);
    expect(ids(calme('fini', ['course']))).toEqual([]);
  });

  it('dans l’ordre de NOUVEAUTES, sans celles déjà vues', () => {
    const f = { ...calme('fini', ['course', 'cabane']), xp: xpDuNiveau(12) };
    const attendu = NOUVEAUTES.map((c) => c.id).filter(
      (id) => !['course', 'cabane', 'envie', 'perou'].includes(id),
    );
    expect(ids(f)).toEqual(attendu);
  });

  it('cache-cache au niveau de déblocage lu dans le contenu', () => {
    const avant = { ...calme('fini', ['course']), xp: xpDuNiveau(CACHE_CACHE.niveauDeblocage) - 1 };
    expect(ids(avant)).toEqual([]);
    const apres = { ...avant, xp: xpDuNiveau(CACHE_CACHE.niveauDeblocage) };
    expect(ids(apres)).toEqual(['cacheCache']);
  });

  it('envie en cours, premier copain (contexte), Pérou possible', () => {
    const f = calme('fini', ['course']);
    const envie = {
      ...f,
      envie: { cochonId: 'popcorn', nourriture: 'foin' as const, debut: T0, fin: T0 + MIN },
    };
    expect(ids(envie)).toEqual(['envie']);
    // L'envie est finie à cette heure-là.
    expect(ids(envie, { maintenant: T0 + 2 * MIN })).toEqual([]);
    expect(ids(f, { amis: 1 })).toEqual(['copains']);
    expect(ids(f, { amis: 0 })).toEqual([]);
    // Cabane pleine avec un cochon d'Inde qui peut partir : le bouton Pérou apparaît.
    const pleine = {
      ...f,
      cochons: [
        ...f.cochons,
        ...Array.from({ length: REPRODUCTION.capaciteCabane - 2 }, () => ne()),
      ],
    };
    expect(ids(pleine)).toEqual(['perou']);
    // Seulement des héros : pas de bouton Pérou.
    expect(ids({ ...pleine, cochons: f.cochons }, {})).toEqual([]);
  });
});
