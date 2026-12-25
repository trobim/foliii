/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACHATS,
  COTES_FERME,
  DECOR_PAR_TAILLE,
  EXTENSIONS,
  EXTENSIONS_ACHETABLES,
  NIVEAUX,
  bornesGrille,
  type AchatId,
  type CoteFerme,
} from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  bandesFerme,
  capaciteCabane,
  cheminCabane,
  cotesLibres,
  creerFerme,
  dispositionValide,
  etatAchat,
  migrerFerme,
  objetsPresents,
  portillonDe,
  rectangleFerme,
  tailleGrille,
  texteDe,
  type Ferme,
} from './index';
import { casesDe } from './placement';

const T0 = 1_000 * 3_600_000;
const JARDIN = ACHATS.find((a) => a.id === 'enclos')!;
const L = EXTENSIONS.largeur;

/** Une ferme assez riche et d'assez haut niveau pour acheter le jardin des copains. */
function riche(achats: AchatId[] = []): Ferme {
  const f = creerFerme(T0);
  const xp = NIVEAUX.find((n) => n.niveau === JARDIN.niveau)!.xp;
  return { ...f, pieces: 10_000, xp, achats };
}

const acheterJardin = (f: Ferme, cote?: CoteFerme) =>
  agir(f, { type: 'acheter', achat: 'enclos', ...(cote ? { cote } : {}) }, T0);

/** Toutes les cases d'un rectangle. */
const dansRect = (
  r: { iMin: number; iMax: number; jMin: number; jMax: number },
  c: { i: number; j: number },
) => c.i >= r.iMin && c.i <= r.iMax && c.j >= r.jMin && c.j <= r.jMax;

describe('extensions de la ferme : des bandes sur un côté entier (Fabio, 13 décembre 2026)', () => {
  it('le jardin des copains est l’achat « enclos » : niveau 5, 200 pièces, 4 places, 1 nid', () => {
    expect(JARDIN.nom).toBe('Jardin des copains');
    expect(JARDIN.niveau).toBe(5);
    expect(JARDIN.prix).toBe(200);
    expect(JARDIN.ou).toBe('extension');
    expect(JARDIN.effet).toEqual({ genre: 'places', placesEnPlus: 4, nidsEnPlus: 1 });
    expect(EXTENSIONS_ACHETABLES.map((e) => e.id)).toEqual(['enclos', 'potager', 'verger']);
    expect(EXTENSIONS_ACHETABLES[0]!.genre).toBe('copains');
  });

  it('une ferme neuve : le rectangle est la ferme de la cabane, tous les côtés sont libres', () => {
    const f = creerFerme(T0);
    const { min, max } = bornesGrille(tailleGrille(f));
    expect(rectangleFerme(f)).toEqual({ iMin: min, iMax: max, jMin: min, jMax: max });
    expect(bandesFerme(f)).toEqual([]);
    expect(cotesLibres(f)).toEqual(COTES_FERME);
    expect(f.extensions).toEqual({});
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });

  it.each(COTES_FERME)('acheter le jardin côté %s agrandit ce côté-là seulement', (cote) => {
    const f = riche();
    const avant = rectangleFerme(f);
    const r = acheterJardin(f, cote);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(f.pieces - JARDIN.prix);
    expect(r.ferme.extensions).toEqual({ enclos: { cote } });
    const apres = rectangleFerme(r.ferme);
    expect(apres).toEqual({
      iMin: avant.iMin - (cote === 'gauche' ? L : 0),
      iMax: avant.iMax + (cote === 'droite' ? L : 0),
      jMin: avant.jMin - (cote === 'arriere' ? L : 0),
      jMax: avant.jMax + (cote === 'avant' ? L : 0),
    });
    const [bande] = bandesFerme(r.ferme);
    expect(bande).toMatchObject({ id: 'enclos', genre: 'copains', cote, rang: 0 });
    // La bande prend toute la longueur du côté, sur L cases de large.
    const largeur = bande!.iMax - bande!.iMin + 1;
    const profondeur = bande!.jMax - bande!.jMin + 1;
    if (cote === 'gauche' || cote === 'droite') {
      expect(largeur).toBe(L);
      expect([bande!.jMin, bande!.jMax]).toEqual([apres.jMin, apres.jMax]);
    } else {
      expect(profondeur).toBe(L);
      expect([bande!.iMin, bande!.iMax]).toEqual([apres.iMin, apres.iMax]);
    }
    expect(cotesLibres(r.ferme)).toEqual(COTES_FERME.filter((c) => c !== cote));
    expect(dispositionValide(r.ferme)).toBe(true);
    expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
    expect(texteDe(r.message)).toBe(JARDIN.achete);
  });

  it('sans côté choisi (ancien jeu) : le côté de départ du contenu', () => {
    const r = acheterJardin(riche());
    expect(r.ok).toBe(true);
    expect(r.ferme.extensions.enclos).toEqual({ cote: EXTENSIONS_ACHETABLES[0]!.coteDepart });
  });

  it('un côté invalide est refusé gentiment, ferme inchangée', () => {
    const f = riche();
    const r = agir(f, { type: 'acheter', achat: 'enclos', cote: 'dessus' as CoteFerme }, T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.pieces).toBe(f.pieces);
    expect(r.ferme.achats).not.toContain('enclos');
    expect(texteDe(r.message).length).toBeGreaterThan(0);
  });

  it('« pas de place » n’existe plus pour une extension : disponible dès le niveau et les pièces', () => {
    expect(etatAchat(creerFerme(T0), 'enclos').etat).toBe('niveau');
    expect(etatAchat(riche(), 'enclos')).toEqual({ etat: 'disponible', prix: JARDIN.prix });
    expect(etatAchat({ ...riche(), pieces: 0 }, 'enclos').etat).toBe('pasAssez');
  });

  it('+4 places à la ferme', () => {
    const f = riche();
    expect(capaciteCabane(acheterJardin(f, 'droite').ferme)).toBe(capaciteCabane(f) + 4);
  });

  it('le portillon suit le bord de devant quand on agrandit devant (et seulement alors)', () => {
    for (const cote of COTES_FERME) {
      const f = acheterJardin(riche(), cote).ferme;
      const [pi, pj] = DECOR_PAR_TAILLE[tailleGrille(f)]!.portillon;
      expect(portillonDe(f)).toEqual({ i: pi, j: pj + (cote === 'avant' ? L : 0) });
      expect(portillonDe(f).j).toBe(rectangleFerme(f).jMax);
      // Le chemin de la cabane finit toujours au portillon.
      expect(cheminCabane(f).at(-1)).toEqual(portillonDe(f));
    }
  });

  it('l’achat ne déplace aucun objet déjà posé ; le 2e nid est posé dans la bande achetée', () => {
    for (const cote of COTES_FERME) {
      const f = riche();
      const g = acheterJardin(f, cote).ferme;
      for (const id of objetsPresents(f)) expect(g.disposition[id], id).toEqual(f.disposition[id]);
      expect(objetsPresents(g)).toContain('nid2');
      const bande = bandesFerme(g)[0]!;
      const p = g.disposition.nid2;
      for (const c of casesDe('nid2', p, p.rotation, tailleGrille(g))) {
        expect(dansRect(bande, c), `${cote} ${c.i},${c.j}`).toBe(true);
      }
    }
  });

  it('les achats de cabane après le jardin gardent une disposition valide (bandes repoussées)', () => {
    let f = acheterJardin(riche(), 'avant').ferme;
    for (const id of ['cabane', 'cabaneEtage', 'cabaneManoir'] as const) {
      const r = agir({ ...f, xp: 1_000_000, pieces: 10_000 }, { type: 'acheter', achat: id }, T0);
      expect(r.ok, id).toBe(true);
      f = r.ferme;
      expect(dispositionValide(f), id).toBe(true);
      const { min, max } = bornesGrille(tailleGrille(f));
      expect(rectangleFerme(f)).toEqual({ iMin: min, iMax: max, jMin: min, jMax: max + L });
      expect(portillonDe(f).j).toBe(max + L);
    }
  });

  it('un côté déjà pris est refusé (une extension par côté pour l’instant)', () => {
    const f = acheterJardin(riche(), 'gauche').ferme;
    expect(cotesLibres(f)).not.toContain('gauche');
    expect(EXTENSIONS.parCote).toBe(1);
    // cadeauxNiveau : les cadeaux de niveau (N8+) sont déjà donnés, les pièces ne bougent pas.
    const xp = NIVEAUX.at(-1)!.xp;
    const g = { ...f, xp, pieces: 10_000, cadeauxNiveau: NIVEAUX.length };
    const r = agir(g, { type: 'acheter', achat: 'potager', cote: 'gauche' }, T0);
    expect(r.ok).toBe(false);
    expect(texteDe(r.message)).toBe('Ce côté est déjà pris ! Choisis un autre panneau.');
    expect(r.ferme.achats).not.toContain('potager');
    expect(r.ferme.pieces).toBe(g.pieces);
  });

  it('propriété : quel que soit le côté et la cabane, le rectangle contient la ferme de la cabane et toutes les poses', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...COTES_FERME),
        fc.integer({ min: 0, max: 3 }),
        fc.boolean(),
        (cote, niveaux, cabaneDAbord) => {
          const cabanes = (['cabane', 'cabaneEtage', 'cabaneManoir'] as const).slice(0, niveaux);
          let f = riche();
          const etapes: (AchatId | 'jardin')[] = cabaneDAbord
            ? [...cabanes, 'jardin']
            : ['jardin', ...cabanes];
          for (const e of etapes) {
            const r =
              e === 'jardin'
                ? acheterJardin(f, cote)
                : agir({ ...f, xp: 1_000_000, pieces: 10_000 }, { type: 'acheter', achat: e }, T0);
            expect(r.ok).toBe(true);
            f = r.ferme;
          }
          const rect = rectangleFerme(f);
          const { min, max } = bornesGrille(tailleGrille(f));
          expect(rect.iMin).toBeLessThanOrEqual(min);
          expect(rect.jMax).toBeGreaterThanOrEqual(max);
          expect((rect.iMax - rect.iMin + 1) * (rect.jMax - rect.jMin + 1)).toBe(
            (max - min + 1) * (max - min + 1 + L),
          );
          expect(dispositionValide(f)).toBe(true);
          for (const id of objetsPresents(f)) {
            const p = f.disposition[id];
            for (const c of casesDe(id, p, p.rotation, tailleGrille(f))) {
              expect(dansRect(rect, c)).toBe(true);
            }
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe('sauvegardes d’avant les bandes (PR 93 : zones en grille, pré des copains)', () => {
  /** Une ferme v6 de la PR 93, telle qu'en base : `zones`, `enclos: true`, pas de nid2. */
  function vieille(zone: { colonne: number; rangee: number } | undefined): unknown {
    const f = riche(['enclos']);
    const brut = JSON.parse(JSON.stringify(f)) as Record<string, unknown>;
    delete brut.extensions;
    delete brut.nidsEnPlus;
    delete (brut.disposition as Record<string, unknown>).nid2;
    if (zone) brut.zones = { enclos: zone };
    brut.cochons = (brut.cochons as Record<string, unknown>[]).map((c) => ({ ...c, enclos: true }));
    return brut;
  }

  it.each([
    [{ colonne: -1, rangee: 0 }, 'gauche'],
    [{ colonne: 0, rangee: -1 }, 'arriere'],
    [{ colonne: 1, rangee: 0 }, 'droite'],
    [{ colonne: 0, rangee: 1 }, 'avant'],
  ] as const)('la zone %o devient le côté %s', (zone, cote) => {
    const f = migrerFerme(vieille(zone))!;
    expect(f).not.toBeNull();
    expect(f.extensions).toEqual({ enclos: { cote } });
    expect(f.cochons.every((c) => !('enclos' in c))).toBe(true);
    expect(objetsPresents(f)).toContain('nid2');
    expect(f.nidsEnPlus).toEqual({ nid2: { etat: 'vide' } });
    expect(dispositionValide(f)).toBe(true);
    const bande = bandesFerme(f)[0]!;
    const p = f.disposition.nid2;
    for (const c of casesDe('nid2', p, p.rotation, tailleGrille(f))) {
      expect(dansRect(bande, c)).toBe(true);
    }
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });

  it('une zone loin de la ferme, abîmée ou absente : le côté de départ', () => {
    for (const zone of [{ colonne: -2, rangee: 1 }, { colonne: 'x', rangee: 0 }, undefined]) {
      const f = migrerFerme(vieille(zone as { colonne: number; rangee: number }))!;
      expect(f.extensions).toEqual({ enclos: { cote: EXTENSIONS_ACHETABLES[0]!.coteDepart } });
    }
  });

  it('`extensions` abîmé : côté de départ ; extension pas achetée : oubliée', () => {
    const brut = vieille(undefined) as Record<string, unknown>;
    brut.extensions = { enclos: { cote: 'dessus' } };
    expect(migrerFerme(brut)!.extensions).toEqual({
      enclos: { cote: EXTENSIONS_ACHETABLES[0]!.coteDepart },
    });
    const sansAchat = { ...brut, achats: [], extensions: { enclos: { cote: 'droite' } } };
    expect(migrerFerme(sansAchat)!.extensions).toEqual({});
  });

  it('propriété : des extensions, zones et nids abîmés se relisent toujours en une ferme valide', () => {
    const junk = fc.oneof(
      fc.constant(undefined),
      fc.constant(null),
      fc.integer(),
      fc.string(),
      fc.record({ cote: fc.oneof(fc.constantFrom(...COTES_FERME), fc.string()) }),
      fc.record({
        colonne: fc.integer({ min: -3, max: 3 }),
        rangee: fc.integer({ min: -3, max: 3 }),
      }),
      fc.record({ etat: fc.constantFrom('vide', 'prepare', 'occupe', 'x'), graine: fc.integer() }),
    );
    fc.assert(
      fc.property(junk, junk, junk, fc.boolean(), (ext, zone, nid2, achete) => {
        const brut = vieille(undefined) as Record<string, unknown>;
        const lu = migrerFerme({
          ...brut,
          achats: achete ? ['enclos'] : [],
          extensions: { enclos: ext },
          zones: { enclos: zone },
          nidsEnPlus: { nid2 },
        });
        expect(lu).not.toBeNull();
        const f = lu!;
        expect(Object.keys(f.extensions)).toEqual(achete ? ['enclos'] : []);
        expect(Object.keys(f.nidsEnPlus)).toEqual(achete ? ['nid2'] : []);
        expect(dispositionValide(f)).toBe(true);
        expect(FermeSchema.safeParse(f).success).toBe(true);
        // Relire une ferme déjà relue ne change rien.
        expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
      }),
      { numRuns: 80 },
    );
  });

  it('une ferme migrée se relit à l’identique (point fixe)', () => {
    const f = migrerFerme(vieille({ colonne: 0, rangee: 1 }))!;
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });
});

describe('protocole des extensions', () => {
  it('acheter avec un côté ; les vieilles actions du pré ne passent plus', () => {
    expect(
      ActionSchema.safeParse({ type: 'acheter', achat: 'enclos', cote: 'droite' }).success,
    ).toBe(true);
    expect(ActionSchema.safeParse({ type: 'acheter', achat: 'enclos', cote: 'haut' }).success).toBe(
      false,
    );
    expect(
      ActionSchema.safeParse({ type: 'enclos', cochonId: 'popcorn', dedans: true }).success,
    ).toBe(false);
    expect(
      ActionSchema.safeParse({
        type: 'deplacerZone',
        zone: 'enclos',
        vers: { colonne: -1, rangee: 0 },
      }).success,
    ).toBe(false);
  });
});
