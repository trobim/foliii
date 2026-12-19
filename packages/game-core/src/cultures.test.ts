/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ARBRES_POTS,
  PARCELLES,
  ACHATS,
  ARBRES,
  COTES_FERME,
  CULTURES,
  EMPLACEMENTS_VERGER,
  EXTENSIONS,
  FRUITS,
  GARDE_MANGER,
  LEGUMES,
  NIVEAUX,
  PARCELLES_POTAGER,
  POTS,
  SOINS,
  SORTES_STOCK,
  TEXTES_CULTURES,
  VERGER,
  XP,
  NIDS,
  OBJETS_DEPLACABLES,
  type AchatId,
  type ArbreId,
  type CoteFerme,
  type LegumeId,
  type RecolteId,
} from '@foliii/content';
import {
  ActionSchema,
  ArbreIdSchema,
  BORNES_CULTURES,
  FermeSchema,
  LegumeIdSchema,
  NidIdSchema,
  ObjetIdSchema,
  PotIdSchema,
  RecolteIdSchema,
  SorteStockSchema,
} from '../../protocol/src/index';
import {
  actionArbre,
  actionParcelle,
  agir,
  arbresVerger,
  avancerFerme,
  bandesFerme,
  casesCultures,
  casesPossibles,
  creerFerme,
  dispositionValide,
  dureeCulture,
  etapeArbre,
  etapePotager,
  etatArbre,
  etatParcelle,
  migrerFerme,
  nidsDe,
  objetsPresents,
  panier,
  parcellesPotager,
  peutPoser,
  texteDe,
  verifierPose,
  type Action,
  type Ferme,
} from './index';

const MIN = 60_000;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const CAROTTE = LEGUMES.find((l) => l.id === 'carotte')!;
const POUSSE_CAROTTE = CAROTTE.pousseMinutes * MIN;
const CROISSANCE = VERGER.croissanceHeures * HEURE;
const PERIODE = VERGER.fruitToutesLesHeures * HEURE;
/** La plus grande capacité du garde-manger (tous les agrandissements). */
const CAPACITE_MAX = Math.max(
  GARDE_MANGER.placesDepart,
  ...ACHATS.map((a) => (a.effet.genre === 'gardeManger' ? a.effet.places : 0)),
);

/** Assez d'XP pour tout acheter, et des pièces ; garde-manger vide (tests du stock plus simples). */
function riche(achats: AchatId[] = []): Ferme {
  const f = creerFerme(T0);
  return { ...f, pieces: 10_000, xp: NIVEAUX.at(-1)!.xp, achats, stock: {} };
}

/** Le garde-manger rempli de granulés jusqu'à ne laisser que `libres` places. */
const presquePlein = (f: Ferme, libres: number): Ferme => ({
  ...f,
  stock: { granules: GARDE_MANGER.placesDepart - libres },
});

/** Une ferme avec ces extensions achetées (côtés choisis), au temps T0. */
function avec(...extensions: [AchatId, CoteFerme?][]): Ferme {
  let f = riche();
  for (const [achat, cote] of extensions) {
    const r = agir(f, { type: 'acheter', achat, ...(cote ? { cote } : {}) }, T0);
    expect(r.ok, achat).toBe(true);
    f = r.ferme;
  }
  return { ...f, pieces: 10_000 };
}

const planter = (parcelle: number, legume: LegumeId = 'carotte'): Action => ({
  type: 'planter',
  parcelle,
  legume,
});
const planterArbre = (emplacement: number, arbre: ArbreId = 'pommier'): Action => ({
  type: 'planterArbre',
  emplacement,
  arbre,
});

/** Applique l'action, vérifie qu'elle passe, rend la ferme. */
function ok(f: Ferme, a: Action, t: number): Ferme {
  const r = agir(f, a, t);
  expect(r.ok, `${a.type} : ${texteDe(r.message)}`).toBe(true);
  return r.ferme;
}

describe('les cases des cultures dans la bande', () => {
  it('sans potager ni verger : aucune case de culture', () => {
    expect(casesCultures(riche())).toEqual([]);
    expect(casesCultures(avec(['enclos', 'gauche']))).toEqual([]);
  });

  it.each(COTES_FERME)('potager côté %s : 6 parcelles dans la bande, rangées 1 et 2', (cote) => {
    const f = avec(['potager', cote]);
    const cases = casesCultures(f);
    expect(cases.map((c) => [c.extension, c.index])).toEqual(
      PARCELLES_POTAGER.map((_, n) => ['potager', n]),
    );
    const bande = bandesFerme(f).find((b) => b.id === 'potager')!;
    expect(bande.genre).toBe('potager');
    for (const c of cases) {
      expect(c.i >= bande.iMin && c.i <= bande.iMax && c.j >= bande.jMin && c.j <= bande.jMax).toBe(
        true,
      );
    }
    expect(new Set(cases.map((c) => `${c.i},${c.j}`)).size).toBe(cases.length);
    // Rangée « travers » 0 contre la ferme : une bande à gauche va vers les petits i.
    const [p0] = cases;
    const attendu = PARCELLES_POTAGER[0]!;
    if (cote === 'gauche') expect(p0!.i).toBe(bande.iMax - attendu.travers);
    if (cote === 'droite') expect(p0!.i).toBe(bande.iMin + attendu.travers);
    if (cote === 'arriere') expect(p0!.j).toBe(bande.jMax - attendu.travers);
    if (cote === 'avant') expect(p0!.j).toBe(bande.jMin + attendu.travers);
    expect(dispositionValide(f)).toBe(true);
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });

  it('aucun objet ne se pose sur une parcelle ; le nid de la bande les évite', () => {
    const f = avec(['potager', 'avant'], ['verger', 'droite']);
    expect(objetsPresents(f)).toEqual(expect.arrayContaining(['nid3', 'nid4']));
    const cultures = new Set(casesCultures(f).map((c) => `${c.i},${c.j}`));
    // Seules les parcelles sont des cases de culture : les arbres sont des objets (grands pots).
    expect(cultures.size).toBe(PARCELLES_POTAGER.length);
    expect(casesCultures(f).every((c) => c.extension === 'potager')).toBe(true);
    for (const id of ['nid3', 'nid4'] as const) {
      const p = f.disposition[id];
      for (let di = 0; di < 2; di++)
        for (let dj = 0; dj < 2; dj++)
          expect(cultures.has(`${p.i + di},${p.j + dj}`), id).toBe(false);
    }
    for (const c of casesCultures(f)) {
      expect(verifierPose(f, 'piquou', c, 0)).toEqual({ ok: false, raison: 'occupe' });
      expect(peutPoser(f, 'boite', c, 0)).toBe(false);
    }
    expect(dispositionValide(f)).toBe(true);
  });

  it('propriété : quels que soient les côtés et la cabane, la ferme reste valide et les cultures dans leur bande', () => {
    fc.assert(
      fc.property(
        fc.shuffledSubarray([...COTES_FERME], { minLength: 3, maxLength: 3 }),
        fc.integer({ min: 0, max: 3 }),
        fc.boolean(),
        (cotes, niveaux, cabaneDAbord) => {
          const cabanes = (['cabane', 'cabaneEtage', 'cabaneManoir'] as const).slice(0, niveaux);
          const extensions: [AchatId, CoteFerme][] = [
            ['enclos', cotes[0]!],
            ['potager', cotes[1]!],
            ['verger', cotes[2]!],
          ];
          let f = riche();
          const etapes: [AchatId, CoteFerme?][] = cabaneDAbord
            ? [...cabanes.map((c): [AchatId] => [c]), ...extensions]
            : [...extensions, ...cabanes.map((c): [AchatId] => [c])];
          for (const [achat, cote] of etapes) {
            const r = agir(
              { ...f, pieces: 10_000 },
              { type: 'acheter', achat, ...(cote ? { cote } : {}) },
              T0,
            );
            expect(r.ok, achat).toBe(true);
            f = r.ferme;
          }
          expect(dispositionValide(f)).toBe(true);
          expect(nidsDe(f).map((n) => n.id)).toEqual(['nid', 'nid2', 'nid3', 'nid4']);
          const bandes = bandesFerme(f);
          for (const c of casesCultures(f)) {
            const b = bandes.find((x) => x.id === c.extension)!;
            expect(c.i >= b.iMin && c.i <= b.iMax && c.j >= b.jMin && c.j <= b.jMax).toBe(true);
          }
          // Les grands pots du verger sont posés dans sa bande, la cabane d'abord ou après.
          const v = bandes.find((x) => x.id === 'verger')!;
          for (const a of arbresVerger(f, T0)) {
            expect(a.case.i >= v.iMin && a.case.i + 1 <= v.iMax, a.objet).toBe(true);
            expect(a.case.j >= v.jMin && a.case.j + 1 <= v.jMax, a.objet).toBe(true);
          }
          expect(FermeSchema.safeParse(f).success).toBe(true);
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe('le potager : planter, pousser, récolter', () => {
  it('une ferme qui achète le potager a 6 parcelles vides, à planter', () => {
    const f = avec(['potager', 'gauche']);
    expect(f.potager).toEqual(PARCELLES_POTAGER.map(() => null));
    const p = parcellesPotager(f, T0);
    expect(p).toHaveLength(6);
    for (const x of p) {
      expect(x.etat).toEqual({ etat: 'vide' });
      expect(actionParcelle(f, x.index, T0)).toBe('planter');
    }
  });

  it('une carotte passe par graine, pousse, à moitié, prêt en 30 min', () => {
    let f = avec(['potager', 'gauche']);
    const xp = f.xp;
    const r = agir(f, planter(0), T0);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe('Une graine de carotte est en terre ! Prête dans 30 min.');
    f = r.ferme;
    expect(f.xp).toBe(xp + XP.plantation);
    expect(f.potager[0]).toEqual({ legume: 'carotte', planteLe: T0 });
    const etape = (t: number) => {
      const e = etatParcelle(f, 0, t);
      return e.etat === 'plante' ? e.etape : 'vide';
    };
    expect(etape(T0)).toBe('graine');
    expect(etape(T0 + POUSSE_CAROTTE * 0.25)).toBe('pousse');
    expect(etape(T0 + POUSSE_CAROTTE * 0.5)).toBe('moitie');
    expect(etape(T0 + POUSSE_CAROTTE - 1)).toBe('moitie');
    expect(etape(T0 + POUSSE_CAROTTE)).toBe('pret');
    const e = etatParcelle(f, 0, T0 + POUSSE_CAROTTE / 2);
    expect(e).toMatchObject({ legume: 'carotte', progression: 0.5, pretLe: T0 + POUSSE_CAROTTE });
    expect(actionParcelle(f, 0, T0 + 1)).toBeNull();
    expect(actionParcelle(f, 0, T0 + POUSSE_CAROTTE)).toBe('recolter');
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });

  it('récolter trop tôt : refus gentil avec le temps qui reste ; à temps : +4 au garde-manger, +XP', () => {
    let f = ok(avec(['potager', 'droite']), planter(2, 'salade'), T0);
    const tot = agir(f, { type: 'recolter', parcelle: 2 }, T0 + 20 * MIN);
    expect(tot.ok).toBe(false);
    expect(texteDe(tot.message)).toBe('Ça pousse encore ! Prêt dans 40 min.');
    expect(tot.ferme.potager[2]).toEqual(f.potager[2]);
    const xp = f.xp;
    const r = agir(f, { type: 'recolter', parcelle: 2 }, T0 + HEURE);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe('Belle récolte : +4 au garde-manger !');
    f = r.ferme;
    expect(f.stock).toEqual({ salade: CULTURES.recolteParParcelle });
    expect(f.potager[2]).toBeNull();
    expect(f.xp).toBe(xp + XP.recolte);
    expect(panier(f).find((x) => x.sorte === 'salade')).toEqual({
      sorte: 'salade',
      n: CULTURES.recolteParParcelle,
    });
  });

  it('jamais de pourrissement : une récolte prête attend des semaines', () => {
    const f = ok(avec(['potager', 'avant']), planter(5, 'pissenlit'), T0);
    const tard = T0 + 30 * 24 * HEURE;
    expect(etatParcelle(f, 5, tard)).toMatchObject({ etape: 'pret', progression: 1 });
    const r = agir(f, { type: 'recolter', parcelle: 5 }, tard);
    expect(r.ok).toBe(true);
    expect(r.ferme.stock.pissenlit).toBe(CULTURES.recolteParParcelle);
  });

  it('les plantes poussent au-delà du plafond hors jeu (SOINS.plafondHeures)', () => {
    const f = ok(avec(['potager', 'avant']), planter(1, 'pissenlit'), T0);
    const loin = T0 + (SOINS.plafondHeures + 5) * HEURE;
    const g = avancerFerme(f, loin);
    expect(etatParcelle(g, 1, loin)).toMatchObject({ etape: 'pret' });
    expect(agir(g, { type: 'recolter', parcelle: 1 }, loin).ok).toBe(true);
  });

  it('refus gentils, ferme inchangée : parcelle prise, inconnue, sans potager, légume inconnu', () => {
    const f = ok(avec(['potager', 'gauche']), planter(0), T0);
    const deja = agir(f, planter(0, 'salade'), T0);
    expect(deja.ok).toBe(false);
    expect(texteDe(deja.message)).toBe(TEXTES_CULTURES.potager.dejaPlante);
    for (const n of [-1, 6, 1.5, Number.NaN]) {
      const r = agir(f, planter(n), T0);
      expect(r.ok, String(n)).toBe(false);
      expect(texteDe(r.message)).toBe(TEXTES_CULTURES.rienIci);
      expect(agir(f, { type: 'recolter', parcelle: n }, T0).ok).toBe(false);
    }
    expect(agir(f, planter(1, 'courgette' as LegumeId), T0).ok).toBe(false);
    expect(agir(f, { type: 'recolter', parcelle: 3 }, T0).ok).toBe(false);
    const sans = riche();
    const r = agir(sans, planter(0), T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.potager).toEqual([]);
  });

  it('garde-manger sans la place pour toute la récolte : elle attend sur sa parcelle', () => {
    let f = ok(avec(['potager', 'gauche']), planter(0), T0);
    f = presquePlein(f, CULTURES.recolteParParcelle - 1);
    const r = agir(f, { type: 'recolter', parcelle: 0 }, T0 + POUSSE_CAROTTE);
    expect(r.ok).toBe(false);
    expect(texteDe(r.message)).toBe('Ton garde-manger déborde ! Fais goûter tes cochons d’Inde.');
    expect(r.ferme.potager[0]).toEqual(f.potager[0]);
    expect(r.ferme.stock).toEqual(f.stock);
  });
});

describe('le verger : planter un arbre, le voir grandir, cueillir', () => {
  it('un pommier : jeune pousse, jeune arbre à 12 h, adulte à 24 h, puis un fruit toutes les 4 h, 3 au plus', () => {
    let f = avec(['enclos', 'gauche'], ['potager', 'arriere'], ['verger', 'droite']);
    expect(f.verger).toEqual(EMPLACEMENTS_VERGER.map(() => null));
    expect(actionArbre(f, 0, T0)).toBe('planter');
    const r = agir(f, planterArbre(0), T0);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe('Un petit pommier est planté ! Adulte dans 24 h.');
    f = r.ferme;
    const at = (h: number) => etatArbre(f, 0, T0 + h * HEURE);
    expect(at(0)).toMatchObject({ etat: 'plante', arbre: 'pommier', etape: 'pousse', fruits: 0 });
    expect(at(12)).toMatchObject({ etape: 'jeuneArbre', fruits: 0 });
    expect(at(24)).toMatchObject({
      etape: 'adulte',
      fruits: 0,
      prochainFruitLe: T0 + CROISSANCE + PERIODE,
    });
    expect(at(28)).toMatchObject({ fruits: 1 });
    expect(at(36)).toMatchObject({ fruits: 3, prochainFruitLe: null });
    expect(at(500)).toMatchObject({ fruits: VERGER.fruitsMaxParArbre });
    expect(actionArbre(f, 0, T0 + 27 * HEURE)).toBeNull();
    expect(actionArbre(f, 0, T0 + 28 * HEURE)).toBe('cueillir');
    // Cueillir les 3 : le prochain fruit dans une période entière.
    const xp = f.xp;
    const c = agir(f, { type: 'cueillir', emplacement: 0 }, T0 + 500 * HEURE);
    expect(c.ok).toBe(true);
    expect(texteDe(c.message)).toBe('Cueillette : +3 au garde-manger. Miam !');
    expect(c.ferme.stock).toEqual({ pomme: 3 });
    expect(c.ferme.xp).toBe(xp + 3 * XP.recolte);
    expect(etatArbre(c.ferme, 0, T0 + 500 * HEURE)).toMatchObject({ fruits: 0 });
    expect(etatArbre(c.ferme, 0, T0 + 504 * HEURE)).toMatchObject({ fruits: 1 });
    expect(arbresVerger(c.ferme, T0).map((a) => a.index)).toEqual([0, 1, 2]);
  });

  it('cueillir avant le plafond garde le temps déjà commencé pour le fruit suivant', () => {
    let f = ok(avec(['verger', 'avant']), planterArbre(1, 'cerisier'), T0);
    const t = T0 + CROISSANCE + 2 * PERIODE + HEURE; // 2 fruits, le 3e dans 3 h
    f = ok(f, { type: 'cueillir', emplacement: 1 }, t);
    expect(f.stock).toEqual({ cerise: 2 });
    expect(etatArbre(f, 1, t)).toMatchObject({ fruits: 0, prochainFruitLe: t + 3 * HEURE });
    expect(etatArbre(f, 1, t + 3 * HEURE)).toMatchObject({ fruits: 1 });
  });

  it('garde-manger presque plein : on cueille ce qui rentre, le reste attend sur l’arbre', () => {
    let f = ok(avec(['verger', 'avant']), planterArbre(2, 'poirier'), T0);
    f = presquePlein(f, 1);
    const t = T0 + CROISSANCE + 10 * PERIODE;
    f = ok(f, { type: 'cueillir', emplacement: 2 }, t);
    expect(f.stock.poire).toBe(1);
    expect(etatArbre(f, 2, t)).toMatchObject({ fruits: VERGER.fruitsMaxParArbre - 1 });
    const plein = agir(f, { type: 'cueillir', emplacement: 2 }, t);
    expect(plein.ok).toBe(false);
    expect(texteDe(plein.message)).toBe(TEXTES_CULTURES.panier.plein);
  });

  it('refus gentils : arbre trop jeune, pas encore de fruit, place vide, déjà un arbre', () => {
    const f = ok(avec(['verger', 'gauche']), planterArbre(0), T0);
    const jeune = agir(f, { type: 'cueillir', emplacement: 0 }, T0 + 10 * HEURE);
    expect(jeune.ok).toBe(false);
    expect(texteDe(jeune.message)).toBe('Cet arbre est encore jeune. Adulte dans 14 h.');
    const rien = agir(f, { type: 'cueillir', emplacement: 0 }, T0 + CROISSANCE + HEURE);
    expect(rien.ok).toBe(false);
    expect(texteDe(rien.message)).toBe('Pas encore de fruit. Le prochain arrive dans 3 h.');
    expect(agir(f, { type: 'cueillir', emplacement: 1 }, T0).ok).toBe(false);
    const deja = agir(f, planterArbre(0, 'poirier'), T0);
    expect(deja.ok).toBe(false);
    expect(texteDe(deja.message)).toBe(TEXTES_CULTURES.verger.dejaPlante);
    expect(agir(f, planterArbre(3), T0).ok).toBe(false);
    expect(agir(f, planterArbre(1, 'bananier' as ArbreId), T0).ok).toBe(false);
    expect(agir(riche(), planterArbre(0), T0).ok).toBe(false);
  });
});

describe('donner une récolte à un cochon d’Inde', () => {
  const affame = (f: Ferme): Ferme => ({
    ...f,
    cochons: f.cochons.map((c) => ({ ...c, satiete: 50, bonheur: 50 })),
  });

  it('un légume du potager : rassasie comme les légumes, plus de bonheur ; garde-manger − 1', () => {
    const f = affame({ ...avec(['potager', 'gauche']), stock: { carotte: 2 } });
    const r = agir(f, { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'carotte' }, T0);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe('Popcorn croque sa récolte maison. Quel régal !');
    const c = r.ferme.cochons.find((x) => x.id === 'popcorn')!;
    expect(c.satiete).toBeCloseTo(50 + CAROTTE.rassasie);
    expect(c.bonheur).toBeCloseTo(50 + CAROTTE.bonheur);
    expect(r.ferme.stock.carotte).toBe(1);
    expect(r.cochonId).toBe('popcorn');
    // Ça compte comme un repas pour la quête « nourrir » (la 1re quête).
    expect(r.ferme.quete.progres).toBe(f.quete.progres + 1);
  });

  it('un fruit : friandise, gros bonheur', () => {
    const pomme = FRUITS.find((x) => x.id === 'pomme')!;
    const f = affame({ ...avec(['verger', 'gauche']), stock: { pomme: 1 } });
    const r = agir(f, { type: 'donnerRecolte', cochonId: 'chocolat', recolte: 'pomme' }, T0);
    expect(r.ok).toBe(true);
    const c = r.ferme.cochons.find((x) => x.id === 'chocolat')!;
    expect(c.bonheur).toBeCloseTo(50 + pomme.bonheur);
    expect(r.ferme.stock.pomme ?? 0).toBe(0);
    expect(panier(r.ferme).every((x) => x.n === 0)).toBe(true);
  });

  it('garde-manger vide ou plus faim : refus gentil, rien ne change', () => {
    const f = affame(avec(['potager', 'gauche']));
    const vide = agir(f, { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'salade' }, T0);
    expect(vide.ok).toBe(false);
    expect(texteDe(vide.message)).toBe('Plus de salade ! Plante-en dans un pot.');
    const g = {
      ...f,
      stock: { salade: 1 },
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100 })),
    };
    const rassasie = agir(g, { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'salade' }, T0);
    expect(rassasie.ok).toBe(false);
    expect(texteDe(rassasie.message)).toContain('n’a plus faim');
    expect(rassasie.ferme.stock.salade).toBe(1);
    const inconnu = agir(
      g,
      { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'banane' as RecolteId },
      T0,
    );
    expect(inconnu.ok).toBe(false);
  });
});

describe('étapes et durées (fonctions pures pour la scène)', () => {
  it('etapePotager et etapeArbre suivent les seuils du contenu', () => {
    expect([0, 0.24, 0.25, 0.49, 0.5, 0.99, 1].map(etapePotager)).toEqual([
      'graine',
      'graine',
      'pousse',
      'pousse',
      'moitie',
      'moitie',
      'pret',
    ]);
    expect([0, 0.49, 0.5, 0.99, 1].map(etapeArbre)).toEqual([
      'pousse',
      'pousse',
      'jeuneArbre',
      'jeuneArbre',
      'adulte',
    ]);
  });

  it('dureeCulture arrondit vers le haut, à la minute', () => {
    expect(dureeCulture(0)).toBe('1 min');
    expect(dureeCulture(29 * MIN + 1)).toBe('30 min');
    expect(dureeCulture(HEURE)).toBe('1 h');
    expect(dureeCulture(90 * MIN)).toBe('1 h 30 min');
    expect(dureeCulture(24 * HEURE)).toBe('24 h');
  });

  it('propriété : les étapes ne reculent jamais quand le temps avance', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...LEGUMES.map((l) => l.id)),
        fc.constantFrom(...ARBRES.map((a) => a.id)),
        fc.array(fc.integer({ min: 0, max: 48 * HEURE }), { minLength: 2, maxLength: 8 }),
        (legume, arbre, decalages) => {
          let f = avec(['potager', 'gauche'], ['verger', 'droite']);
          f = ok(f, planter(0, legume), T0);
          f = ok(f, planterArbre(0, arbre), T0);
          const temps = [...decalages].sort((a, b) => a - b).map((d) => T0 + d);
          const rangs = temps.map((t) => {
            const p = etatParcelle(f, 0, t);
            const a = etatArbre(f, 0, t);
            if (p.etat !== 'plante' || a.etat !== 'plante') throw new Error('vide');
            expect(p.progression).toBeGreaterThanOrEqual(0);
            expect(p.progression).toBeLessThanOrEqual(1);
            expect(a.fruits).toBeGreaterThanOrEqual(0);
            expect(a.fruits).toBeLessThanOrEqual(VERGER.fruitsMaxParArbre);
            return [p.progression, a.progression, a.fruits];
          });
          for (let k = 1; k < rangs.length; k++)
            for (let x = 0; x < 3; x++)
              expect(rangs[k]![x]!).toBeGreaterThanOrEqual(rangs[k - 1]![x]!);
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('propriété : quelles que soient les actions des cultures', () => {
  it('garde-manger en entiers, jamais au-dessus de sa capacité, fruits bornés, pièces jamais négatives, ferme valide et relue à l’identique', () => {
    const recolte = fc.constantFrom<RecolteId>(
      ...LEGUMES.map((l) => l.id),
      ...FRUITS.map((x) => x.id),
    );
    const action: fc.Arbitrary<Action> = fc.oneof(
      fc.record({
        type: fc.constant('planter' as const),
        parcelle: fc.integer({ min: -1, max: 7 }),
        legume: fc.constantFrom(...LEGUMES.map((l) => l.id)),
      }),
      fc.record({
        type: fc.constant('recolter' as const),
        parcelle: fc.integer({ min: 0, max: 6 }),
      }),
      fc.record({
        type: fc.constant('planterArbre' as const),
        emplacement: fc.integer({ min: -1, max: 3 }),
        arbre: fc.constantFrom(...ARBRES.map((a) => a.id)),
      }),
      fc.record({
        type: fc.constant('cueillir' as const),
        emplacement: fc.integer({ min: 0, max: 3 }),
      }),
      fc.record({
        type: fc.constant('donnerRecolte' as const),
        cochonId: fc.constantFrom('popcorn', 'chocolat'),
        recolte,
      }),
    );
    fc.assert(
      fc.property(
        fc.array(fc.tuple(action, fc.integer({ min: 0, max: 12 * HEURE })), { maxLength: 25 }),
        (pas) => {
          let f = avec(['potager', 'arriere'], ['verger', 'avant']);
          let t = T0;
          for (const [a, dt] of pas) {
            t += dt;
            f = agir(f, a, t).ferme;
            expect(f.pieces).toBeGreaterThanOrEqual(0);
            let total = 0;
            for (const n of Object.values(f.stock)) {
              expect(Number.isInteger(n)).toBe(true);
              expect(n).toBeGreaterThanOrEqual(1);
              total += n;
            }
            expect(total).toBeLessThanOrEqual(GARDE_MANGER.placesDepart);
            expect(f.potager).toHaveLength(PARCELLES_POTAGER.length);
            expect(f.verger).toHaveLength(EMPLACEMENTS_VERGER.length);
            for (let n = 0; n < f.verger.length; n++) {
              const e = etatArbre(f, n, t);
              if (e.etat === 'plante') {
                expect(e.fruits).toBeGreaterThanOrEqual(0);
                expect(e.fruits).toBeLessThanOrEqual(VERGER.fruitsMaxParArbre);
              }
            }
          }
          expect(FermeSchema.safeParse(f).success).toBe(true);
          expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('quatre nids : un par extension', () => {
  it('jardin, potager et verger : nid2, nid3, nid4, posés chacun dans sa bande', () => {
    const f = avec(['enclos', 'gauche'], ['potager', 'arriere'], ['verger', 'avant']);
    expect(nidsDe(f)).toEqual([
      { id: 'nid', nid: { etat: 'vide' } },
      { id: 'nid2', nid: { etat: 'vide' } },
      { id: 'nid3', nid: { etat: 'vide' } },
      { id: 'nid4', nid: { etat: 'vide' } },
    ]);
    const bandes = bandesFerme(f);
    for (const [nid, ext] of [
      ['nid2', 'enclos'],
      ['nid3', 'potager'],
      ['nid4', 'verger'],
    ] as const) {
      const b = bandes.find((x) => x.id === ext)!;
      const p = f.disposition[nid];
      expect(p.i >= b.iMin && p.i + 1 <= b.iMax && p.j >= b.jMin && p.j + 1 <= b.jMax, nid).toBe(
        true,
      );
    }
  });

  it('niveau 6 pour le potager, 8 pour le verger ; sans côté : leur côté de départ s’il est libre', () => {
    const f = creerFerme(T0);
    const xp6 = NIVEAUX.find((n) => n.niveau === 6)!.xp;
    const r5 = agir(
      { ...f, pieces: 10_000, xp: xp6 - 1 },
      { type: 'acheter', achat: 'potager' },
      T0,
    );
    expect(r5.ok).toBe(false);
    const r6 = agir({ ...f, pieces: 10_000, xp: xp6 }, { type: 'acheter', achat: 'potager' }, T0);
    expect(r6.ok).toBe(true);
    expect(r6.ferme.pieces).toBe(10_000 - ACHATS.find((a) => a.id === 'potager')!.prix);
    expect(r6.ferme.extensions).toEqual({ potager: { cote: 'arriere' } });
    expect(texteDe(r6.message)).toBe(ACHATS.find((a) => a.id === 'potager')!.achete);
    const v = agir({ ...r6.ferme, pieces: 10_000 }, { type: 'acheter', achat: 'verger' }, T0);
    expect(v.ok).toBe(false);
    const xp8 = NIVEAUX.find((n) => n.niveau === 8)!.xp;
    const v7 = agir(
      { ...r6.ferme, pieces: 10_000, xp: xp8 },
      { type: 'acheter', achat: 'verger' },
      T0,
    );
    expect(v7.ok).toBe(true);
    expect(v7.ferme.extensions.verger).toEqual({ cote: 'droite' });
    // Les trois extensions prennent trois côtés : il en reste un.
    expect(EXTENSIONS.parCote).toBe(1);
  });
});

describe('sauvegarde : champs des cultures facultatifs, réparés à la lecture', () => {
  function brute(f: Ferme): Record<string, unknown> {
    return JSON.parse(JSON.stringify(f)) as Record<string, unknown>;
  }

  it('sans `potager`, `verger`, `stock` (ancien jeu) : parcelles et arbres vides, cadeau au garde-manger', () => {
    const f = avec(['potager', 'gauche'], ['verger', 'droite']);
    const b = brute(f);
    delete b.potager;
    delete b.verger;
    delete b.stock;
    const g = migrerFerme(b)!;
    expect(g.potager).toEqual(PARCELLES_POTAGER.map(() => null));
    expect(g.verger).toEqual(EMPLACEMENTS_VERGER.map(() => null));
    expect(g.stock).toEqual(GARDE_MANGER.cadeauMigration);
    expect(FermeSchema.safeParse(b).success).toBe(true);
  });

  it('cultures sans extension achetée : oubliées ; l’ancien panier versé au garde-manger', () => {
    const f = riche();
    const b = brute(f);
    delete b.stock;
    const g = migrerFerme({
      ...b,
      potager: [{ legume: 'carotte', planteLe: T0 }],
      verger: [{ arbre: 'pommier', planteLe: T0, fruitsDepuis: T0 + CROISSANCE }],
      recoltes: { carotte: 3 },
    })!;
    expect(g.potager).toEqual([]);
    expect(g.verger).toEqual([]);
    expect(g.stock).toEqual({
      carotte: 3 + (GARDE_MANGER.cadeauMigration.carotte ?? 0),
      granules: GARDE_MANGER.cadeauMigration.granules,
    });
  });

  it('abîmés : longueur fausse, légume inconnu, heure dans le futur, stock hors bornes', () => {
    const f = avec(['potager', 'gauche'], ['verger', 'droite']);
    const g = migrerFerme({
      ...brute(f),
      potager: [
        { legume: 'carotte', planteLe: f.majLe + 10 * HEURE },
        { legume: 'courgette', planteLe: T0 },
        42,
        { legume: 'salade', planteLe: -5 },
        { legume: 'salade', planteLe: T0 - HEURE },
        null,
        { legume: 'carotte', planteLe: T0 },
        { legume: 'carotte', planteLe: T0 },
      ],
      verger: [{ arbre: 'pommier', planteLe: T0, fruitsDepuis: 'x' }, { arbre: 'sapin' }],
      stock: { carotte: -2, salade: 1000, pomme: 2.5, cerise: 4, banane: 3 },
    })!;
    expect(g).not.toBeNull();
    expect(g.potager).toEqual([
      { legume: 'carotte', planteLe: f.majLe },
      null,
      null,
      null,
      { legume: 'salade', planteLe: T0 - HEURE },
      null,
    ]);
    expect(g.verger).toEqual([
      { arbre: 'pommier', planteLe: T0, fruitsDepuis: T0 + CROISSANCE },
      null,
      null,
    ]);
    // Une sorte au-delà de la plus grande capacité possible est ramenée à elle.
    expect(g.stock).toEqual({ salade: CAPACITE_MAX, pomme: 2, cerise: 4 });
    expect(FermeSchema.safeParse(g).success).toBe(true);
    expect(migrerFerme(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('propriété : des cultures abîmées se relisent toujours en une ferme valide (point fixe)', () => {
    const junk = fc.oneof(
      fc.constant(undefined),
      fc.constant(null),
      fc.integer(),
      fc.string(),
      fc.record({
        legume: fc.oneof(fc.constantFrom('carotte', 'salade', 'pissenlit'), fc.string()),
        planteLe: fc.oneof(fc.integer(), fc.double()),
      }),
      fc.record({
        arbre: fc.oneof(fc.constantFrom('pommier', 'poirier', 'cerisier'), fc.string()),
        planteLe: fc.integer({ min: -10, max: 2 * T0 }),
        fruitsDepuis: fc.integer({ min: -10, max: 2 * T0 }),
      }),
    );
    fc.assert(
      fc.property(
        fc.array(junk, { maxLength: 9 }),
        fc.array(junk, { maxLength: 5 }),
        fc.dictionary(
          fc.constantFrom('carotte', 'pomme', 'x'),
          fc.oneof(fc.integer(), fc.string()),
        ),
        fc.boolean(),
        (potager, verger, stock, achete) => {
          const base = achete ? avec(['potager', 'gauche'], ['verger', 'droite']) : riche();
          const g = migrerFerme({ ...brute(base), potager, verger, stock });
          expect(g).not.toBeNull();
          expect(g!.potager).toHaveLength(achete ? PARCELLES_POTAGER.length : 0);
          expect(g!.verger).toHaveLength(achete ? EMPLACEMENTS_VERGER.length : 0);
          expect(FermeSchema.safeParse(g).success).toBe(true);
          expect(migrerFerme(JSON.parse(JSON.stringify(g)))).toEqual(g);
        },
      ),
      { numRuns: 80 },
    );
  });
});

describe('protocole des cultures', () => {
  it('protocol recopie le contenu : légumes, arbres, récoltes, bornes, nids, objets', () => {
    expect(LegumeIdSchema.options).toEqual(LEGUMES.map((l) => l.id));
    expect(ArbreIdSchema.options).toEqual(ARBRES.map((a) => a.id));
    expect(RecolteIdSchema.options).toEqual([...LEGUMES, ...FRUITS].map((x) => x.id));
    expect(BORNES_CULTURES).toMatchObject({
      parcelles: PARCELLES_POTAGER.length,
      arbres: EMPLACEMENTS_VERGER.length,
      pots: POTS.length,
    });
    // Borne large du protocole : au-dessus de tout stock possible d'une sorte.
    expect(BORNES_CULTURES.stockMax).toBeGreaterThanOrEqual(CAPACITE_MAX);
    expect(SorteStockSchema.options).toEqual([...SORTES_STOCK]);
    expect(PotIdSchema.options).toEqual([...POTS]);
    expect(NidIdSchema.options).toEqual([...NIDS]);
    expect([...ObjetIdSchema.options].sort()).toEqual(OBJETS_DEPLACABLES.map((o) => o.id).sort());
  });

  it('les nouvelles actions passent ; les ids inconnus et index hors bornes non', () => {
    const bonnes: unknown[] = [
      { type: 'planter', parcelle: 0, legume: 'carotte' },
      { type: 'recolter', parcelle: 5 },
      { type: 'planterArbre', emplacement: 2, arbre: 'cerisier' },
      { type: 'cueillir', emplacement: 0 },
      { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'poire' },
      { type: 'acheter', achat: 'potager', cote: 'arriere' },
      { type: 'acheter', achat: 'verger' },
      { type: 'preparerNid', miniDefiReussi: true, graine: 1, nid: 'nid4' },
      { type: 'deplacerObjet', objet: 'nid3', vers: { i: 0, j: 0 }, rotation: 0 },
    ];
    for (const a of bonnes) expect(ActionSchema.safeParse(a).success, JSON.stringify(a)).toBe(true);
    const mauvaises: unknown[] = [
      { type: 'planter', parcelle: 6, legume: 'carotte' },
      { type: 'planter', parcelle: 0, legume: 'courgette' },
      { type: 'planter', parcelle: 0.5, legume: 'carotte' },
      { type: 'recolter', parcelle: -1 },
      { type: 'planterArbre', emplacement: 3, arbre: 'pommier' },
      { type: 'cueillir' },
      { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'banane' },
    ];
    for (const a of mauvaises)
      expect(ActionSchema.safeParse(a).success, JSON.stringify(a)).toBe(false);
  });

  it('FermeSchema borne les cultures : trop de parcelles, stock au-delà de stockMax refusés', () => {
    const f = avec(['potager', 'gauche'], ['verger', 'droite']);
    expect(FermeSchema.safeParse(f).success).toBe(true);
    expect(FermeSchema.safeParse({ ...f, potager: [...f.potager, null] }).success).toBe(false);
    expect(FermeSchema.safeParse({ ...f, verger: [...f.verger, null] }).success).toBe(false);
    expect(
      FermeSchema.safeParse({ ...f, stock: { carotte: BORNES_CULTURES.stockMax + 1 } }).success,
    ).toBe(false);
    expect(FermeSchema.safeParse({ ...f, stock: { carotte: -1 } }).success).toBe(false);
    expect(
      FermeSchema.safeParse({ ...f, potager: [{ legume: 'courgette', planteLe: T0 }] }).success,
    ).toBe(false);
  });
});

describe('sauvegarde : −0 devient 0', () => {
  it('une heure de plantation à −0 se relit en 0, la ferme reste identique après JSON', () => {
    const base = avec(['potager', 'gauche'], ['verger', 'droite']);
    const g = migrerFerme({
      ...(JSON.parse(JSON.stringify(base)) as Record<string, unknown>),
      potager: [{ legume: 'carotte', planteLe: -0 }],
    });
    expect(Object.is(g!.potager[0]!.planteLe, 0)).toBe(true);
    expect(migrerFerme(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });
});

describe('les arbres du verger dans leur grand pot, déplaçables (Fabio, 19 décembre 2026)', () => {
  it.each(COTES_FERME)(
    'verger côté %s : 3 grands pots 2 × 2 en rang, rangées 1 et 2 de la bande',
    (cote) => {
      const f = avec(['verger', cote]);
      expect(objetsPresents(f)).toEqual(expect.arrayContaining([...ARBRES_POTS, 'nid4']));
      const v = bandesFerme(f).find((b) => b.id === 'verger')!;
      const arbres = arbresVerger(f, T0);
      expect(arbres.map((a) => [a.index, a.objet])).toEqual(ARBRES_POTS.map((id, n) => [n, id]));
      const pres = (c: { i: number; j: number }) =>
        cote === 'gauche'
          ? v.iMax - c.i
          : cote === 'droite'
            ? c.i - v.iMin
            : cote === 'arriere'
              ? v.jMax - c.j
              : c.j - v.jMin;
      for (const a of arbres) {
        const p = f.disposition[a.objet!];
        expect(a.case).toEqual({ i: p.i, j: p.j });
        // Le pot couvre les rangées 1 et 2 : les rangées 0 et 3 restent un passage.
        const rangs = [pres(a.case), pres({ i: a.case.i + 1, j: a.case.j + 1 })].sort();
        expect(rangs).toEqual([1, 2]);
      }
      expect(dispositionValide(f)).toBe(true);
      expect(FermeSchema.safeParse(f).success).toBe(true);
    },
  );

  it('sans verger : pas de grand pot, aucun arbre', () => {
    const f = avec(['potager', 'gauche']);
    for (const id of ARBRES_POTS) expect(objetsPresents(f)).not.toContain(id);
    expect(arbresVerger(f, T0)).toEqual([]);
  });

  it('un arbre se pose n’importe où dans la ferme, avec ses fruits ; c’est un mur', () => {
    let f = ok(avec(['verger', 'droite']), planterArbre(1, 'poirier'), T0);
    const t = T0 + CROISSANCE + 2 * PERIODE;
    expect(etatArbre(f, 1, t)).toMatchObject({ etape: 'adulte', fruits: 2 });
    // Au milieu de la ferme de la cabane, hors de la bande du verger.
    const vers = { i: 5, j: 5 };
    expect(peutPoser(f, 'arbre2', vers, 0)).toBe(true);
    f = ok(f, { type: 'deplacerObjet', objet: 'arbre2', vers, rotation: 0 }, t);
    expect(f.disposition.arbre2).toEqual({ ...vers, rotation: 0 });
    const a = arbresVerger(f, t).find((x) => x.index === 1)!;
    expect(a.case).toEqual(vers);
    expect(a.etat).toMatchObject({ arbre: 'poirier', fruits: 2 });
    expect(actionArbre(f, 1, t)).toBe('cueillir');
    // Le pot est un mur : rien ne se pose sur ses 4 cases.
    for (const c of [vers, { i: 6, j: 5 }, { i: 5, j: 6 }, { i: 6, j: 6 }]) {
      expect(peutPoser(f, 'piquou', c, 0), `${c.i},${c.j}`).toBe(false);
    }
    // Sa place dans la bande est libre : un autre objet peut s'y poser.
    const ancien = avec(['verger', 'droite']).disposition.arbre2;
    expect(peutPoser(f, 'piquou', ancien, 0)).toBe(true);
  });

  it('ancienne sauvegarde (verger sans grands pots) : les pots se posent au plus près de leur repère, le nid garde sa place', () => {
    const f = avec(['verger', 'arriere']);
    const b = JSON.parse(JSON.stringify(f)) as { disposition: Record<string, unknown> };
    for (const id of ARBRES_POTS) delete b.disposition[id];
    // Le nid du verger avait été posé au milieu de la bande, avant les pots.
    const v = bandesFerme(f).find((x) => x.id === 'verger')!;
    const milieu = { i: 3, j: v.jMin + 1, rotation: 0 };
    b.disposition.nid4 = milieu;
    const g = migrerFerme(b)!;
    expect(g).not.toBeNull();
    expect(g.disposition.nid4).toEqual(milieu);
    // Le 1er pot à son repère ; les autres au plus près (dans la bande s'il y a la place, sinon
    // dans la ferme) : la sauvegarde reste valide, rien ne se chevauche.
    expect(g.disposition.arbre1).toEqual(f.disposition.arbre1);
    expect(arbresVerger(g, T0).map((a) => a.objet)).toEqual([...ARBRES_POTS]);
    const dedans = ARBRES_POTS.filter((id) => {
      const p = g.disposition[id];
      return p.i >= v.iMin && p.i + 1 <= v.iMax && p.j >= v.jMin && p.j + 1 <= v.jMax;
    });
    expect(dedans.length).toBeGreaterThanOrEqual(2);
    expect(dispositionValide(g)).toBe(true);
  });
});

describe('les bacs du potager, déplaçables (Fabio, 19 décembre 2026)', () => {
  it('à l’achat, les 6 bacs se posent à leur repère dans la bande ; ce sont des objets', () => {
    const f = avec(['potager', 'gauche']);
    expect(objetsPresents(f)).toEqual(expect.arrayContaining([...PARCELLES, 'nid3']));
    const p = parcellesPotager(f, T0);
    expect(p.map((c) => [c.index, c.objet])).toEqual(PARCELLES.map((id, n) => [n, id]));
    for (const c of p)
      expect(c.case).toEqual({ i: f.disposition[c.objet!].i, j: f.disposition[c.objet!].j });
    expect(dispositionValide(f)).toBe(true);
  });

  it('un bac se pose n’importe où, avec ce qui y pousse ; sa place libérée accueille un objet', () => {
    let f = ok(avec(['potager', 'droite']), planter(2, 'salade'), T0);
    const ancien = f.disposition.parcelle3;
    // Une case possible dans la ferme de la cabane (hors de la bande du potager, à droite).
    const vers = casesPossibles(f, 'parcelle3', 0).find((c) => c.i >= 0 && c.i <= 5)!;
    expect(vers).toBeDefined();
    f = ok(f, { type: 'deplacerObjet', objet: 'parcelle3', vers, rotation: 0 }, T0);
    const c = parcellesPotager(f, T0).find((x) => x.index === 2)!;
    expect(c.case).toEqual(vers);
    expect(c.etat).toMatchObject({ etat: 'plante', legume: 'salade' });
    expect(peutPoser(f, 'piquou', vers, 0)).toBe(false);
    expect(peutPoser(f, 'piquou', ancien, 0)).toBe(true);
  });

  it('ancienne sauvegarde (potager sans bacs dans la disposition) : bacs posés à leur repère', () => {
    const f = avec(['potager', 'arriere']);
    const b = JSON.parse(JSON.stringify(f)) as { disposition: Record<string, unknown> };
    for (const id of PARCELLES) delete b.disposition[id];
    const g = migrerFerme(b)!;
    for (const id of PARCELLES) expect(g.disposition[id], id).toEqual(f.disposition[id]);
    expect(dispositionValide(g)).toBe(true);
  });
});
