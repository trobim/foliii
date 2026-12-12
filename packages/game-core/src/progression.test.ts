/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACHATS,
  CABANE_NIVEAUX,
  CONFORT,
  CONSTRUCTIONS,
  ENVIES,
  FERME_GRILLE,
  NIVEAUX,
  QUETES,
  REPRODUCTION,
  SOINS,
  TEXTES_MARCHE,
  TYPES,
  XP,
  type AchatId,
} from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  achatsEtats,
  actionsCochon,
  agir,
  avancerFerme,
  capaciteCabane,
  confortFerme,
  coupleDuNid,
  creerFerme,
  dispositionValide,
  envieDe,
  enviesEnCours,
  etatAchat,
  evenementsEntre,
  migrerFerme,
  niveauCabane,
  niveauDe,
  prochaineCabane,
  queteATerminer,
  queteEnCours,
  tailleGrille,
  texteDe,
  type Cochon,
  type Ferme,
} from './index';

const SEC = 1_000;
const MIN = 60 * SEC;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const ADULTE = REPRODUCTION.adulteMinutes * MIN;
const achat = (id: AchatId) => ACHATS.find((a) => a.id === id)!;

let n = 0;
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
    neLe: T0,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}
const avec = (f: Ferme, ...cs: Cochon[]): Ferme => ({ ...f, cochons: [...f.cochons, ...cs] });

/** Pas d'arrivée ni d'envie avant longtemps. */
function calme(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    marche: { ...f.marche, prochaineArriveeLe: t + 1e6 * HEURE, prochaineEnvieLe: t + 1e6 * HEURE },
  };
}

describe('achats', () => {
  it('etatAchat dans l’ordre : acheté, niveau, pas assez, disponible', () => {
    const f = calme();
    expect(etatAchat(f, 'mangeoire')).toEqual({ etat: 'pasAssez', manque: 60 });
    expect(etatAchat({ ...f, pieces: 48 }, 'mangeoire')).toEqual({ etat: 'pasAssez', manque: 12 });
    expect(etatAchat({ ...f, pieces: 60 }, 'mangeoire')).toEqual({ etat: 'disponible', prix: 60 });
    expect(etatAchat({ ...f, pieces: 60 }, 'abreuvoir')).toEqual({ etat: 'niveau', niveau: 2 });
    expect(etatAchat({ ...f, pieces: 0 }, 'abreuvoir')).toEqual({ etat: 'niveau', niveau: 2 });
    expect(etatAchat({ ...f, pieces: 999, xp: 9999 }, 'cachetteMaison')).toEqual({
      etat: 'disponible',
      prix: 40,
    });
    expect(etatAchat(f, 'cachetteMaison')).toEqual({ etat: 'niveau', niveau: 4 });
    expect(etatAchat({ ...f, achats: ['mangeoire'] }, 'mangeoire')).toEqual({ etat: 'achete' });
    expect(achatsEtats(f).map((x) => x.achat.id)).toEqual(ACHATS.map((a) => a.id));
  });

  it('acheter retire le prix une seule fois ; un 2e achat est refusé ; la quête avance', () => {
    const f = { ...calme(), pieces: 130, quete: { index: 3, progres: 0 } };
    const r = agir(f, { type: 'acheter', achat: 'mangeoire' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(70);
    expect(r.ferme.achats).toEqual(['mangeoire']);
    expect(queteEnCours(r.ferme)!.progres).toBe(1);
    expect(texteDe(r.message)).toBe(achat('mangeoire').achete);
    const r2 = agir(r.ferme, { type: 'acheter', achat: 'mangeoire' }, T0);
    expect(r2.ok).toBe(false);
    expect(r2.ferme.pieces).toBe(70);
    expect(r2.ferme.achats).toEqual(['mangeoire']);
  });

  it('refus gentils : pas assez, niveau', () => {
    const f = calme();
    const pasAssez = agir({ ...f, pieces: 48 }, { type: 'acheter', achat: 'mangeoire' }, T0);
    expect(pasAssez.ok).toBe(false);
    expect(texteDe(pasAssez.message)).toBe(TEXTES_MARCHE.achats.pasAssez.replace('{n}', '12'));
    const niveau = agir({ ...f, pieces: 500 }, { type: 'acheter', achat: 'cabane' }, T0);
    expect(texteDe(niveau.message)).toBe(TEXTES_MARCHE.achats.niveauRequis.replace('{n}', '3'));
    for (const r of [pasAssez, niveau]) expect(r.ferme.achats).toEqual([]);
  });

  it('capaciteCabane : 8, puis 12 après l’agrandissement ; le nid s’en sert', () => {
    const f = calme();
    expect(capaciteCabane(f)).toBe(REPRODUCTION.capaciteCabane);
    const g = { ...f, achats: ['cabane' as const] };
    expect(capaciteCabane(g)).toBe(REPRODUCTION.capaciteCabane + 4);
    const heureux = { satiete: 100, hydratation: 100, bonheur: 100, neLe: T0 - ADULTE };
    const pleine = {
      ...f,
      proprete: 100,
      cochons: [
        ...f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
        ...Array.from({ length: REPRODUCTION.capaciteCabane - 2 }, () => ne(heureux)),
      ],
    };
    expect(coupleDuNid(pleine, T0)).toEqual({ ok: false, raison: 'attenteCabanePleine' });
    expect(coupleDuNid({ ...pleine, achats: ['cabane'] }, T0).ok).toBe(true);
  });
});

describe('cabane en 4 niveaux (section 9.1)', () => {
  const RICHE = { pieces: 10_000, xp: 99_999 };
  const PLACES = (id: AchatId) => {
    const e = achat(id).effet;
    return e.genre === 'places' ? e.placesEnPlus : 0;
  };
  const cote = (niveau: number) =>
    FERME_GRILLE.tailleDepart + 2 * FERME_GRILLE.rangeesParEvolution * (niveau - 1);

  it('la chaîne des achats de la cabane : chacun requiert le précédent', () => {
    expect(CABANE_NIVEAUX[0]).toBe('cabane');
    expect(achat(CABANE_NIVEAUX[0]!).requiert).toBeUndefined();
    for (let i = 1; i < CABANE_NIVEAUX.length; i++) {
      expect(achat(CABANE_NIVEAUX[i]!).requiert).toBe(CABANE_NIVEAUX[i - 1]);
    }
  });

  it('etatAchat : « requiert » avant le niveau et les pièces, après « acheté » et « bientôt »', () => {
    const f = calme();
    // Ni niveau ni pièces ni cabane agrandie : c'est le requiert qui est dit d'abord.
    expect(etatAchat(f, 'cabaneEtage')).toEqual({ etat: 'requiert', achat: 'cabane' });
    expect(etatAchat({ ...f, ...RICHE }, 'cabaneEtage')).toEqual({
      etat: 'requiert',
      achat: 'cabane',
    });
    expect(etatAchat({ ...f, ...RICHE }, 'cabaneManoir')).toEqual({
      etat: 'requiert',
      achat: 'cabaneEtage',
    });
    // Le requiert fait : on revient aux contrôles habituels.
    const g = { ...f, achats: ['cabane' as const] };
    expect(etatAchat(g, 'cabaneEtage')).toEqual({ etat: 'niveau', niveau: 6 });
    expect(etatAchat({ ...g, xp: 600 }, 'cabaneEtage')).toEqual({ etat: 'pasAssez', manque: 300 });
    expect(etatAchat({ ...g, xp: 600, pieces: 300 }, 'cabaneEtage')).toEqual({
      etat: 'disponible',
      prix: 300,
    });
    // Déjà acheté passe avant le requiert (sauvegarde trouée) : jamais racheté.
    const trou = { ...f, ...RICHE, achats: ['cabaneManoir' as const] };
    expect(etatAchat(trou, 'cabaneManoir')).toEqual({ etat: 'achete' });
  });

  it('acheter refuse gentiment un achat dont le requiert manque (achats.requiert)', () => {
    const f = { ...calme(), ...RICHE };
    const r = agir(f, { type: 'acheter', achat: 'cabaneManoir' }, T0);
    expect(r.ok).toBe(false);
    expect(r.message).toEqual({
      groupe: 'marche',
      cle: 'achats.requiert',
      valeurs: { nom: achat('cabaneEtage').nom },
    });
    expect(texteDe(r.message)).toBe(
      TEXTES_MARCHE.achats.requiert.replace('{nom}', achat('cabaneEtage').nom),
    );
    expect(r.ferme.pieces).toBe(f.pieces);
    expect(r.ferme.achats).toEqual([]);
  });

  it('on gravit les 4 niveaux dans l’ordre : places 8/12/16/20, grille 8/10/12/14', () => {
    let f: Ferme = { ...calme(), ...RICHE };
    expect(niveauCabane(f)).toBe(1);
    expect(capaciteCabane(f)).toBe(REPRODUCTION.capaciteCabane);
    expect(tailleGrille(f)).toBe(FERME_GRILLE.tailleDepart);
    expect(prochaineCabane(f)).toBe('cabane');
    let places: number = REPRODUCTION.capaciteCabane;
    for (const [i, id] of CABANE_NIVEAUX.entries()) {
      const r = agir(f, { type: 'acheter', achat: id }, T0);
      expect(r.ok).toBe(true);
      f = r.ferme;
      places += PLACES(id);
      expect(niveauCabane(f)).toBe(i + 2);
      expect(capaciteCabane(f)).toBe(places);
      expect(tailleGrille(f)).toBe(cote(i + 2));
      expect(prochaineCabane(f)).toBe(CABANE_NIVEAUX[i + 1] ?? null);
    }
    // Les chiffres de la section 9.1, lus du contenu.
    expect([1, 2, 3, 4].map(cote)).toEqual([8, 10, 12, 14]);
    expect(places).toBe(20);
    expect(niveauCabane(f)).toBe(4);
    expect(etatAchat(f, 'cabaneManoir')).toEqual({ etat: 'achete' });
  });

  it('capaciteCabane : 8 / 12 / 16 / 20 selon les achats', () => {
    const f = calme();
    const avecAchats = (achats: AchatId[]) => capaciteCabane({ ...f, achats });
    expect(avecAchats([])).toBe(8);
    expect(avecAchats(['cabane'])).toBe(12);
    expect(avecAchats(['cabane', 'cabaneEtage'])).toBe(16);
    expect(avecAchats(['cabane', 'cabaneEtage', 'cabaneManoir'])).toBe(20);
    // L'ordre de la liste ne compte pas.
    expect(avecAchats(['cabaneManoir', 'mangeoire', 'cabane', 'cabaneEtage'])).toBe(20);
  });

  it('vieille sauvegarde avec seulement « cabane » : niveau 2, grille 10×10, 12 places', () => {
    const f = { ...calme(), achats: ['mangeoire' as const, 'cabane' as const] };
    const relue = migrerFerme(JSON.parse(JSON.stringify(f)))!;
    expect(relue).not.toBeNull();
    expect(niveauCabane(relue)).toBe(2);
    expect(tailleGrille(relue)).toBe(10);
    expect(capaciteCabane(relue)).toBe(12);
    expect(prochaineCabane(relue)).toBe('cabaneEtage');
  });

  it('sauvegarde trouée (manoir sans étage) : ne compte que la chaîne réelle', () => {
    const f = calme();
    const manoirSeul = { ...f, achats: ['cabaneManoir' as const] };
    expect(niveauCabane(manoirSeul)).toBe(1);
    expect(tailleGrille(manoirSeul)).toBe(8);
    expect(capaciteCabane(manoirSeul)).toBe(8);
    expect(prochaineCabane(manoirSeul)).toBe('cabane');
    const sansEtage = { ...f, achats: ['cabane' as const, 'cabaneManoir' as const] };
    expect(niveauCabane(sansEtage)).toBe(2);
    expect(tailleGrille(sansEtage)).toBe(10);
    expect(capaciteCabane(sansEtage)).toBe(12);
    expect(prochaineCabane(sansEtage)).toBe('cabaneEtage');
    // Relue depuis le stockage, la même ferme garde les mêmes règles.
    const relue = migrerFerme(JSON.parse(JSON.stringify(sansEtage)))!;
    expect(niveauCabane(relue)).toBe(2);
    expect(capaciteCabane(relue)).toBe(12);
  });

  it('propriétés : niveau 1 à 4, grille = règle de l’anneau, places cohérentes', () => {
    const ids = ACHATS.map((a) => a.id);
    fc.assert(
      fc.property(fc.subarray(ids), fc.boolean(), (achats, melange) => {
        const f = { ...calme(), achats: melange ? [...achats].reverse() : achats };
        const niv = niveauCabane(f);
        expect(niv).toBeGreaterThanOrEqual(1);
        expect(niv).toBeLessThanOrEqual(CABANE_NIVEAUX.length + 1);
        expect(tailleGrille(f)).toBe(cote(niv));
        // Les niveaux comptés sont exactement le début de la chaîne.
        const chaine = CABANE_NIVEAUX.slice(0, niv - 1);
        for (const id of chaine) expect(achats).toContain(id);
        const prochaine = prochaineCabane(f);
        expect(prochaine).toBe(CABANE_NIVEAUX[niv - 1] ?? null);
        if (prochaine) expect(achats).not.toContain(prochaine);
        // Places : 8 + celles de la chaîne réelle, + 4 pour le 2e enclos (J6), jamais plus de 24.
        const attendu =
          REPRODUCTION.capaciteCabane +
          chaine.reduce((s, id) => s + PLACES(id), 0) +
          (achats.includes('enclos') ? 4 : 0);
        expect(capaciteCabane(f)).toBe(attendu);
        // On ne peut acheter que la prochaine étape de la cabane.
        for (const id of CABANE_NIVEAUX) {
          if (achats.includes(id)) continue;
          const e = etatAchat({ ...f, ...RICHE }, id);
          if (id === prochaine) expect(e.etat).toBe('disponible');
          else expect(e.etat).toBe('requiert');
        }
      }),
    );
  });

  it('protocole : chaque achat du contenu est une action « acheter » valide', () => {
    for (const a of ACHATS) {
      expect(ActionSchema.safeParse({ type: 'acheter', achat: a.id }).success).toBe(true);
    }
    const f = { ...calme(), achats: [...CABANE_NIVEAUX] };
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });
});

describe('J6 : le confort des constructions', () => {
  it('confortFerme : 0 sans construction, la somme des points, CONFORT.max avec tout', () => {
    const f = calme();
    expect(confortFerme(f)).toBe(0);
    expect(confortFerme({ ...f, achats: ['cachetteMaison'] })).toBe(5);
    expect(confortFerme({ ...f, achats: ['cachetteMaison', 'aireJeu', 'mangeoire'] })).toBe(15);
    expect(confortFerme({ ...f, achats: [...CONSTRUCTIONS] })).toBe(CONFORT.max);
  });

  it('sans construction, le bonheur descend jusqu’au plancher comme avant', () => {
    const f = calme();
    const g = avancerFerme(
      { ...f, cochons: f.cochons.map((c) => ({ ...c, bonheur: 100, satiete: 20 })) },
      T0 + 30 * HEURE,
    );
    for (const c of g.cochons) expect(c.bonheur).toBe(SOINS.plancher);
  });

  it('avec des constructions, le bonheur ne descend plus sous plancher + confort', () => {
    const f = { ...calme(), achats: ['cachetteMaison', 'jouets'] as AchatId[] };
    const g = avancerFerme(
      { ...f, cochons: f.cochons.map((c) => ({ ...c, bonheur: 100, satiete: 20 })) },
      T0 + 30 * HEURE,
    );
    for (const c of g.cochons) expect(c.bonheur).toBe(SOINS.plancher + 13);
  });

  it('un bonheur plus bas remonte de CONFORT.remonteeParHeure jusqu’au plancher + confort', () => {
    const f = { ...calme(), achats: [...CONSTRUCTIONS] as AchatId[] };
    const bas = { ...f, cochons: f.cochons.map((c) => ({ ...c, bonheur: 40 })) };
    const g = avancerFerme(bas, T0 + 30 * MIN);
    for (const c of g.cochons) expect(c.bonheur).toBeCloseTo(40 + CONFORT.remonteeParHeure / 2, 5);
    const h = avancerFerme(bas, T0 + 3 * HEURE);
    for (const c of h.cochons) expect(c.bonheur).toBe(SOINS.plancher + CONFORT.max);
  });

  it('tout le confort + mangeoire + abreuvoir + cabane propre : la bande reste « très contente »', () => {
    const f = {
      ...calme(),
      achats: ['mangeoire', 'abreuvoir', ...CONSTRUCTIONS] as AchatId[],
    };
    const g = avancerFerme(f, T0 + 4 * HEURE);
    const nettoye = { ...g, proprete: 100 };
    for (const c of nettoye.cochons) {
      const s =
        c.satiete * SOINS.poids.satiete +
        c.hydratation * SOINS.poids.hydratation +
        c.bonheur * SOINS.poids.bonheur +
        nettoye.proprete * SOINS.poids.proprete;
      expect(s).toBeGreaterThanOrEqual(REPRODUCTION.tresContent.seuil);
    }
  });
});

describe('J6 : plus de place pour une construction', () => {
  it('sur une petite ferme, une construction finit par ne plus tenir : refus sans rien payer', () => {
    let f: Ferme = { ...calme(), pieces: 5000, xp: 9999 };
    let refus = 0;
    for (const id of CONSTRUCTIONS) {
      const e = etatAchat(f, id);
      const r = agir(f, { type: 'acheter', achat: id }, T0);
      if (e.etat === 'pasDePlace') {
        refus += 1;
        expect(r.ok).toBe(false);
        expect(texteDe(r.message)).toBe(TEXTES_MARCHE.achats.pasDePlace);
        expect(r.ferme.pieces).toBe(f.pieces);
        expect(r.ferme.achats).toEqual(f.achats);
      } else {
        expect(e.etat).toBe('disponible');
        expect(r.ok).toBe(true);
        expect(dispositionValide(r.ferme)).toBe(true);
        f = r.ferme;
      }
    }
    expect(refus).toBeGreaterThan(0);
  });
});

describe('J6 : le 2e enclos, l’enclos des copains', () => {
  const avecEnclos = (f: Ferme): Ferme => ({ ...f, achats: [...f.achats, 'enclos'] });

  it('le 2e enclos donne 4 places de plus', () => {
    const f = calme();
    expect(capaciteCabane(avecEnclos(f))).toBe(capaciteCabane(f) + 4);
  });

  it('les boutons Enclos / Sortir n’apparaissent qu’avec le 2e enclos, deux copains au plus', () => {
    const f = avec(calme(), ne({ id: 'm', sexe: 'male' }));
    expect(actionsCochon(f, 'popcorn')).not.toContain('enclos');
    const g = avecEnclos(f);
    expect(actionsCochon(g, 'popcorn')).toContain('enclos');
    const r1 = agir(g, { type: 'enclos', cochonId: 'popcorn', dedans: true }, T0);
    expect(r1.ok).toBe(true);
    expect(actionsCochon(r1.ferme, 'popcorn')).toContain('sortirEnclos');
    const r2 = agir(r1.ferme, { type: 'enclos', cochonId: 'chocolat', dedans: true }, T0);
    expect(r2.ok).toBe(true);
    expect(texteDe(r2.message)).toContain('premiers invités au nid');
    expect(actionsCochon(r2.ferme, 'm')).not.toContain('enclos');
    const plein = agir(r2.ferme, { type: 'enclos', cochonId: 'm', dedans: true }, T0);
    expect(plein.ok).toBe(false);
    expect(plein.ferme.cochons.find((c) => c.id === 'm')!.enclos).toBeUndefined();
    const sort = agir(r2.ferme, { type: 'enclos', cochonId: 'popcorn', dedans: false }, T0);
    expect(sort.ok).toBe(true);
    expect(sort.ferme.cochons.find((c) => c.id === 'popcorn')!.enclos).toBeUndefined();
    expect(FermeSchema.safeParse(r2.ferme).success).toBe(true);
  });

  it('refusé sans 2e enclos', () => {
    const r = agir(calme(), { type: 'enclos', cochonId: 'popcorn', dedans: true }, T0);
    expect(r.ok).toBe(false);
  });

  it('le nid invite en priorité le duo de l’enclos, même si un autre duo a eu un câlin', () => {
    const heureux = { satiete: 100, hydratation: 100, bonheur: 100, neLe: T0 - ADULTE };
    const m = ne({ id: 'm2', sexe: 'male', ...heureux, parents: undefined });
    const fe = ne({ id: 'f2', sexe: 'femelle', ...heureux, parents: undefined, enclos: true });
    const mE = ne({ id: 'm3', sexe: 'male', ...heureux, parents: undefined, enclos: true });
    let f = avecEnclos(avec(calme(), m, fe, mE));
    f = {
      ...f,
      proprete: 100,
      cochons: f.cochons.map((c) => ({
        ...c,
        ...heureux,
        dernierCalinLe: c.id === 'm2' ? T0 - MIN : 0,
      })),
    };
    f = {
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'f2' || c.id === 'm3' ? { ...c, enclos: true } : c)),
    };
    expect(coupleDuNid(f, T0)).toEqual({ ok: true, maleId: 'm3', femelleId: 'f2' });
    // Sans l'enclos acheté, le drapeau ne compte pas.
    const sans = { ...f, achats: [] };
    expect(coupleDuNid(sans, T0)).not.toEqual({ ok: true, maleId: 'm3', femelleId: 'f2' });
  });
});

describe('mangeoire et abreuvoir', () => {
  const maintenu = 85;

  it('la satiété ne descend plus sous 85, même après une longue absence', () => {
    const f = { ...calme(), achats: ['mangeoire' as AchatId] };
    const g = avancerFerme(
      { ...f, cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100 })) },
      T0 + 30 * HEURE,
    );
    for (const c of g.cochons) {
      expect(c.satiete).toBeGreaterThanOrEqual(maintenu);
      expect(c.hydratation).toBe(SOINS.plancher);
    }
  });

  it('sous 85, elle remonte de 120 par heure jusqu’à 85', () => {
    const f = { ...calme(), achats: ['mangeoire', 'abreuvoir'] as AchatId[] };
    const bas = { ...f, cochons: f.cochons.map((c) => ({ ...c, satiete: 40, hydratation: 40 })) };
    const g = avancerFerme(bas, T0 + 10 * MIN);
    for (const c of g.cochons) {
      expect(c.satiete).toBeCloseTo(40 + 120 / 6, 5);
      expect(c.hydratation).toBeCloseTo(40 + 120 / 6, 5);
    }
    const h = avancerFerme(bas, T0 + HEURE);
    for (const c of h.cochons) {
      expect(c.satiete).toBe(maintenu);
      expect(c.hydratation).toBe(maintenu);
    }
  });

  it('s’applique aux nouveau-nés', () => {
    let f = { ...calme(), achats: ['mangeoire', 'abreuvoir'] as AchatId[], proprete: 100 };
    f = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
    };
    f = agir(f, { type: 'preparerNid', miniDefiReussi: true, graine: 3 }, T0).ferme;
    const g = avancerFerme(f, T0 + REPRODUCTION.gestationMinutes * MIN + 10 * MIN);
    const bebes = g.cochons.filter((c) => c.parents);
    expect(bebes.length).toBeGreaterThan(0);
    for (const b of bebes) {
      expect(b.satiete).toBeGreaterThanOrEqual(maintenu);
      expect(b.hydratation).toBeGreaterThanOrEqual(maintenu);
    }
  });

  it('jamais au-dessus de 100, jamais de valeur qui baisse à cause de la mangeoire (propriété)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.integer({ min: 0, max: 50 * HEURE }),
        (v, dt) => {
          const f = { ...calme(), achats: ['mangeoire', 'abreuvoir'] as AchatId[] };
          const g = avancerFerme(
            { ...f, cochons: f.cochons.map((c) => ({ ...c, satiete: v, hydratation: v })) },
            T0 + dt,
          );
          const sans = avancerFerme(
            { ...calme(), cochons: f.cochons.map((c) => ({ ...c, satiete: v, hydratation: v })) },
            T0 + dt,
          );
          g.cochons.forEach((c, i) => {
            expect(c.satiete).toBeLessThanOrEqual(100);
            expect(c.satiete).toBeGreaterThanOrEqual(sans.cochons[i]!.satiete);
            expect(c.satiete).toBeGreaterThanOrEqual(Math.min(v, maintenu));
          });
        },
      ),
    );
  });

  it('actionsCochon : sans Foin, Légumes, Granulés après la mangeoire ; sans Eau après l’abreuvoir', () => {
    const f = avec(calme(), ne({ id: 'b' }));
    expect(actionsCochon(f, 'b')).toEqual([
      'foin',
      'legumes',
      'granules',
      'champignons-exotiques',
      'eau',
      'calin',
      'garder',
    ]);
    expect(actionsCochon(f, 'popcorn')).not.toContain('garder');
    const g = { ...f, achats: ['mangeoire', 'abreuvoir'] as AchatId[] };
    expect(actionsCochon(g, 'b')).toEqual(['champignons-exotiques', 'calin', 'garder']);
    const garde = {
      ...g,
      cochons: g.cochons.map((c) => (c.id === 'b' ? { ...c, garde: true } : c)),
    };
    expect(actionsCochon(garde, 'b')).toEqual(['champignons-exotiques', 'calin', 'nePlusGarder']);
    // La nourriture de l'envie en cours reste.
    const envie = {
      ...g,
      envie: { cochonId: 'b', nourriture: 'legumes' as const, debut: T0, fin: T0 + 90 * SEC },
    };
    expect(actionsCochon(envie, 'b')).toEqual([
      'legumes',
      'champignons-exotiques',
      'calin',
      'garder',
    ]);
    expect(actionsCochon(envie, 'popcorn')).toEqual(['champignons-exotiques', 'calin']);
  });
});

describe('envies', () => {
  const { min, max } = ENVIES.intervalleMinutes;
  const DUREE = ENVIES.dureeSecondes * SEC;

  it('une à la fois, toutes les 2 à 4 min, 90 s, sur un cochon pas au nid', () => {
    let f = creerFerme(T0);
    f = { ...f, marche: { ...f.marche, prochaineArriveeLe: T0 + 1e6 * HEURE } };
    expect(f.marche.prochaineEnvieLe).toBeGreaterThanOrEqual(T0 + min * MIN);
    expect(f.marche.prochaineEnvieLe).toBeLessThanOrEqual(T0 + max * MIN);
    const debuts: number[] = [];
    for (let t = T0; t < T0 + HEURE; t += 5 * SEC) {
      const g = avancerFerme(f, t);
      expect(enviesEnCours(g).length).toBeLessThanOrEqual(ENVIES.maxEnMeme);
      for (const e of evenementsEntre(f, g)) {
        if (e.type === 'enviePropose') {
          debuts.push(g.envie!.debut);
          const c = g.cochons.find((x) => x.id === e.cochonId)!;
          const preferee = TYPES.find((x) => x.id === c.type)!.nourriturePreferee;
          const attendue = ENVIES.nourrituresPossibles.includes(preferee)
            ? preferee
            : ENVIES.nourritureRepli;
          expect(e.nourriture).toBe(attendue);
          expect(g.envie!.fin - g.envie!.debut).toBe(DUREE);
          expect(envieDe(g, e.cochonId)).toEqual(g.envie);
        }
      }
      if (g.envie) expect(g.envie.fin).toBeGreaterThan(t);
      f = g;
    }
    expect(debuts.length).toBeGreaterThan(10);
    for (let i = 1; i < debuts.length; i++) {
      expect(debuts[i]! - debuts[i - 1]!).toBeGreaterThanOrEqual(min * MIN);
      expect(debuts[i]! - debuts[i - 1]!).toBeLessThanOrEqual(max * MIN);
    }
  });

  it('l’envie disparaît après 90 s sans rien enlever', () => {
    const f = {
      ...calme(),
      envie: { cochonId: 'popcorn', nourriture: 'foin' as const, debut: T0, fin: T0 + DUREE },
    };
    const g = avancerFerme(f, T0 + DUREE);
    expect(g.envie).toBeNull();
    expect(g.xp).toBe(0);
  });

  it('jamais sur un parent au nid', () => {
    for (let graine = 0; graine < 30; graine++) {
      let f = creerFerme(T0);
      f = {
        ...f,
        marche: { ...f.marche, graine },
        nid: {
          etat: 'occupe',
          parents: ['popcorn', 'chocolat'],
          debut: T0,
          finPrevue: T0 + 1e6 * HEURE,
          bonusMiniDefi: false,
          tresContents: false,
          graine: 1,
        },
      };
      f = avec(f, ne({ id: 'b' }));
      const g = avancerFerme(f, T0 + max * MIN);
      expect(g.envie?.cochonId).toBe('b');
    }
  });

  it('nourrir pendant l’envie : effet normal + 15 bonheur, XP, quête, même sans faim', () => {
    let f = avec(calme(), ne({ id: 'b', nom: 'Biscotte', satiete: 99, bonheur: 50 }));
    f = {
      ...f,
      envie: { cochonId: 'b', nourriture: 'legumes', debut: T0, fin: T0 + DUREE },
      quete: { index: 4, progres: 0 },
    };
    const r = agir(f, { type: 'nourrir', cochonId: 'b', nourriture: 'legumes' }, T0 + SEC);
    expect(r.ok).toBe(true);
    const b = r.ferme.cochons.find((c) => c.id === 'b')!;
    expect(b.satiete).toBe(100);
    expect(b.bonheur).toBeCloseTo(50 + 6 + ENVIES.bonheur, 1);
    expect(r.ferme.xp).toBe(XP.envie);
    expect(r.ferme.envie).toBeNull();
    expect(r.ferme.quete.progres).toBe(1);
    expect(texteDe(r.message)).toBe(TEXTES_MARCHE.envies.satisfaite.replace('{nom}', 'Biscotte'));
    // Une autre nourriture ne satisfait pas l'envie.
    const autre = agir(f, { type: 'nourrir', cochonId: 'b', nourriture: 'foin' }, T0 + SEC);
    expect(autre.ok).toBe(false);
    expect(autre.ferme.envie).not.toBeNull();
    // Le bonheur ne dépasse jamais 100.
    const plein = {
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'b' ? { ...c, bonheur: 95 } : c)),
    };
    const p = agir(plein, { type: 'nourrir', cochonId: 'b', nourriture: 'legumes' }, T0 + SEC);
    expect(p.ferme.cochons.find((c) => c.id === 'b')!.bonheur).toBe(100);
  });

  it('une envie passée ne se satisfait plus', () => {
    let f = avec(calme(), ne({ id: 'b', satiete: 50 }));
    f = { ...f, envie: { cochonId: 'b', nourriture: 'legumes', debut: T0, fin: T0 + DUREE } };
    const r = agir(f, { type: 'nourrir', cochonId: 'b', nourriture: 'legumes' }, T0 + DUREE + 1);
    expect(r.ok).toBe(true);
    expect(r.ferme.xp).toBe(0);
  });
});

describe('XP et niveaux', () => {
  it('niveauDe', () => {
    expect(niveauDe(0)).toEqual({ niveau: 1, xpDansNiveau: 0, xpPourSuivant: 75 });
    expect(niveauDe(74)).toEqual({ niveau: 1, xpDansNiveau: 74, xpPourSuivant: 75 });
    expect(niveauDe(75)).toEqual({ niveau: 2, xpDansNiveau: 0, xpPourSuivant: 110 });
    expect(niveauDe(420)).toEqual({ niveau: 5, xpDansNiveau: 0, xpPourSuivant: 180 });
    expect(niveauDe(600)).toEqual({ niveau: 6, xpDansNiveau: 0, xpPourSuivant: 250 });
    // Le dernier niveau du contenu (7 aujourd'hui) : plus de « suivant », l'XP continue.
    const dernier = NIVEAUX[NIVEAUX.length - 1]!;
    expect(dernier.niveau).toBe(NIVEAUX.length);
    expect(niveauDe(dernier.xp)).toEqual({
      niveau: dernier.niveau,
      xpDansNiveau: 0,
      xpPourSuivant: null,
    });
    expect(niveauDe(dernier.xp - 1).niveau).toBe(dernier.niveau - 1);
    expect(niveauDe(9999)).toEqual({
      niveau: dernier.niveau,
      xpDansNiveau: 9999 - dernier.xp,
      xpPourSuivant: null,
    });
  });

  it('niveauDe est croissant et toujours dans les niveaux connus (propriété)', () => {
    fc.assert(
      fc.property(fc.nat(100_000), fc.nat(100_000), (a, b) => {
        const [x, y] = a <= b ? [a, b] : [b, a];
        expect(niveauDe(x).niveau).toBeLessThanOrEqual(niveauDe(y).niveau);
        expect(niveauDe(x).niveau).toBeGreaterThanOrEqual(1);
        expect(niveauDe(x).niveau).toBeLessThanOrEqual(NIVEAUX.length);
      }),
    );
  });

  it('chaque bébé né rapporte XP.naissance', () => {
    let f = { ...calme(), proprete: 100 };
    f = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
    };
    f = agir(f, { type: 'preparerNid', miniDefiReussi: true, graine: 3 }, T0).ferme;
    const g = avancerFerme(f, T0 + REPRODUCTION.gestationMinutes * MIN);
    const bebes = g.cochons.filter((c) => c.parents).length;
    expect(bebes).toBeGreaterThan(0);
    expect(g.xp).toBe(XP.naissance * bebes);
  });

  it('un événement niveauGagne par niveau franchi', () => {
    let f: Ferme = { ...calme(), xp: 70 };
    f = avec(f, ne({ id: 'b' }));
    f = { ...f, quete: { index: 2, progres: 1 } };
    // Récompense de quête : +15 XP → 85 → niveau 2.
    const r = agir({ ...f, xp: 70 }, { type: 'recompenseQuete' }, T0);
    const niveaux = r.evenements.filter((e) => e.type === 'niveauGagne');
    expect(niveaux).toHaveLength(1);
    expect(niveaux[0]).toMatchObject({ niveau: 2, debloque: 'abreuvoir' });
    expect(texteDe(niveaux[0]!.message)).toBe('Niveau 2 ! Tu débloques : Abreuvoir');
    const rien = agir({ ...f, xp: 100 }, { type: 'recompenseQuete' }, T0);
    expect(rien.evenements.filter((e) => e.type === 'niveauGagne')).toHaveLength(0);
    const trois = agir({ ...f, xp: 170 }, { type: 'recompenseQuete' }, T0);
    expect(trois.evenements.filter((e) => e.type === 'niveauGagne')).toMatchObject([
      { niveau: 3, debloque: 'cabane' },
    ]);
    const g = { ...f, xp: 0 };
    const h = { ...g, xp: 9999 };
    const tous = evenementsEntre(g, h).filter((e) => e.type === 'niveauGagne');
    // Un événement par niveau franchi, jusqu'au dernier du contenu, chacun avec son déblocage.
    expect(tous.map((e) => e.type === 'niveauGagne' && e.niveau)).toEqual(
      NIVEAUX.slice(1).map((x) => x.niveau),
    );
    expect(tous.map((e) => e.type === 'niveauGagne' && e.debloque)).toEqual(
      NIVEAUX.slice(1).map((x) => x.debloque),
    );
    // Le niveau 5 débloque le deuxième enclos (J6) : il s'achète maintenant.
    const cinq = tous.find((e) => e.type === 'niveauGagne' && e.niveau === 5)!;
    expect(texteDe(cinq.message)).toContain('Deuxième enclos');
    expect(texteDe(cinq.message)).not.toContain('arrive bientôt');
    // Les niveaux 6 et 7 débloquent la cabane à étage et le manoir : vrais achats.
    const six = tous.find((e) => e.type === 'niveauGagne' && e.niveau === 6)!;
    expect(texteDe(six.message)).toBe(`Niveau 6 ! Tu débloques : ${achat('cabaneEtage').nom}`);
    const sept = tous.find((e) => e.type === 'niveauGagne' && e.niveau === 7)!;
    expect(texteDe(sept.message)).toBe(`Niveau 7 ! Tu débloques : ${achat('cabaneManoir').nom}`);
  });
});

describe('quêtes de Piquou', () => {
  it('une à la fois, dans l’ordre ; seules les actions faites pendant la quête comptent', () => {
    let f = avec(calme(), ne({ id: 'b', satiete: 0 }), ne({ id: 'c', satiete: 0 }));
    expect(queteEnCours(f)).toEqual({ quete: QUETES[0], progres: 0, finie: false });
    const nourrir = (g: Ferme, id: string) =>
      agir(g, { type: 'nourrir', cochonId: id, nourriture: 'foin' }, T0);
    f = nourrir(f, 'b').ferme;
    f = nourrir(f, 'c').ferme;
    expect(queteEnCours(f)!.progres).toBe(2);
    expect(queteATerminer(f)).toBe(false);
    const r = nourrir(f, 'b');
    f = r.ferme;
    expect(queteEnCours(f)).toMatchObject({ progres: 3, finie: true });
    expect(queteATerminer(f)).toBe(true);
    const finie = r.evenements.filter((e) => e.type === 'queteFinie');
    expect(finie).toHaveLength(1);
    expect(texteDe(finie[0]!.message)).toBe(TEXTES_MARCHE.quetes.finie);
    // Nourrir encore ne compte plus (la quête attend sa récompense).
    f = nourrir(f, 'c').ferme;
    expect(queteEnCours(f)!.progres).toBe(3);
    // La récompense.
    const rec = agir(f, { type: 'recompenseQuete' }, T0);
    expect(rec.ok).toBe(true);
    expect(rec.ferme.pieces).toBe(f.pieces + QUETES[0]!.pieces);
    expect(rec.ferme.xp).toBe(f.xp + XP.quete);
    expect(texteDe(rec.message)).toContain(TEXTES_MARCHE.quetes.bravo.replace('{n}', '10'));
    expect(queteEnCours(rec.ferme)).toEqual({ quete: QUETES[1], progres: 0, finie: false });
    // Nourrir pendant la quête « naissance » ne compte pas.
    const g = nourrir(rec.ferme, 'b').ferme;
    expect(queteEnCours(g)!.progres).toBe(0);
    // Rien à récupérer : refusé.
    const non = agir(g, { type: 'recompenseQuete' }, T0);
    expect(non.ok).toBe(false);
    expect(non.ferme.pieces).toBe(g.pieces);
  });

  it('un achat fait avant la quête « premier achat » la termine (Piquou ne repropose rien)', () => {
    const index = QUETES.findIndex((q) => q.objectif === 'acheter');
    const f = { ...calme(), achats: ['mangeoire' as const], quete: { index, progres: 0 } };
    expect(queteEnCours(f)).toMatchObject({ progres: 1, finie: true });
    expect(queteATerminer(f)).toBe(true);
    const rec = agir(f, { type: 'recompenseQuete' }, T0);
    expect(rec.ok).toBe(true);
    expect(rec.ferme.pieces).toBe(f.pieces + QUETES[index]!.pieces);
    expect(queteEnCours(rec.ferme)!.quete).toBe(QUETES[index + 1]);
  });

  it('voir une naissance fait avancer la quête « naissance »', () => {
    let f = { ...calme(), proprete: 100, quete: { index: 1, progres: 0 } };
    f = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
    };
    f = agir(f, { type: 'preparerNid', miniDefiReussi: true, graine: 3 }, T0).ferme;
    const g = avancerFerme(f, T0 + REPRODUCTION.gestationMinutes * MIN);
    expect(g.quete.progres).toBe(1);
    expect(evenementsEntre(f, g).map((e) => e.type)).toContain('queteFinie');
  });

  it('après la 5e, plus de quête ; les récompenses ont été données une seule fois', () => {
    let f: Ferme = { ...calme(), quete: { index: QUETES.length - 1, progres: 1 } };
    const r = agir(f, { type: 'recompenseQuete' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(QUETES[QUETES.length - 1]!.pieces);
    expect(texteDe(r.message)).toContain(TEXTES_MARCHE.quetes.toutesFinies);
    f = r.ferme;
    expect(queteEnCours(f)).toBeNull();
    expect(queteATerminer(f)).toBe(false);
    expect(agir(f, { type: 'recompenseQuete' }, T0).ok).toBe(false);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('départ : 0 pièce, niveau 1, 0 XP ; seules les dépenses d’achat retirent des pièces', () => {
    const f = creerFerme(T0);
    expect(f.pieces).toBe(0);
    expect(niveauDe(f.xp).niveau).toBe(1);
    const g = avancerFerme({ ...f, pieces: 50 }, T0 + 30 * HEURE);
    expect(g.pieces).toBe(50);
  });
});
