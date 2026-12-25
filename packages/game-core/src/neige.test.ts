/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  CHAMPIGNONS,
  GESTES,
  HEROS,
  HUMEURS_GIVRE,
  NEIGE,
  NIVEAUX,
  NOMS_GIVRE,
  SOINS,
  TEXTES_NEIGE,
  type GesteId,
  type HumeurGivreId,
  type NourritureId,
} from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  avancerFerme,
  calculerGeste,
  capaciteCabane,
  creerFerme,
  etatNeige,
  messageGivre,
  messageGrotte,
  messagePorte,
  migrerFerme,
  neigeDepart,
  peutServir,
  texteDe,
  type Action,
  type Cochon,
  type Ferme,
  type Resultat,
} from './index';
import { chancesBebe } from './naissances';

const SEC = 1_000;
const HEURE = 3_600 * SEC;
const T0 = 1_000 * HEURE;
const RECHARGE = NEIGE.adoptions.rechargeMs;
const XP_NEIGE = NIVEAUX.find((n) => n.niveau === NEIGE.niveauDeblocage)!.xp;

/** Une ferme au niveau de la porte de glace. */
function ouverte(t = T0): Ferme {
  // Cadeaux des niveaux 8 à 10 déjà donnés : les pièces ne comptent que la Neige.
  return { ...creerFerme(t), xp: XP_NEIGE, cadeauxNiveau: 10 };
}

/** Le 1er Givre de l'île, avec ce caractère (l'état est une valeur : on le règle à la main). */
function avecHumeur(f: Ferme, humeur: HumeurGivreId, confiance = 0): Ferme {
  const givre = f.neige.givre.map((g, i) =>
    i === 0 ? { ...g, humeur, confiance, dernierGeste: null } : g,
  );
  return { ...f, neige: { ...f.neige, givre } };
}

const premier = (f: Ferme) => f.neige.givre[0]!;

function geste(f: Ferme, cible: string, g: GesteId, nourriture?: NourritureId, t = T0): Resultat {
  const action: Action = {
    type: 'gesteNeige',
    cible,
    geste: g,
    ...(nourriture ? { nourriture } : {}),
  };
  return agir(f, action, t);
}

/** Remplit la jauge du 1er Givre (curieux : Parler +2, Offrir +1, alternés). */
function remplir(f: Ferme, t = T0): Resultat {
  let g = avecHumeur(f, 'curieux');
  const id = premier(g).id;
  let r: Resultat | null = null;
  const suite: [GesteId, NourritureId?][] = [
    ['parler'],
    ['offrir', 'legumes'],
    ['parler'],
    ['offrir', 'legumes'],
  ];
  for (const [x, n] of suite) {
    r = geste(g, id, x, n, t);
    g = r.ferme;
    if (!g.neige.givre.some((y) => y.id === id)) break;
  }
  return r!;
}

/** Ferme pleine : des copies de Popcorn jusqu'à la capacité. */
function pleine(f: Ferme): Ferme {
  const cochons: Cochon[] = [...f.cochons];
  for (let i = cochons.length; i < capaciteCabane(f); i++) {
    cochons.push({
      ...f.cochons[0]!,
      id: `bebe-${100 + i}`,
      nom: `Copain${i}`,
      parents: ['a', 'b'],
    });
  }
  return { ...f, cochons };
}

describe('Mont Givre : l’île et sa sauvegarde', () => {
  it('une ferme neuve a une île de 4 Givre, un stock plein et Poupi caché', () => {
    const f = creerFerme(T0);
    expect(f.neige.givre).toHaveLength(NEIGE.givreSurIle);
    expect(f.neige.adoptions).toBe(NEIGE.adoptions.stockDepart);
    expect(f.neige.givreAdoptes).toBe(0);
    expect(f.neige.poupi).toEqual({ retrouve: false, confiance: 0, dernierGeste: null });
    for (const g of f.neige.givre) {
      expect(HUMEURS_GIVRE).toContain(g.humeur);
      expect(NOMS_GIVRE).toContain(g.nom);
      expect(g.confiance).toBe(0);
      expect(g.dernierGeste).toBeNull();
    }
    expect(new Set(f.neige.givre.map((g) => g.id)).size).toBe(NEIGE.givreSurIle);
    expect(new Set(f.neige.givre.map((g) => g.nom)).size).toBe(NEIGE.givreSurIle);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('même graine, même île ; une autre ferme a d’autres Givre', () => {
    expect(neigeDepart(T0, T0)).toEqual(neigeDepart(T0, T0));
    expect(creerFerme(T0).neige).toEqual(creerFerme(T0).neige);
    const iles = new Set(
      Array.from({ length: 20 }, (_, i) =>
        JSON.stringify(neigeDepart(T0 + i * 7_919, T0).givre.map((g) => [g.humeur, g.nom, g.sexe])),
      ),
    );
    expect(iles.size).toBeGreaterThan(10);
  });

  it('les trois caractères sortent à peu près autant (tirage uniforme)', () => {
    const compte: Record<string, number> = {};
    for (let i = 0; i < 300; i++) {
      for (const g of neigeDepart(T0 + i * 104_729, T0).givre) {
        compte[g.humeur] = (compte[g.humeur] ?? 0) + 1;
      }
    }
    for (const h of HUMEURS_GIVRE) expect(compte[h]! / 1200).toBeGreaterThan(0.25);
  });

  it('une vieille sauvegarde v6 sans `neige` reçoit une île neuve, stock plein, Poupi caché', () => {
    const f = creerFerme(T0);
    const vieille = JSON.parse(JSON.stringify(f)) as Record<string, unknown>;
    delete vieille.neige;
    const lue = migrerFerme(vieille)!;
    expect(lue.neige).toEqual(neigeDepart(f.creeLe, f.majLe));
    expect(FermeSchema.parse(lue)).toEqual(lue);
  });

  it('une v5 (et donc v1 à v4) reçoit aussi une île neuve', () => {
    const f = creerFerme(T0);
    const v5 = { ...JSON.parse(JSON.stringify(f)), version: 5 } as Record<string, unknown>;
    for (const cle of ['neige', 'disposition', 'extensions', 'nidsEnPlus']) delete v5[cle];
    expect(migrerFerme(v5)!.neige).toEqual(neigeDepart(f.creeLe, f.majLe));
  });

  it('une sauvegarde avec son île la garde telle quelle (aller-retour JSON)', () => {
    const r = geste(avecHumeur(ouverte(), 'curieux'), premier(ouverte()).id, 'parler');
    const relue = migrerFerme(JSON.parse(JSON.stringify(r.ferme)))!;
    expect(relue.neige).toEqual(r.ferme.neige);
  });

  it('une île abîmée est réparée sans perdre ce qui est lisible', () => {
    const f = avecHumeur(ouverte(), 'timide', 3);
    const abimee = JSON.parse(JSON.stringify(f));
    abimee.neige.givre[1] = { id: 'x', humeur: 'grognon' };
    abimee.neige.adoptions = 99;
    abimee.neige.poupi = 'perdu';
    const lue = migrerFerme(abimee)!;
    expect(lue.neige.givre).toHaveLength(NEIGE.givreSurIle);
    expect(lue.neige.givre[0]).toEqual(premier(f));
    expect(lue.neige.adoptions).toBe(NEIGE.adoptions.stockMax);
    expect(lue.neige.poupi).toEqual({ retrouve: false, confiance: 0, dernierGeste: null });
    const ids = lue.neige.givre.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(FermeSchema.parse(lue)).toEqual(lue);
  });

  it('un Givre de l’île qui est aussi à la ferme est remplacé (jamais à deux endroits)', () => {
    const f = ouverte();
    const g = premier(f);
    const double = {
      ...f,
      cochons: [...f.cochons, { ...f.cochons[0]!, id: g.id, nom: g.nom, type: 'givre' as const }],
    };
    const lue = migrerFerme(JSON.parse(JSON.stringify(double)))!;
    expect(lue.neige.givre.some((x) => x.id === g.id)).toBe(false);
    expect(lue.neige.givre).toHaveLength(NEIGE.givreSurIle);
    expect(FermeSchema.safeParse(double).success).toBe(false);
  });

  it('Poupi déjà à la ferme : la sauvegarde le compte retrouvé', () => {
    const f = ouverte();
    const h = HEROS.find((x) => x.id === 'poupi')!;
    const avec = {
      ...f,
      cochons: [
        ...f.cochons,
        { ...f.cochons[0]!, id: 'poupi', nom: h.nom, type: 'poupi' as const },
      ],
    };
    expect(migrerFerme(JSON.parse(JSON.stringify(avec)))!.neige.poupi.retrouve).toBe(true);
  });
});

describe('la porte de glace (niveau 10)', () => {
  it('avant le niveau 10, toute action de la Neige est refusée gentiment, rien ne change', () => {
    const f = creerFerme(T0);
    const xp = NIVEAUX.find((n) => n.niveau === NEIGE.niveauDeblocage - 1)!.xp;
    for (const base of [f, { ...f, xp }]) {
      for (const action of [
        { type: 'gesteNeige', cible: premier(base).id, geste: 'parler' },
        { type: 'adopterNeige', cible: premier(base).id },
        { type: 'gesteNeige', cible: 'poupi', geste: 'attendre' },
      ] as Action[]) {
        const r = agir(base, action, T0);
        expect(r.ok).toBe(false);
        expect(r.ferme.neige).toEqual(base.neige);
        expect(r.message).toEqual({
          groupe: 'neige',
          cle: 'porte.verrouillee',
          valeurs: { n: NEIGE.niveauDeblocage },
        });
        expect(texteDe(r.message)).toBe(
          'La porte de glace s’ouvre au niveau 10. Encore un effort !',
        );
      }
    }
    expect(etatNeige(f, T0).ouvert).toBe(false);
    expect(messagePorte(f)).toEqual({
      groupe: 'neige',
      cle: 'porte.verrouillee',
      valeurs: { n: NEIGE.niveauDeblocage },
    });
  });

  it('au niveau 10 l’île est ouverte et la porte dit « En route »', () => {
    const f = ouverte();
    expect(etatNeige(f, T0).ouvert).toBe(true);
    expect(texteDe(messagePorte(f))).toBe(TEXTES_NEIGE.porte.depart);
  });
});

describe('un geste, dans l’ordre de la règle', () => {
  const cas: [HumeurGivreId, GesteId, number, string][] = [
    ['timide', 'parler', -1, 'recule'],
    ['timide', 'offrir', 1, 'aime'],
    ['timide', 'attendre', 2, 'adore'],
    ['curieux', 'parler', 2, 'adore'],
    ['curieux', 'offrir', 1, 'aime'],
    ['curieux', 'attendre', 0, 'bof'],
    ['gourmand', 'parler', 1, 'aime'],
    ['gourmand', 'offrir', 2, 'adore'],
    ['gourmand', 'attendre', 0, 'bof'],
  ];
  it.each(cas)('%s + %s : %i flocon(s), %s', (humeur, g, gain, resultat) => {
    const f = avecHumeur(ouverte(), humeur, 2);
    const r = geste(f, premier(f).id, g, g === 'offrir' ? 'legumes' : undefined);
    expect(r.ok).toBe(true);
    expect(r.neige).toMatchObject({ resultat, gain });
    expect(premier(r.ferme).confiance).toBe(2 + gain);
    expect(premier(r.ferme).dernierGeste).toBe(g);
    expect(r.message).toEqual({
      groupe: 'neige',
      cle: `reactions.${g}.${resultat}`,
      valeurs: { nom: 'Le Givre' },
    });
  });

  it('le même geste deux fois de suite ne donne rien (« déjà fait »)', () => {
    const f = avecHumeur(ouverte(), 'curieux');
    const id = premier(f).id;
    const a = geste(f, id, 'parler');
    const b = geste(a.ferme, id, 'parler');
    expect(b.neige).toMatchObject({ resultat: 'dejaFait', gain: 0 });
    expect(premier(b.ferme).confiance).toBe(2);
    expect(texteDe(b.message)).toBe('Le Givre connaît déjà ce tour. Essaie autre chose !');
    // Offrir compte comme Offrir, quelle que soit la nourriture.
    const c = geste(b.ferme, id, 'offrir', 'legumes');
    const d = geste(c.ferme, id, 'offrir', 'foin');
    expect(d.neige?.resultat).toBe('dejaFait');
  });

  it('une autre nourriture que les légumes donne un flocon de moins, jamais négatif', () => {
    const g = avecHumeur(ouverte(), 'gourmand');
    const r = geste(g, premier(g).id, 'offrir', 'foin');
    expect(r.neige).toMatchObject({ resultat: 'aime', gain: 1 });
    const t = avecHumeur(ouverte(), 'timide', 2);
    const s = geste(t, premier(t).id, 'offrir', 'granules');
    expect(s.neige).toMatchObject({ resultat: 'pasSonTruc', gain: 0 });
    expect(premier(s.ferme).confiance).toBe(2);
    expect(s.message.cle).toBe('reactions.pasSonTruc');
  });

  it('le champignon donne +3, consomme un champignon, même après un Offrir', () => {
    const f = avecHumeur(ouverte(), 'timide');
    const id = premier(f).id;
    const a = geste(f, id, 'offrir', 'legumes');
    const b = geste(a.ferme, id, 'offrir', 'champignons-exotiques');
    expect(b.neige).toMatchObject({ resultat: 'champignon', gain: 3 });
    expect(premier(b.ferme).confiance).toBe(4);
    expect(b.ferme.champignons).toBe(CHAMPIGNONS.stockDepart - 1);
    expect(premier(b.ferme).dernierGeste).toBe('offrir');
  });

  it('sans champignon en stock : refus, rien ne bouge', () => {
    const f = { ...avecHumeur(ouverte(), 'timide'), champignons: 0 };
    const r = geste(f, premier(f).id, 'offrir', 'champignons-exotiques');
    expect(r.ok).toBe(false);
    expect(r.ferme.neige).toEqual(f.neige);
    expect(r.message).toMatchObject({ groupe: 'reactions', cle: 'plusDeChampignons' });
  });

  it('la confiance ne descend jamais sous 0', () => {
    const f = avecHumeur(ouverte(), 'timide', 0);
    const r = geste(f, premier(f).id, 'parler');
    expect(r.neige?.resultat).toBe('recule');
    expect(premier(r.ferme).confiance).toBe(0);
  });

  it('Offrir sans nourriture : erreur ; un Givre déjà parti : refus gentil', () => {
    const f = ouverte();
    expect(() => geste(f, premier(f).id, 'offrir')).toThrow();
    const r = agir(f, { type: 'gesteNeige', cible: 'givre-999', geste: 'parler' }, T0);
    expect(r.ok).toBe(false);
    expect(r.message).toMatchObject({ groupe: 'neige', cle: 'reactions.parti' });
    expect(r.ferme.neige).toEqual(f.neige);
  });

  it('la confiance ne fond pas avec le temps (8 h jeu fermé)', () => {
    const f = avecHumeur(ouverte(), 'curieux', 3);
    const g = avancerFerme(f, T0 + 8 * HEURE);
    expect(premier(g).confiance).toBe(3);
    expect(etatNeige(g, T0 + 8 * HEURE).givre[0]!.confiance).toBe(3);
  });

  it('calculerGeste suit la table de NEIGE (fonction pure)', () => {
    const cible = { gains: NEIGE.poupi.gains, preferee: 'foin' as NourritureId };
    expect(calculerGeste(cible, 'offrir', 'foin', null)).toEqual({ gain: 2, resultat: 'adore' });
    expect(calculerGeste(cible, 'parler', undefined, null)).toEqual({ gain: 1, resultat: 'aime' });
    expect(calculerGeste(cible, 'parler', undefined, 'parler')).toEqual({
      gain: 0,
      resultat: 'dejaFait',
    });
  });
});

describe('l’adoption d’un Givre', () => {
  it('jauge pleine + place + adoption : il rejoint la ferme, +25 XP, stock −1, remplacé', () => {
    const f = ouverte();
    const avant = avecHumeur(f, 'curieux');
    const sauvage = premier(avant);
    const r = remplir(f);
    expect(r.ok).toBe(true);
    const c = r.ferme.cochons.find((x) => x.id === sauvage.id)!;
    expect(c).toMatchObject({
      id: sauvage.id,
      nom: sauvage.nom,
      type: 'givre',
      sexe: sauvage.sexe,
      satiete: SOINS.depart,
      hydratation: SOINS.depart,
      bonheur: SOINS.depart,
      adopteAu: 'neige',
      neLe: T0,
    });
    expect(c.parents).toBeUndefined();
    expect(r.cochonId).toBe(sauvage.id);
    expect(r.neige?.adopte).toBe(sauvage.id);
    expect(r.ferme.xp).toBe(f.xp + NEIGE.recompenses.givre.xp);
    expect(r.ferme.pieces).toBe(f.pieces + NEIGE.recompenses.givre.pieces);
    expect(r.ferme.neige.adoptions).toBe(NEIGE.adoptions.stockDepart - 1);
    expect(r.ferme.neige.givreAdoptes).toBe(1);
    expect(r.ferme.neige.givre).toHaveLength(NEIGE.givreSurIle);
    expect(r.ferme.neige.givre.some((g) => g.id === sauvage.id)).toBe(false);
    expect(r.ferme.neige.givre[0]!.confiance).toBe(0);
    expect(r.ferme.carnet.types.givre).toBe(1);
    expect(r.evenements).toContainEqual(
      expect.objectContaining({ type: 'nouvellePage', typeId: 'givre' }),
    );
    expect(r.message.suite).toEqual({
      groupe: 'neige',
      cle: 'adoption.reussie',
      valeurs: { nom: sauvage.nom },
    });
    expect(FermeSchema.parse(r.ferme)).toEqual(r.ferme);
  });

  it('un Givre adopté peut être confié à un villageois ou partir au Pérou, pas un héros', () => {
    const r = remplir(ouverte());
    const id = r.cochonId!;
    expect(peutServir(r.ferme, id)).toEqual({ ok: true });
    const p = agir(r.ferme, { type: 'perou', cochonId: id }, T0 + SEC);
    expect(p.ok).toBe(true);
    const n = agir(r.ferme, { type: 'nommer', cochonId: id, nom: 'Flocon' }, T0 + SEC);
    expect(n.ok).toBe(true);
  });

  it('ferme pleine : il attend sur l’île, jauge pleine, puis vient au premier toucher', () => {
    const f = pleine(ouverte());
    const r = remplir(f);
    const g = premier(r.ferme);
    expect(g.confiance).toBe(NEIGE.flocons);
    expect(r.ferme.cochons).toHaveLength(f.cochons.length);
    expect(r.ferme.neige.adoptions).toBe(NEIGE.adoptions.stockDepart);
    expect(r.neige?.attente).toBe('fermePleine');
    expect(r.message.suite).toEqual({ groupe: 'neige', cle: 'adoption.fermePleine', valeurs: {} });
    expect(etatNeige(r.ferme, T0).givre[0]!.attente).toBe('fermePleine');
    const refus = agir(r.ferme, { type: 'adopterNeige', cible: g.id }, T0 + SEC);
    expect(refus.ok).toBe(false);
    expect(refus.message.cle).toBe('adoption.fermePleine');
    // Une place se libère (un copain part au Pérou) : il vient au premier toucher.
    const libre = { ...r.ferme, cochons: r.ferme.cochons.slice(0, -1) };
    expect(etatNeige(libre, T0).givre[0]!.attente).toBe('pret');
    expect(texteDe(messageGivre(libre, g.id, T0)!)).toBe(TEXTES_NEIGE.adoption.pret);
    const ok = agir(libre, { type: 'adopterNeige', cible: g.id }, T0 + SEC);
    expect(ok.ok).toBe(true);
    expect(ok.ferme.cochons.some((c) => c.id === g.id)).toBe(true);
  });

  it('un geste sur un Givre prêt qui attend ne lui fait pas perdre de flocon', () => {
    const r = remplir(pleine(ouverte()));
    const g = premier(r.ferme);
    const s = geste(
      {
        ...r.ferme,
        neige: {
          ...r.ferme.neige,
          givre: [{ ...g, humeur: 'timide', dernierGeste: null }, ...r.ferme.neige.givre.slice(1)],
        },
      },
      g.id,
      'parler',
    );
    expect(premier(s.ferme).confiance).toBe(NEIGE.flocons);
  });

  it('stock vide : il attend, « viendra dans N h » arrondi au-dessus, puis la recharge', () => {
    const f = ouverte();
    const vide = { ...f, neige: { ...f.neige, adoptions: 0, adoptionsMajLe: T0 - 2.5 * HEURE } };
    const r = remplir(vide);
    expect(r.neige?.attente).toBe('plusAujourdhui');
    const heures = Math.ceil((RECHARGE - 2.5 * HEURE) / HEURE);
    expect(r.message.suite).toEqual({
      groupe: 'neige',
      cle: 'adoption.plusAujourdhui',
      valeurs: { n: heures },
    });
    expect(texteDe(r.message.suite!)).toBe(
      `Les Givre voyagent doucement. Celui-ci viendra dans ${heures} h.`,
    );
    // Moins d'une heure : « très vite ».
    const bientot = T0 + RECHARGE - 2.5 * HEURE - 10 * 60 * SEC;
    const m = messageGivre(r.ferme, premier(r.ferme).id, bientot)!;
    expect(m.cle).toBe('adoption.plusAujourdhuiBientot');
    // La recharge arrive : il vient au toucher.
    const plus = T0 + RECHARGE;
    const ok = agir(r.ferme, { type: 'adopterNeige', cible: premier(r.ferme).id }, plus);
    expect(ok.ok).toBe(true);
    expect(ok.ferme.neige.adoptions).toBe(0);
  });

  it('adopter un Givre pas encore prêt : refus gentil avec l’indice de son caractère', () => {
    const f = avecHumeur(ouverte(), 'gourmand', 2);
    const r = agir(f, { type: 'adopterNeige', cible: premier(f).id }, T0);
    expect(r.ok).toBe(false);
    expect(r.message).toEqual({ groupe: 'neige', cle: 'humeurs.gourmand', valeurs: {} });
    expect(messageGivre(f, premier(f).id, T0)).toEqual(r.message);
  });

  it('on peut toujours faire des gestes, même sans adoption disponible', () => {
    const f = avecHumeur(ouverte(), 'curieux');
    const vide = { ...f, neige: { ...f.neige, adoptions: 0, adoptionsMajLe: T0 } };
    expect(geste(vide, premier(vide).id, 'parler').ok).toBe(true);
  });
});

describe('le stock d’adoptions', () => {
  it('part à 2, ne dépasse jamais 2 et regagne 1 toutes les 12 h, même jeu fermé', () => {
    const f = ouverte();
    const a = remplir(f).ferme;
    const b = remplir(a).ferme;
    expect(b.neige.adoptions).toBe(0);
    expect(etatNeige(b, T0).adoptions.prochaineLe).toBe(T0 + RECHARGE);
    const c = avancerFerme(b, T0 + RECHARGE - 1);
    expect(c.neige.adoptions).toBe(0);
    const d = avancerFerme(b, T0 + RECHARGE);
    expect(d.neige.adoptions).toBe(1);
    const e = avancerFerme(b, T0 + 10 * RECHARGE);
    expect(e.neige.adoptions).toBe(NEIGE.adoptions.stockMax);
    expect(etatNeige(e, T0 + 10 * RECHARGE).adoptions.prochaineLe).toBeNull();
  });

  it('une horloge qui recule ne donne ni ne retire rien', () => {
    const f = ouverte();
    const b = remplir(remplir(f).ferme).ferme;
    const g = avancerFerme(b, T0 - 100 * HEURE);
    expect(g.neige.adoptions).toBe(0);
    expect(avancerFerme(g, T0 + RECHARGE).neige.adoptions).toBe(1);
  });
});

describe('Poupi, dans la grotte de glace', () => {
  it('la grotte est fermée tant que moins de 2 Givre sont adoptés', () => {
    const f = ouverte();
    expect(etatNeige(f, T0).poupi).toMatchObject({ etat: 'cache', givreManquants: 2 });
    const m = messageGrotte(f);
    expect(m.cle).toBe('poupi.grotteFermee');
    expect(m.suite).toEqual({ groupe: 'neige', cle: 'poupi.indiceGivre', valeurs: { n: 2 } });
    const r = geste(f, 'poupi', 'parler');
    expect(r.ok).toBe(false);
    expect(r.message.cle).toBe('poupi.grotteFermee');
    expect(r.ferme.neige).toEqual(f.neige);
  });

  it('au 2e Givre, le mur fond (annonce dans le message d’adoption)', () => {
    const a = remplir(ouverte());
    expect(a.message.suite?.suite).toBeUndefined();
    const b = remplir(a.ferme);
    expect(b.message.suite?.suite).toEqual({
      groupe: 'neige',
      cle: 'poupi.grotteOuverte',
      valeurs: {},
    });
    expect(etatNeige(b.ferme, T0).poupi.etat).toBe('grotteOuverte');
    const m = messageGrotte(b.ferme);
    expect(m.cle).toBe('poupi.apparait');
    expect(m.suite?.cle).toBe('poupi.indiceGlissade');
  });

  /** Ferme avec la grotte ouverte. */
  const grotteOuverte = () => {
    const f = ouverte();
    return { ...f, neige: { ...f.neige, givreAdoptes: NEIGE.poupi.givreAvant } };
  };

  it('jauge de 7, foin +2, autre nourriture +1, jamais de recul ; retrouvé une seule fois', () => {
    let f: Ferme = grotteOuverte();
    const r1 = geste(f, 'poupi', 'offrir', 'foin');
    expect(r1.neige).toMatchObject({ resultat: 'adore', gain: 2 });
    expect(r1.message.valeurs).toEqual({ nom: 'Poupi' });
    const r2 = geste(r1.ferme, 'poupi', 'parler');
    expect(r2.neige).toMatchObject({ resultat: 'aime', gain: 1 });
    const r3 = geste(r2.ferme, 'poupi', 'offrir', 'granules');
    expect(r3.neige).toMatchObject({ resultat: 'aime', gain: 1 });
    const r4 = geste(r3.ferme, 'poupi', 'attendre');
    const r5 = geste(r4.ferme, 'poupi', 'offrir', 'foin');
    expect(r5.ferme.neige.poupi.confiance).toBe(NEIGE.poupi.flocons);
    expect(r5.ok).toBe(true);
    f = r5.ferme;
    const poupi = f.cochons.find((c) => c.id === 'poupi')!;
    expect(poupi).toMatchObject({ type: 'poupi', nom: 'Poupi', sexe: 'male' });
    expect(poupi.parents).toBeUndefined();
    expect(poupi.adopteAu).toBeUndefined();
    expect(f.neige.poupi.retrouve).toBe(true);
    expect(f.neige.adoptions).toBe(NEIGE.adoptions.stockDepart);
    expect(f.xp).toBe(XP_NEIGE + NEIGE.recompenses.poupi.xp);
    expect(f.pieces).toBe(NEIGE.recompenses.poupi.pieces);
    expect(f.carnet.types.poupi).toBe(1);
    expect(r5.message.suite).toEqual({
      groupe: 'neige',
      cle: 'poupi.retrouve',
      valeurs: {},
    });
    expect(peutServir(f, 'poupi').ok).toBe(false);
    expect(etatNeige(f, T0).poupi.etat).toBe('retrouve');
    expect(messageGrotte(f).cle).toBe('poupi.grotteVide');
    // Plus jamais.
    for (const a of [
      { type: 'gesteNeige', cible: 'poupi', geste: 'parler' },
      { type: 'adopterNeige', cible: 'poupi' },
    ] as Action[]) {
      const r = agir(f, a, T0 + SEC);
      expect(r.ok).toBe(false);
      expect(r.message.cle).toBe('poupi.grotteVide');
      expect(r.ferme.cochons.filter((c) => c.type === 'poupi')).toHaveLength(1);
    }
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('ferme pleine : Poupi attend dans la grotte, jauge pleine, puis vient au toucher', () => {
    const f = pleine(grotteOuverte());
    const plein = { ...f, neige: { ...f.neige, poupi: { ...f.neige.poupi, confiance: 6 } } };
    const r = geste(plein, 'poupi', 'parler');
    expect(r.ferme.neige.poupi).toMatchObject({ confiance: 7, retrouve: false });
    expect(r.message.suite).toEqual({ groupe: 'neige', cle: 'poupi.fermePleine', valeurs: {} });
    const libre = { ...r.ferme, cochons: r.ferme.cochons.slice(0, -1) };
    const ok = agir(libre, { type: 'adopterNeige', cible: 'poupi' }, T0);
    expect(ok.ok).toBe(true);
    expect(ok.ferme.neige.poupi.retrouve).toBe(true);
  });

  it('le champignon marche aussi sur Poupi', () => {
    const r = geste(grotteOuverte(), 'poupi', 'offrir', 'champignons-exotiques');
    expect(r.neige).toMatchObject({ resultat: 'champignon', gain: 3 });
  });
});

describe('l’aventure : le bon moment et la glissade', () => {
  const grotteOuverte = () => {
    const f = ouverte();
    return { ...f, neige: { ...f.neige, givreAdoptes: NEIGE.poupi.givreAvant } };
  };

  it('chaque bon moment donne un flocon, quel que soit le caractère ; au 5e, il vient', () => {
    for (const humeur of HUMEURS_GIVRE) {
      let f = avecHumeur(ouverte(), humeur);
      const cible = premier(f).id;
      for (let k = 1; k < NEIGE.flocons; k++) {
        const r = agir(f, { type: 'momentNeige', cible }, T0);
        expect(r).toMatchObject({ ok: true, neige: { gain: 1 } });
        f = r.ferme;
        expect(premier(f).confiance).toBe(k);
      }
      const r = agir(f, { type: 'momentNeige', cible }, T0);
      expect(r.neige?.adopte).toBe(cible);
      expect(r.ferme.cochons.some((c) => c.id === cible)).toBe(true);
      expect(r.ferme.neige.givreAdoptes).toBe(1);
    }
  });

  it('ferme pleine : jauge pleine, il attend ; jamais plus de 5 flocons', () => {
    const f = pleine(avecHumeur(ouverte(), 'timide', NEIGE.flocons - 1));
    const cible = premier(f).id;
    const r = agir(f, { type: 'momentNeige', cible }, T0);
    expect(r.ok).toBe(true);
    expect(r.neige?.adopte).toBeUndefined();
    const encore = agir(r.ferme, { type: 'momentNeige', cible }, T0);
    expect(premier(encore.ferme).confiance).toBe(NEIGE.flocons);
  });

  it('refusés : sous le niveau 10, un Givre inconnu, et Poupi (il veut sa glissade)', () => {
    const f = ouverte();
    const cible = premier(f).id;
    expect(agir({ ...f, xp: 0 }, { type: 'momentNeige', cible }, T0).ok).toBe(false);
    expect(agir(f, { type: 'momentNeige', cible: 'givre-999' }, T0).ok).toBe(false);
    expect(agir(grotteOuverte(), { type: 'momentNeige', cible: 'poupi' }, T0).ok).toBe(false);
    expect(agir({ ...f, xp: 0 }, { type: 'glissadePoupi' }, T0).ok).toBe(false);
    // Grotte encore fermée.
    expect(agir(f, { type: 'glissadePoupi' }, T0).ok).toBe(false);
  });

  it('glissade gagnée : Poupi vient, une seule fois, avec sa récompense', () => {
    const f = grotteOuverte();
    const r = agir(f, { type: 'glissadePoupi' }, T0);
    expect(r.neige?.adopte).toBe('poupi');
    expect(r.ferme.xp).toBe(f.xp + NEIGE.recompenses.poupi.xp);
    expect(r.ferme.pieces).toBe(f.pieces + NEIGE.recompenses.poupi.pieces);
    expect(agir(r.ferme, { type: 'glissadePoupi' }, T0).ok).toBe(false);
  });

  it('glissade gagnée, ferme pleine : la victoire compte, Poupi vient dès qu’il y a une place', () => {
    const f = pleine(grotteOuverte());
    const r = agir(f, { type: 'glissadePoupi' }, T0);
    expect(r.ok).toBe(true);
    expect(r.neige?.adopte).toBeUndefined();
    expect(r.ferme.neige.poupi.confiance).toBe(NEIGE.poupi.flocons);
    const place = { ...r.ferme, cochons: r.ferme.cochons.slice(0, -1) };
    expect(agir(place, { type: 'adopterNeige', cible: 'poupi' }, T0).neige?.adopte).toBe('poupi');
  });
});

describe('le carnet et les bébés', () => {
  it('un bébé n’est jamais un Givre ni un Poupi, quels que soient ses parents', () => {
    const opts = { miniDefi: true, tresContents: true };
    for (const [a, b] of [
      ['givre', 'americain'],
      ['givre', 'givre'],
      ['poupi', 'givre'],
      ['poupi', 'abyssin'],
    ] as const) {
      const chances = chancesBebe(a, b, opts);
      expect(chances.givre ?? 0).toBe(0);
      expect(chances.poupi ?? 0).toBe(0);
      const total = Object.values(chances).reduce((s, x) => s + (x ?? 0), 0);
      expect(total).toBeCloseTo(1, 10);
    }
    expect(chancesBebe('givre', 'americain', opts).americain ?? 0).toBeGreaterThan(0);
  });
});

describe('protocole', () => {
  it('les actions de la Neige passent le schéma', () => {
    for (const a of [
      { type: 'gesteNeige', cible: 'givre-1', geste: 'parler' },
      { type: 'gesteNeige', cible: 'poupi', geste: 'offrir', nourriture: 'foin' },
      { type: 'adopterNeige', cible: 'givre-2' },
      { type: 'momentNeige', cible: 'givre-3' },
      { type: 'glissadePoupi' },
    ]) {
      expect(ActionSchema.parse(a)).toEqual(a);
    }
    expect(ActionSchema.safeParse({ type: 'gesteNeige', cible: 'x', geste: 'crier' }).success).toBe(
      false,
    );
  });

  it('les gestes et les caractères du protocole sont ceux du contenu', () => {
    for (const g of GESTES) {
      expect(ActionSchema.safeParse({ type: 'gesteNeige', cible: 'x', geste: g }).success).toBe(
        true,
      );
    }
    const f = ouverte();
    for (const h of HUMEURS_GIVRE) {
      expect(FermeSchema.safeParse(avecHumeur(f, h)).success).toBe(true);
    }
  });
});

/* ============================================================================
 * Invariants (tests de propriété)
 * ========================================================================== */

const arbGeste = fc.record({
  qui: fc.integer({ min: 0, max: NEIGE.givreSurIle }),
  geste: fc.constantFrom(...GESTES),
  nourriture: fc.constantFrom(...NEIGE.nourrituresOffertes),
  adopter: fc.boolean(),
  attente: fc.integer({ min: 0, max: 20 * HEURE }),
});

describe('invariants du Mont Givre', () => {
  it('confiance entre 0 et la jauge, jamais plus d’un flocon perdu ; stock entre 0 et 2 ; pièces ≥ 0 ; jamais à deux endroits ; Poupi une fois', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 40 }),
        fc.array(arbGeste, { maxLength: 60 }),
        fc.boolean(),
        (creeLe, suite, grotte) => {
          let f: Ferme = { ...creerFerme(creeLe), xp: XP_NEIGE };
          if (grotte) f = { ...f, neige: { ...f.neige, givreAdoptes: NEIGE.poupi.givreAvant } };
          let t = creeLe;
          for (const s of suite) {
            t += s.attente;
            const cible = s.qui === NEIGE.givreSurIle ? 'poupi' : f.neige.givre[s.qui]!.id;
            const action: Action = s.adopter
              ? { type: 'adopterNeige', cible }
              : {
                  type: 'gesteNeige',
                  cible,
                  geste: s.geste,
                  ...(s.geste === 'offrir' ? { nourriture: s.nourriture } : {}),
                };
            const avant = f;
            const r = agir(f, action, t);
            f = r.ferme;
            // Confiance bornée, perte d'au plus un flocon.
            for (const g of f.neige.givre) {
              expect(g.confiance).toBeGreaterThanOrEqual(0);
              expect(g.confiance).toBeLessThanOrEqual(NEIGE.flocons);
              const a = avant.neige.givre.find((x) => x.id === g.id);
              if (a) {
                expect(a.confiance - g.confiance).toBeLessThanOrEqual(NEIGE.confiance.reculeMax);
              }
            }
            expect(f.neige.poupi.confiance).toBeGreaterThanOrEqual(avant.neige.poupi.confiance);
            expect(f.neige.poupi.confiance).toBeLessThanOrEqual(NEIGE.poupi.flocons);
            // Stock, pièces.
            expect(f.neige.adoptions).toBeGreaterThanOrEqual(0);
            expect(f.neige.adoptions).toBeLessThanOrEqual(NEIGE.adoptions.stockMax);
            expect(f.pieces).toBeGreaterThanOrEqual(0);
            expect(f.champignons).toBeGreaterThanOrEqual(0);
            // Jamais à deux endroits, toujours 4 Givre, ids jamais réutilisés.
            const ile = f.neige.givre.map((g) => g.id);
            expect(ile).toHaveLength(NEIGE.givreSurIle);
            expect(new Set(ile).size).toBe(ile.length);
            for (const id of ile) expect(f.cochons.some((c) => c.id === id)).toBe(false);
            const ids = f.cochons.map((c) => c.id);
            expect(new Set(ids).size).toBe(ids.length);
            expect(f.cochons.filter((c) => c.type === 'poupi').length).toBeLessThanOrEqual(1);
            expect(f.cochons.length).toBeLessThanOrEqual(capaciteCabane(f));
            // Adoptés : autant que de Givre arrivés à la ferme.
            expect(f.cochons.filter((c) => c.type === 'givre').length).toBe(
              f.neige.givreAdoptes - (grotte ? NEIGE.poupi.givreAvant : 0),
            );
          }
          expect(FermeSchema.safeParse(f).success).toBe(true);
          expect(migrerFerme(JSON.parse(JSON.stringify(f)))!.neige).toEqual(f.neige);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('déterminisme : même état, mêmes actions, même heure → même résultat', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 40 }),
        fc.array(arbGeste, { maxLength: 30 }),
        (creeLe, suite) => {
          const jouer = () => {
            let f: Ferme = { ...creerFerme(creeLe), xp: XP_NEIGE };
            let t = creeLe;
            const messages: string[] = [];
            for (const s of suite) {
              t += s.attente;
              const cible = s.qui === NEIGE.givreSurIle ? 'poupi' : f.neige.givre[s.qui]!.id;
              const r = agir(
                f,
                s.adopter
                  ? { type: 'adopterNeige', cible }
                  : { type: 'gesteNeige', cible, geste: s.geste, nourriture: s.nourriture },
                t,
              );
              messages.push(texteDe(r.message));
              f = r.ferme;
            }
            return { f, messages };
          };
          expect(jouer()).toEqual(jouer());
        },
      ),
      { numRuns: 50 },
    );
  });
});
