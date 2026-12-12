/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  CASES_INTERDITES,
  GRILLE,
  OBJETS_DEPLACABLES,
  TEXTES_PLACEMENT,
  type AchatId,
  type ObjetId,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  casesDe,
  casesPossibles,
  creerFerme,
  deplacerObjet,
  dispositionDepart,
  migrerFerme,
  objetsPresents,
  peutPoser,
  texteDe,
  type CaseFerme,
  type Ferme,
} from './index';
import { acheter } from './achats';

const HEURE = 60 * 60 * 1_000;
const T0 = 1_000 * HEURE;

const objet = (id: ObjetId) => OBJETS_DEPLACABLES.find((o) => o.id === id)!;
const depart = (id: ObjetId): CaseFerme => objet(id).caseDepart;
const interdite = (c: CaseFerme) => CASES_INTERDITES.some(([i, j]) => i === c.i && j === c.j);
const cle = (c: CaseFerme) => `${c.i},${c.j}`;

/** Une ferme sans arrivée ni envie prévue avant longtemps. */
function calme(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    marche: {
      ...f.marche,
      prochaineArriveeLe: t + 1_000 * HEURE,
      prochaineEnvieLe: t + 1_000 * HEURE,
    },
  };
}

const avecAchats = (f: Ferme, ...achats: AchatId[]): Ferme => ({ ...f, achats });
/** Riche et haut niveau : tout achat « emplacement » est disponible. */
const riche = (f: Ferme): Ferme => ({ ...f, pieces: 10_000, xp: 10_000 });
const pose = (f: Ferme, id: ObjetId, c: CaseFerme): Ferme => ({
  ...f,
  disposition: { ...f.disposition, [id]: c },
});

/** Toutes les cases couvertes par les objets présents. */
function casesOccupees(f: Ferme): string[] {
  return objetsPresents(f).flatMap((id) => casesDe(id, f.disposition[id]).map(cle));
}

/** Invariant : les objets présents sont dans la grille, hors cases interdites, sans chevauchement. */
function dispositionValide(f: Ferme): boolean {
  const occupees = casesOccupees(f);
  if (new Set(occupees).size !== occupees.length) return false;
  return objetsPresents(f).every((id) =>
    casesDe(id, f.disposition[id]).every(
      (c) => c.i >= 0 && c.j >= 0 && c.i < GRILLE.colonnes && c.j < GRILLE.rangees && !interdite(c),
    ),
  );
}

describe('ferme v6 : disposition', () => {
  it('une nouvelle ferme est une v6, chaque objet sur sa case de départ', () => {
    const f = creerFerme(T0);
    expect(f.version).toBe(6);
    for (const o of OBJETS_DEPLACABLES) expect(f.disposition[o.id]).toEqual(o.caseDepart);
    expect(dispositionDepart()).toEqual(f.disposition);
    expect(FermeSchema.parse(f)).toEqual(f);
    expect(dispositionValide(f)).toBe(true);
  });

  it('une v5 devient une v6 avec les cases de départ, sans rien toucher d’autre', () => {
    const f = { ...calme(), pieces: 42, achats: ['mangeoire'] as AchatId[] };
    const v5: Record<string, unknown> = { ...f, version: 5 };
    delete v5.disposition;
    const lue = migrerFerme(JSON.parse(JSON.stringify(v5)))!;
    expect(lue).not.toBeNull();
    expect(lue.version).toBe(6);
    expect(lue.disposition).toEqual(dispositionDepart());
    expect(lue).toEqual(f);
    expect(FermeSchema.parse(lue)).toEqual(lue);
  });

  it('une v1 et une v4 passent aussi par la v6', () => {
    const v1 = {
      version: 1,
      creeLe: T0,
      majLe: T0,
      proprete: 90,
      champignons: 2,
      champignonsMajLe: T0,
      visites: 3,
      cochons: [],
    };
    expect(migrerFerme(v1)!.version).toBe(6);
    const v4: Record<string, unknown> = { ...creerFerme(T0), version: 4 };
    for (const k of ['pieces', 'xp', 'achats', 'villageois', 'envie', 'quete', 'marche']) {
      delete v4[k];
    }
    delete v4.disposition;
    const lue = migrerFerme(v4)!;
    expect(lue.version).toBe(6);
    expect(lue.disposition).toEqual(dispositionDepart());
  });

  it('une v6 se relit telle quelle (objet déplacé compris)', () => {
    const f = pose(calme(), 'foin', { i: 7, j: 6 });
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });

  it('une case abîmée ou absente reprend sa case de départ ; un objet inconnu est oublié', () => {
    const f = calme();
    const brute = JSON.parse(JSON.stringify(f));
    brute.disposition.foin = { i: 'x', j: 2 };
    delete brute.disposition.gamelle;
    brute.disposition.fusee = { i: 1, j: 1 };
    const lue = migrerFerme(brute)!;
    expect(lue.disposition).toEqual(dispositionDepart());
  });

  it('une disposition qui n’est pas un objet rend la sauvegarde abîmée', () => {
    expect(migrerFerme({ ...calme(), disposition: 3 })).toBeNull();
    expect(migrerFerme({ ...calme(), disposition: null })).toBeNull();
  });

  it('une v6 où deux objets présents se chevauchent est réparée (propriété)', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            i: fc.integer({ min: -2, max: 9 }),
            j: fc.integer({ min: -2, max: 9 }),
          }),
          { minLength: 5, maxLength: 5 },
        ),
        fc.subarray(['mangeoire', 'abreuvoir'] as AchatId[]),
        (cases, achats) => {
          const f = avecAchats(calme(), ...achats);
          const disposition = Object.fromEntries(
            OBJETS_DEPLACABLES.map((o, k) => [o.id, cases[k]!]),
          );
          const lue = migrerFerme(JSON.parse(JSON.stringify({ ...f, disposition })));
          expect(lue).not.toBeNull();
          expect(dispositionValide(lue!)).toBe(true);
          expect(FermeSchema.safeParse(lue).success).toBe(true);
        },
      ),
    );
  });

  it('protocol refuse une case hors de la grille ou non entière', () => {
    const f = calme();
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 8, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: -1, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 1.5, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse({ ...f, version: 5 }).success).toBe(false);
  });
});

describe('objetsPresents', () => {
  it('foin, gamelle et biberon au départ', () => {
    expect(objetsPresents(calme())).toEqual(['foin', 'gamelle', 'biberon']);
  });
  it('la mangeoire remplace foin et gamelle ; l’abreuvoir remplace le biberon', () => {
    expect(objetsPresents(avecAchats(calme(), 'mangeoire'))).toEqual(['biberon', 'mangeoire']);
    expect(objetsPresents(avecAchats(calme(), 'abreuvoir'))).toEqual([
      'foin',
      'gamelle',
      'abreuvoir',
    ]);
    expect(objetsPresents(avecAchats(calme(), 'mangeoire', 'abreuvoir', 'cabane'))).toEqual([
      'mangeoire',
      'abreuvoir',
    ]);
  });
});

describe('casesDe', () => {
  it('une case pour un objet 1×1, deux cases selon i pour la mangeoire', () => {
    expect(casesDe('foin', { i: 6, j: 1 })).toEqual([{ i: 6, j: 1 }]);
    expect(casesDe('mangeoire', { i: 5, j: 1 })).toEqual([
      { i: 5, j: 1 },
      { i: 6, j: 1 },
    ]);
  });
});

describe('peutPoser', () => {
  const f = calme();

  it('une case libre de la grille : oui', () => {
    expect(peutPoser(f, 'foin', { i: 7, j: 7 })).toBe(true);
    expect(peutPoser(f, 'foin', { i: 6, j: 5 })).toBe(true);
  });

  it('sa propre case : oui (il ne se gêne pas lui-même)', () => {
    expect(peutPoser(f, 'foin', depart('foin'))).toBe(true);
  });

  it('jamais sur une case interdite (cabane, nid, chemin, Piquou)', () => {
    for (const [i, j] of CASES_INTERDITES) {
      expect(peutPoser(f, 'foin', { i, j })).toBe(false);
    }
  });

  it('jamais hors de la grille ni entre deux cases', () => {
    expect(peutPoser(f, 'foin', { i: -1, j: 5 })).toBe(false);
    expect(peutPoser(f, 'foin', { i: 5, j: -1 })).toBe(false);
    expect(peutPoser(f, 'foin', { i: GRILLE.colonnes, j: 5 })).toBe(false);
    expect(peutPoser(f, 'foin', { i: 5, j: GRILLE.rangees })).toBe(false);
    expect(peutPoser(f, 'foin', { i: 5.5, j: 5 })).toBe(false);
    expect(peutPoser(f, 'foin', { i: Number.NaN, j: 5 })).toBe(false);
  });

  it('jamais sur un autre objet présent', () => {
    expect(peutPoser(f, 'foin', depart('gamelle'))).toBe(false);
    expect(peutPoser(f, 'gamelle', depart('biberon'))).toBe(false);
  });

  it('un objet absent (remplacé) ne gêne pas', () => {
    const g = avecAchats(calme(), 'mangeoire');
    // La mangeoire est en (5, 1)-(6, 1) ; la gamelle, partie, était en (5, 2).
    expect(peutPoser(g, 'biberon', depart('gamelle'))).toBe(true);
    expect(peutPoser(g, 'biberon', { i: 6, j: 1 })).toBe(false);
  });

  it('mangeoire 2×1 : pas au bord droit (elle dépasserait), oui juste avant', () => {
    const g = avecAchats(calme(), 'mangeoire');
    expect(peutPoser(g, 'mangeoire', { i: GRILLE.colonnes - 1, j: 5 })).toBe(false);
    expect(peutPoser(g, 'mangeoire', { i: GRILLE.colonnes - 2, j: 5 })).toBe(true);
  });

  it('mangeoire 2×1 : refusée si sa 2e case est interdite ou prise', () => {
    const g = avecAchats(calme(), 'mangeoire');
    // (0, 3)+(1, 3) touche le chemin ; (2, 3)+(3, 3) sont libres.
    expect(peutPoser(g, 'mangeoire', { i: 0, j: 3 })).toBe(false);
    expect(peutPoser(g, 'mangeoire', { i: 2, j: 3 })).toBe(true);
    // Le biberon est en (5, 0) : (5, 0)+(6, 0) le touche ; (6, 0)+(7, 0) sont libres.
    expect(peutPoser(g, 'mangeoire', { i: 5, j: 0 })).toBe(false);
    expect(peutPoser(g, 'mangeoire', { i: 6, j: 0 })).toBe(true);
  });
});

describe('casesPossibles', () => {
  it('toutes les cases où peutPoser dit oui, et seulement elles', () => {
    for (const achats of [[], ['mangeoire'], ['mangeoire', 'abreuvoir']] as AchatId[][]) {
      const f = avecAchats(calme(), ...achats);
      for (const id of OBJETS_DEPLACABLES.map((o) => o.id)) {
        const possibles = casesPossibles(f, id);
        const attendues: CaseFerme[] = [];
        for (let j = 0; j < GRILLE.rangees; j++) {
          for (let i = 0; i < GRILLE.colonnes; i++) {
            if (peutPoser(f, id, { i, j })) attendues.push({ i, j });
          }
        }
        expect(possibles).toEqual(attendues);
      }
    }
  });

  it('jamais une case interdite, toujours dans la grille', () => {
    const f = avecAchats(calme(), 'mangeoire');
    for (const c of casesPossibles(f, 'mangeoire')) {
      for (const x of casesDe('mangeoire', c)) {
        expect(interdite(x)).toBe(false);
        expect(x.i).toBeLessThan(GRILLE.colonnes);
      }
    }
  });
});

describe('deplacerObjet', () => {
  it('pose l’objet sur une case libre, avec le message « posé »', () => {
    const r = deplacerObjet(calme(), 'foin', { i: 7, j: 6 });
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.foin).toEqual({ i: 7, j: 6 });
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.pose);
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('refuse une case prise, interdite ou hors grille : ferme inchangée, message « refusé »', () => {
    const f = calme();
    for (const c of [depart('gamelle'), { i: 0, j: 0 }, { i: 8, j: 1 }, { i: 6.5, j: 3 }]) {
      const r = deplacerObjet(f, 'foin', c);
      expect(r.ok).toBe(false);
      expect(r.ferme).toBe(f);
      expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.refuse);
    }
  });

  it('refuse un objet qui n’est pas là (mangeoire pas achetée, foin remplacé)', () => {
    const f = calme();
    expect(deplacerObjet(f, 'mangeoire', { i: 6, j: 5 }).ok).toBe(false);
    const g = avecAchats(f, 'mangeoire');
    const r = deplacerObjet(g, 'foin', { i: 6, j: 5 });
    expect(r.ok).toBe(false);
    expect(r.ferme).toBe(g);
  });

  it('passe par agir (action « deplacerObjet ») et par ActionSchema', () => {
    const action = { type: 'deplacerObjet' as const, objet: 'foin' as const, vers: { i: 7, j: 6 } };
    expect(ActionSchema.parse(action)).toEqual(action);
    expect(ActionSchema.safeParse({ ...action, vers: { i: 9, j: 0 } }).success).toBe(false);
    const r = agir(calme(), action, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.foin).toEqual({ i: 7, j: 6 });
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.pose);
    const refus = agir(calme(), { ...action, vers: { i: 0, j: 0 } }, T0);
    expect(refus.ok).toBe(false);
    expect(refus.ferme.disposition.foin).toEqual(depart('foin'));
  });

  it('les objets ne se chevauchent jamais, quels que soient les déplacements (propriété)', () => {
    const ids = OBJETS_DEPLACABLES.map((o) => o.id);
    fc.assert(
      fc.property(
        fc.subarray(['mangeoire', 'abreuvoir'] as AchatId[]),
        fc.array(
          fc.record({
            objet: fc.constantFrom(...ids),
            i: fc.integer({ min: -1, max: 8 }),
            j: fc.integer({ min: -1, max: 8 }),
          }),
          { maxLength: 30 },
        ),
        (achats, coups) => {
          let f = avecAchats(calme(), ...achats);
          for (const c of coups) {
            const r = deplacerObjet(f, c.objet, { i: c.i, j: c.j });
            if (r.ok) expect(r.ferme.disposition[c.objet]).toEqual({ i: c.i, j: c.j });
            else expect(r.ferme).toBe(f);
            f = r.ferme;
            expect(dispositionValide(f)).toBe(true);
          }
          expect(FermeSchema.safeParse(f).success).toBe(true);
        },
      ),
    );
  });
});

describe('acheter : l’objet acheté prend la place de ce qu’il remplace', () => {
  it('mangeoire sans rien bouger : sa case de départ (5, 1)-(6, 1)', () => {
    const r = acheter(riche(calme()), 'mangeoire');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 5, j: 1 });
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('gamelle déplacée, foin resté : la mangeoire part de la case du foin (6, 1)-(7, 1)', () => {
    const f = pose(riche(calme()), 'gamelle', { i: 6, j: 5 });
    expect(acheter(f, 'mangeoire').ferme.disposition.mangeoire).toEqual({ i: 6, j: 1 });
  });

  it('le foin déplacé : la mangeoire reprend la place du foin', () => {
    const f = pose(riche(calme()), 'foin', { i: 5, j: 5 });
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 5, j: 5 });
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('foin au bord droit : la mangeoire se décale d’une case vers la gauche', () => {
    const f = pose(riche(calme()), 'foin', { i: 7, j: 5 });
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 6, j: 5 });
  });

  it('place du foin trop étroite : celle de la gamelle', () => {
    // Foin en (2, 3), biberon à sa droite en (3, 3).
    let f = pose(riche(calme()), 'foin', { i: 2, j: 3 });
    f = pose(f, 'biberon', { i: 3, j: 3 });
    // (1, 3) est sur le chemin : ni (2, 3) ni (1, 3) ne vont. La gamelle est en (5, 2).
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 5, j: 2 });
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('décalage d’une case vers la gauche seulement si la place du foin ne suffit pas', () => {
    let f = pose(riche(calme()), 'foin', { i: 3, j: 6 });
    f = pose(f, 'gamelle', { i: 3, j: 6 });
    f = pose(f, 'biberon', { i: 4, j: 6 });
    // Candidats : (3, 6) [touche le biberon en (4, 6)], (2, 6) [(2, 6)+(3, 6) libres] → (2, 6).
    expect(acheter(f, 'mangeoire').ferme.disposition.mangeoire).toEqual({ i: 2, j: 6 });
    // Biberon en (2, 6) : (3, 6)+(4, 6) libres → (3, 6).
    const g = pose(f, 'biberon', { i: 2, j: 6 });
    expect(acheter(g, 'mangeoire').ferme.disposition.mangeoire).toEqual({ i: 3, j: 6 });
  });

  it('les deux places reprises prises : case libre la plus proche (départage par j puis i)', () => {
    // Foin et gamelle en (7, 6) ; biberon en (6, 6) : (7, 6) dépasse, (6, 6) touche le biberon.
    let f = pose(riche(calme()), 'foin', { i: 7, j: 6 });
    f = pose(f, 'gamelle', { i: 7, j: 6 });
    f = pose(f, 'biberon', { i: 6, j: 6 });
    // Distance 1 de (7, 6) : (7, 5) dépasse, (6, 6) prise, (7, 7) dépasse → distance 2 :
    // (6, 5) [libre : (6, 5)+(7, 5)] et (6, 7) [(6, 7)+(7, 7) libres] → départage par j : (6, 5).
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 6, j: 5 });
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('abreuvoir : prend la case du biberon déplacé', () => {
    const f = pose(riche(calme()), 'biberon', { i: 6, j: 6 });
    const r = acheter(f, 'abreuvoir');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.abreuvoir).toEqual({ i: 6, j: 6 });
  });

  it('l’achat n’est jamais bloqué et la disposition reste valide (propriété)', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ i: fc.integer({ min: 0, max: 7 }), j: fc.integer({ min: 0, max: 7 }) }),
          { minLength: 3, maxLength: 3 },
        ),
        (cases) => {
          let f = riche(calme());
          (['foin', 'gamelle', 'biberon'] as ObjetId[]).forEach((id, k) => {
            const r = deplacerObjet(f, id, cases[k]!);
            f = r.ferme;
          });
          const r = acheter(f, 'mangeoire');
          expect(r.ok).toBe(true);
          expect(dispositionValide(r.ferme)).toBe(true);
          const r2 = acheter(riche(r.ferme), 'abreuvoir');
          expect(r2.ok).toBe(true);
          expect(dispositionValide(r2.ferme)).toBe(true);
        },
      ),
    );
  });

  it('un achat sans objet (cabane) ne touche pas la disposition', () => {
    const f = riche(calme());
    const r = acheter(f, 'cabane');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition).toEqual(f.disposition);
  });
});
