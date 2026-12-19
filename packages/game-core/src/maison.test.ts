/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  CONFORT,
  EMPRISE_SOL_PAR_TAILLE,
  ETAGES_MAISON,
  MODULES_MAISON,
  NIVEAUX,
  PLACES_PAR_DORMIR,
  SORTES_MODULES,
  TEXTES_MAISON,
  TEXTES_PLACEMENT,
  TUNNELS_MAX,
  modeleModule,
  type AchatId,
  type EtageMaison,
  type SorteModule,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  bilanAbsence,
  capaciteCabane,
  casesAtteignablesAvec,
  casesPossibles,
  cheminCabane,
  confortFerme,
  creerFerme,
  deplacerObjet,
  dispositionValide,
  empriseSol,
  etagesDebloques,
  evenementsEntre,
  migrerFerme,
  modulesMaison,
  modulesOfferts,
  noeudsTournes,
  nouvelleVisite,
  plafondSol,
  posesPossibles,
  poserModule,
  retirerModule,
  texteDe,
  verifierModule,
  verifierPose,
  voisinsMaison,
  type Ferme,
  type ModuleMaison,
  type PoseModule,
} from './index';
import { acheter, tailleGrille } from './achats';
import { casesModule, maisonTournee } from './maisonCases';
import { reparerMaison } from './maison';
import { reparerDisposition } from './placement';

const HEURE = 60 * 60 * 1_000;
const T0 = 1_000 * HEURE;
const xpDu = (niveau: number) => NIVEAUX.find((n) => n.niveau === niveau)!.xp;
const prix = (s: SorteModule) => modeleModule(s).prix;
const cle = (c: { i: number; j: number }) => `${c.i},${c.j}`;

/**
 * Le garde-manger et ses deux petits pots (19 décembre 2026) partent au milieu de la ferme, à
 * gauche du nid ((2, 4)-(3, 4), (2, 5), (3, 5)) : là où ces tests déplacent et tournent toute la
 * maison. Ils les rangent d'abord vers le coin de devant à droite (la plus grande somme i + j),
 * pour garder les places qu'ils décrivent. La règle est la même : on déplace un objet.
 */
function ecarterGardeMangerEtPots(f: Ferme): Ferme {
  let g = f;
  for (const objet of ['gardeManger', 'pot1', 'pot2'] as const) {
    const loin = casesPossibles(g, objet, 0).sort((a, b) => b.i + b.j - (a.i + a.j))[0]!;
    const r = deplacerObjet(g, objet, loin, 0);
    expect(r.ok, objet).toBe(true);
    g = r.ferme;
  }
  return g;
}

/** Une ferme sans arrivée ni envie prévue avant longtemps, à ce niveau, riche. */
function ferme(niveau = 4, pieces = 10_000): Ferme {
  const f = ecarterGardeMangerEtPots(creerFerme(T0));
  return {
    ...f,
    xp: xpDu(niveau),
    pieces,
    cadeauxNiveau: niveau,
    marche: {
      ...f.marche,
      prochaineArriveeLe: T0 + 1_000 * HEURE,
      prochaineEnvieLe: T0 + 1_000 * HEURE,
    },
  };
}

/** Pose avec la vraie règle et exige que ça passe. */
function pose(f: Ferme, sorte: SorteModule, i: number, j: number, etage: EtageMaison = 1): Ferme {
  const r = poserModule(f, { sorte, i, j, etage });
  expect(r.ok, `${sorte} ${i},${j} étage ${etage} : ${texteDe(r.message)}`).toBe(true);
  return r.ferme;
}

/** La raison d'un refus (ou 'ok'). */
const raison = (f: Ferme, p: PoseModule) => {
  const v = verifierModule(f, p);
  return v.ok ? 'ok' : v.raison;
};

/** Une maison posée telle quelle, sans vérifier (pour préparer une situation). */
const avecMaison = (f: Ferme, modules: ModuleMaison[], offerts?: number): Ferme => ({
  ...f,
  maison: offerts === undefined ? { modules } : { modules, offerts },
});

/** Agrandit le terrain (achats de la cabane, dans l'ordre) avec la vraie règle. */
function agrandir(f: Ferme, n: number): Ferme {
  let g = f;
  for (const a of (['cabane', 'cabaneEtage', 'cabaneManoir'] as AchatId[]).slice(0, n)) {
    const r = acheter({ ...g, pieces: g.pieces + 10_000, xp: Math.max(g.xp, xpDu(7)) }, a);
    expect(r.ok).toBe(true);
    g = { ...r.ferme, pieces: g.pieces, xp: g.xp };
  }
  return g;
}

/*
 * Ferme de départ (8 × 8) : cabane (0, 0)-(1, 1), porte en (1, 1), case devant (1, 2) ; biberon
 * en (5, 0), gamelle (5, 2), foin (6, 2), nid (4, 3)-(5, 4), Piquou (2, 6), boîte (7, 5).
 */

describe('maison : lecture', () => {
  it('nouvelle ferme : aucun module, aucun offert, la cabane seule au sol (4 cases sur 8)', () => {
    const f = ferme(1);
    expect(f.maison).toBeUndefined();
    expect(modulesMaison(f)).toEqual([]);
    expect(modulesOfferts(f)).toBe(0);
    expect(empriseSol(f)).toBe(4);
    expect(plafondSol(f)).toBe(EMPRISE_SOL_PAR_TAILLE[8]);
    expect(etagesDebloques(f)).toEqual([1]);
    expect(voisinsMaison(f)).toEqual([
      {
        id: 'cabane',
        sorte: 'cabane',
        etage: 1,
        i: 0,
        j: 0,
        cases: [
          { i: 0, j: 0 },
          { i: 1, j: 0 },
          { i: 0, j: 1 },
          { i: 1, j: 1 },
        ],
        voisins: [],
        dessous: null,
        dessus: null,
      },
    ]);
  });

  it('étages ouverts par le niveau : 2 au niveau 6, 3 au niveau 8', () => {
    expect(etagesDebloques(ferme(ETAGES_MAISON.niveau[2] - 1))).toEqual([1]);
    expect(etagesDebloques(ferme(ETAGES_MAISON.niveau[2]))).toEqual([1, 2]);
    expect(etagesDebloques(ferme(ETAGES_MAISON.niveau[3]))).toEqual([1, 2, 3]);
  });

  it('plafond au sol selon la taille du terrain (8, 12, 16, 24)', () => {
    for (const n of [0, 1, 2, 3]) {
      const f = agrandir(ferme(7), n);
      expect(plafondSol(f)).toBe(EMPRISE_SOL_PAR_TAILLE[tailleGrille(f)]);
    }
  });

  it('ancienne sauvegarde sans maison : un module offert par terrain agrandi, rien ne change', () => {
    const f = { ...ferme(7), achats: ['cabane', 'cabaneEtage'] as AchatId[] };
    expect(modulesOfferts(f)).toBe(2);
    const lue = migrerFerme(JSON.parse(JSON.stringify(f)))!;
    expect(lue.maison).toBeUndefined();
    expect(modulesOfferts(lue)).toBe(2);
    // Personne ne perd de places : 8 + 4 + 4.
    expect(capaciteCabane(lue)).toBe(16);
  });
});

describe('maison : poser un module', () => {
  it('une chambre collée à la cabane : prix payé, id m1, +2 places, message de Piquou', () => {
    const f = ferme(2, 500);
    const r = poserModule(f, { sorte: 'dormir', i: 2, j: 0, etage: 1 });
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(500 - prix('dormir'));
    expect(modulesMaison(r.ferme)).toEqual([{ id: 'm1', sorte: 'dormir', i: 2, j: 0, etage: 1 }]);
    expect(capaciteCabane(r.ferme)).toBe(capaciteCabane(f) + PLACES_PAR_DORMIR);
    expect(texteDe(r.message)).toBe(modeleModule('dormir').pose);
    expect(empriseSol(r.ferme)).toBe(8);
    expect(dispositionValide(r.ferme)).toBe(true);
    expect(FermeSchema.parse(r.ferme)).toEqual(r.ferme);
  });

  it('refus, ferme inchangée, chaque raison avec son texte rempli', () => {
    const f = ferme(4);
    const cas: [Ferme, PoseModule, string, string][] = [
      [ferme(1), { sorte: 'dormir', i: 2, j: 0, etage: 1 }, 'niveauRequis', 'niveau 2'],
      [ferme(2), { sorte: 'jouer', i: 2, j: 0, etage: 1 }, 'niveauRequis', 'niveau 4'],
      [ferme(4, 30), { sorte: 'dormir', i: 2, j: 0, etage: 1 }, 'pasAssez', '70 pièces'],
      [f, { sorte: 'dormir', i: -1, j: 0, etage: 1 }, 'horsFerme', ''],
      [f, { sorte: 'dormir', i: 2.5, j: 0, etage: 1 }, 'horsFerme', ''],
      [f, { sorte: 'dormir', i: 4, j: 2, etage: 1 }, 'casePrise', ''],
      [f, { sorte: 'dormir', i: 0, j: 2, etage: 1 }, 'porte', ''],
      [f, { sorte: 'tunnel', i: 5, j: 1, etage: 1 }, 'bloque', ''],
      [f, { sorte: 'dormir', i: 2, j: 4, etage: 1 }, 'pasColle', ''],
      [f, { sorte: 'tunnel', i: 0, j: 0, etage: 2 }, 'tunnelEnHaut', ''],
      [f, { sorte: 'dormir', i: 0, j: 0, etage: 2 }, 'etageVerrouille', 'étage 2'],
      [ferme(7), { sorte: 'dormir', i: 0, j: 0, etage: 3 }, 'etageVerrouille', 'niveau 8'],
      [f, { sorte: 'dormir', i: 0, j: 0, etage: 4 as EtageMaison }, 'etageMax', ''],
      [ferme(6), { sorte: 'dormir', i: 2, j: 0, etage: 2 }, 'pasDeSupport', ''],
    ];
    for (const [g, p, r, bout] of cas) {
      const res = poserModule(g, p);
      expect(res.ok, JSON.stringify(p)).toBe(false);
      expect(res.ferme).toBe(g);
      expect(raison(g, p), JSON.stringify(p)).toBe(r);
      const texte = texteDe(res.message);
      expect(res.message).toMatchObject({ groupe: 'maison', cle: `refus.${r}` });
      expect(texte).not.toMatch(/[{}]/);
      expect(texte.toLowerCase()).toContain(bout.toLowerCase());
    }
  });

  it('le sol plein : terrain à agrandir, puis étage à construire, puis niveau à atteindre', () => {
    // Ferme de 8 : la cabane + une chambre = 8 cases, le plafond.
    let f = pose(ferme(5), 'dormir', 2, 0);
    expect(raison(f, { sorte: 'tunnel', i: 0, j: 2, etage: 1 })).toBe('solPleinTerrain');
    expect(texteDe(poserModule(f, { sorte: 'tunnel', i: 0, j: 2, etage: 1 }).message)).toBe(
      TEXTES_MAISON.refus.solPleinTerrain,
    );
    // Au niveau 6, l'étage 2 est ouvert et il y a de la place dessus.
    f = { ...f, xp: xpDu(6) };
    expect(raison(f, { sorte: 'tunnel', i: 0, j: 2, etage: 1 })).toBe('solPlein');
    // Terrain au plus grand (14 : plafond 24), cabane + 5 pièces, niveau 5 : on attend le niveau 6.
    let g = agrandir(ferme(5), 3);
    expect(tailleGrille(g)).toBe(14);
    g = avecMaison(
      g,
      [1, 3, 5, 7, 9].map((i, k) => ({ id: `m${k + 1}`, sorte: 'manger', i, j: -3, etage: 1 })),
    );
    expect(empriseSol(g)).toBe(24);
    const v = verifierModule(g, { sorte: 'dormir', i: -3, j: -1, etage: 1 });
    expect(v).toMatchObject({ ok: false, raison: 'solPleinNiveau' });
    if (v.ok) throw new Error('refus attendu');
    expect(texteDe(v.message)).toBe(
      TEXTES_MAISON.refus.solPleinNiveau.replace('{n}', String(ETAGES_MAISON.niveau[2])),
    );
  });

  it('au plus TUNNELS_MAX tunnels', () => {
    let f = agrandir(ferme(4), 3);
    // Cabane en (−3, −3) : une rangée de tunnels vers la droite, au fond.
    for (let k = 0; k < TUNNELS_MAX; k++) f = pose(f, 'tunnel', -1 + k, -3);
    expect(raison(f, { sorte: 'tunnel', i: -1 + TUNNELS_MAX, j: -3, etage: 1 })).toBe('tunnelsMax');
    expect(raison(f, { sorte: 'dormir', i: -1 + TUNNELS_MAX, j: -3, etage: 1 })).toBe('ok');
  });

  it('étages : pile sur la cabane ou une pièce, jamais sur un tunnel, une seule par place', () => {
    // Ferme de 10 : cabane (−1, −1)-(0, 0), porte vers (0, 1).
    let f = pose(agrandir(ferme(8), 1), 'dormir', 1, -1);
    f = pose(f, 'tunnel', -1, 1);
    f = pose(f, 'jouer', -1, -1, 2);
    f = pose(f, 'manger', 1, -1, 2);
    f = pose(f, 'dormir', -1, -1, 3);
    expect(raison(f, { sorte: 'dormir', i: -1, j: -1, etage: 2 })).toBe('casePrise');
    expect(raison(f, { sorte: 'dormir', i: -1, j: 1, etage: 2 })).toBe('pasDeSupport');
    expect(raison(f, { sorte: 'dormir', i: 0, j: -1, etage: 2 })).toBe('pasDeSupport');
    expect(raison(f, { sorte: 'dormir', i: 3, j: -1, etage: 3 })).toBe('pasDeSupport');
    // Les étages ne prennent pas de place au sol.
    expect(empriseSol(f)).toBe(9);
    expect(capaciteCabane(f)).toBe(capaciteCabane(agrandir(ferme(8), 1)) + 2 * PLACES_PAR_DORMIR);
    // Le graphe pour la scène : arche entre la cabane et la chambre, rampe sous les étages.
    const noeuds = voisinsMaison(f);
    const de = (id: string) => noeuds.find((n) => n.id === id)!;
    expect(de('cabane').voisins).toEqual([
      { id: 'm2', cote: 'avant', cases: [{ i: -1, j: 0 }] },
      {
        id: 'm1',
        cote: 'droite',
        cases: [
          { i: 0, j: -1 },
          { i: 0, j: 0 },
        ],
      },
    ]);
    expect(de('cabane').dessus).toBe('m3');
    expect(de('m3')).toMatchObject({ etage: 2, dessous: 'cabane', dessus: 'm5' });
    expect(de('m3').voisins.map((v) => [v.id, v.cote])).toEqual([['m4', 'droite']]);
    expect(de('m5')).toMatchObject({ etage: 3, dessous: 'm3', dessus: null, voisins: [] });
  });

  it('posesPossibles : exactement les places où verifierModule dirait oui (sans le prix)', () => {
    let f = pose(agrandir(ferme(8), 1), 'dormir', 1, -1);
    f = { ...f, pieces: 0 };
    for (const sorte of SORTES_MODULES) {
      for (const etage of [1, 2, 3] as EtageMaison[]) {
        const attendues = [];
        for (let j = -6; j <= 12; j++) {
          for (let i = -6; i <= 12; i++) {
            const v = verifierModule({ ...f, pieces: 10_000 }, { sorte, i, j, etage });
            if (v.ok) attendues.push({ i, j, etage });
          }
        }
        expect(posesPossibles(f, sorte, etage), `${sorte} ${etage}`).toEqual(attendues);
      }
    }
    expect(posesPossibles(f, 'dormir', 2).length).toBe(2);
    expect(posesPossibles(f, 'tunnel', 2)).toEqual([]);
  });
});

describe('maison : ranger un module', () => {
  it('rend le prix payé ; refus pour la cabane, un module qui porte un étage, ou qui relie', () => {
    let f = agrandir(ferme(8), 1);
    // Ferme de 10 : cabane (−1, −1)-(0, 0). Chambre à droite, tunnel au bout, cuisine au-dessus.
    f = pose(f, 'dormir', 1, -1);
    f = pose(f, 'tunnel', 3, -1);
    f = pose(f, 'manger', 1, -1, 2);
    const pieces = f.pieces;
    const nom = (id: string) => texteDe(retirerModule(f, id).message);
    expect(nom('cabane')).toBe(TEXTES_MAISON.refus.cabaneBase);
    expect(nom('m1')).toBe(TEXTES_MAISON.refus.porteUnEtage);
    expect(retirerModule(f, 'm1').ferme).toBe(f);
    expect(texteDe(retirerModule(f, 'm9').message)).toBe(TEXTES_MAISON.refus.dejaRange);
    expect(retirerModule(f, 'm9').ferme).toBe(f);
    // La cuisine d'en haut se range : prix rendu.
    let r = retirerModule(f, 'm3');
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(pieces + prix('manger'));
    expect(texteDe(r.message)).toBe(
      TEXTES_MAISON.messages.range.replace('{n}', String(prix('manger'))),
    );
    // Sans la chambre, le tunnel serait coupé de la cabane.
    expect(texteDe(retirerModule(r.ferme, 'm1').message)).toBe(TEXTES_MAISON.refus.couperait);
    r = retirerModule(r.ferme, 'm2');
    expect(r.ok).toBe(true);
    r = retirerModule(r.ferme, 'm1');
    expect(r.ok).toBe(true);
    expect(modulesMaison(r.ferme)).toEqual([]);
    expect(r.ferme.pieces).toBe(pieces + prix('manger') + prix('tunnel') + prix('dormir'));
    expect(capaciteCabane(r.ferme)).toBe(capaciteCabane(agrandir(ferme(8), 1)));
  });

  it('module offert : gratuit à la pose, le crédit revient au rangement', () => {
    const f = { ...ferme(4, 0), achats: ['cabane'] as AchatId[] };
    expect(modulesOfferts(f)).toBe(1);
    // Sans un sou, le module offert passe quand même.
    const g = pose(
      { ...f, disposition: { ...f.disposition, cabane: { i: -1, j: -1, rotation: 0 } } },
      'jouer',
      1,
      -1,
    );
    expect(g.pieces).toBe(0);
    expect(modulesOfferts(g)).toBe(0);
    expect(modulesMaison(g)[0]).toMatchObject({ sorte: 'jouer', offert: true });
    // Le suivant se paie.
    expect(raison(g, { sorte: 'tunnel', i: 3, j: -1, etage: 1 })).toBe('pasAssez');
    const r = retirerModule(g, 'm1');
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(0);
    expect(modulesOfferts(r.ferme)).toBe(1);
    expect(texteDe(r.message)).toBe(TEXTES_MAISON.messages.rangeOffert);
  });
});

describe('maison : effets', () => {
  it('chaque chambre +PLACES_PAR_DORMIR à n’importe quel étage ; la salle de jeu donne du confort', () => {
    let f = pose(ferme(8), 'dormir', 2, 0);
    f = pose(f, 'dormir', 0, 0, 2);
    f = pose(f, 'dormir', 0, 0, 3);
    expect(capaciteCabane(f)).toBe(capaciteCabane(ferme(8)) + 3 * PLACES_PAR_DORMIR);
    const jeu = modeleModule('jouer').effet;
    expect(jeu.genre).toBe('confort');
    const points = jeu.genre === 'confort' ? jeu.points : 0;
    expect(confortFerme(f)).toBe(0);
    f = pose(f, 'jouer', 2, 0, 2);
    expect(confortFerme(f)).toBe(Math.min(CONFORT.max, points));
    // Toujours plafonné à CONFORT.max.
    const beaucoup = avecMaison(
      f,
      Array.from({ length: 20 }, (_, k) => ({
        id: `m${k + 1}`,
        sorte: 'jouer' as const,
        i: 2,
        j: 0,
        etage: 2 as const,
      })),
    );
    expect(confortFerme(beaucoup)).toBe(CONFORT.max);
  });
});

describe('maison et placement', () => {
  const base = () => pose(ferme(4), 'dormir', 2, 0);

  it('un module au sol est un mur : aucun objet dessus, les chemins le contournent', () => {
    const f = base();
    expect(verifierPose(f, 'foin', { i: 3, j: 1 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(deplacerObjet(f, 'piquou', { i: 2, j: 0 }, 0).ok).toBe(false);
    for (const c of casesPossibles(f, 'foin', 0)) {
      expect(['2,0', '3,0', '2,1', '3,1']).not.toContain(cle(c));
    }
    const libres = casesAtteignablesAvec(f)!.map(cle);
    expect(libres).not.toContain('2,0');
    expect(cheminCabane(f).map(cle)).not.toContain('2,1');
    // Un module d'étage n'occupe pas la grille.
    const g = pose({ ...f, xp: xpDu(6) }, 'manger', 2, 0, 2);
    expect(casesAtteignablesAvec(g)).toEqual(casesAtteignablesAvec(f));
  });

  it('déplacer la cabane emporte toute la maison ; refus si elle ne tient pas', () => {
    let f = base();
    f = pose({ ...f, xp: xpDu(6) }, 'manger', 2, 0, 2);
    const r = deplacerObjet(f, 'cabane', { i: 0, j: 3 }, 0);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.pose);
    expect(modulesMaison(r.ferme).map((m) => [m.i, m.j, m.etage])).toEqual([
      [2, 3, 1],
      [2, 3, 2],
    ]);
    expect(dispositionValide(r.ferme)).toBe(true);
    expect(voisinsMaison(r.ferme)[0]!.voisins.map((v) => v.id)).toEqual(['m1']);
    // Tout à droite, la chambre sortirait de la ferme.
    const loin = deplacerObjet(f, 'cabane', { i: 6, j: 6 }, 0);
    expect(loin.ok).toBe(false);
    expect(loin.ferme).toBe(f);
    expect(texteDe(loin.message)).toBe(TEXTES_MAISON.refus.deplacer);
    // Tourner sur place, collée au coin : la maison tournée sortirait de la ferme (refus doux).
    const tourne = deplacerObjet(f, 'cabane', { i: 0, j: 0 }, 3);
    expect(tourne.ok).toBe(false);
    expect(tourne.ferme).toBe(f);
    expect(texteDe(tourne.message)).toBe(TEXTES_MAISON.refus.deplacer);
    expect(deplacerObjet(ferme(4), 'cabane', { i: 0, j: 0 }, 3).ok).toBe(true);
    // casesPossibles de la cabane : là où toute la maison (tournée) tient.
    for (const r of [0, 1, 2, 3] as const) {
      for (const c of casesPossibles(f, 'cabane', r)) {
        expect(deplacerObjet(f, 'cabane', c, r).ok).toBe(true);
      }
    }
  });

  it('tourner la cabane fait tourner toute la maison d’un quart de tour, comme un seul bloc', () => {
    // Cabane (0, 0), chambre (2, 0) à droite, cuisine sur la chambre, salle de jeu sur la cabane.
    let f = base();
    f = pose({ ...f, xp: xpDu(8) }, 'manger', 2, 0, 2);
    f = pose(f, 'jouer', 0, 0, 2);
    // Place nette au milieu (les objets qui gênent partent au fond à droite).
    f = deplacerObjet(f, 'nid', { i: 6, j: 3 }, 1).ferme;
    // Un quart de tour (porte à gauche) : ce qui était à droite (+i) passe devant (+j).
    const r1 = deplacerObjet(f, 'cabane', { i: 2, j: 1 }, 1);
    expect(r1.ok, texteDe(r1.message)).toBe(true);
    expect(texteDe(r1.message)).toBe(TEXTES_PLACEMENT.pose);
    expect(r1.ferme.disposition.cabane).toEqual({ i: 2, j: 1, rotation: 1 });
    expect(modulesMaison(r1.ferme).map((m) => [m.id, m.sorte, m.i, m.j, m.etage])).toEqual([
      ['m1', 'dormir', 2, 3, 1],
      ['m2', 'manger', 2, 3, 2],
      ['m3', 'jouer', 2, 1, 2],
    ]);
    expect(dispositionValide(r1.ferme)).toBe(true);
    expect(reparerMaison(r1.ferme)).toBe(r1.ferme);
    // Demi-tour (porte au fond) : la chambre passe à gauche (−i).
    const r2 = deplacerObjet(f, 'cabane', { i: 3, j: 2 }, 2);
    expect(r2.ok, texteDe(r2.message)).toBe(true);
    expect(modulesMaison(r2.ferme).map((m) => [m.i, m.j])).toEqual([
      [1, 2],
      [1, 2],
      [3, 2],
    ]);
    // Trois quarts (porte à droite) : la chambre passe au fond (−j).
    const r3 = deplacerObjet(f, 'cabane', { i: 2, j: 3 }, 3);
    expect(r3.ok, texteDe(r3.message)).toBe(true);
    expect(modulesMaison(r3.ferme).map((m) => [m.i, m.j])).toEqual([
      [2, 1],
      [2, 1],
      [2, 3],
    ]);
    // La porte n'est jamais bouchée par un module.
    for (const g of [r1.ferme, r2.ferme, r3.ferme]) {
      const devant = cle(cheminCabane(g)[0]!);
      expect(
        modulesMaison(g)
          .filter((m) => m.etage === 1)
          .flatMap(casesModule)
          .map(cle),
      ).not.toContain(devant);
    }
    // La scène montre la maison tournée pendant le déplacement : mêmes éléments, mêmes voisins
    // que la vraie maison une fois posée (les côtés tournent avec elle).
    const ici = f.disposition.cabane;
    for (const t of [r1, r2, r3]) {
      const vers = t.ferme.disposition.cabane;
      expect(noeudsTournes(voisinsMaison(f), ici, vers)).toEqual(voisinsMaison(t.ferme));
      // Tournée sur place (la scène la déplace ensuite d'un bloc).
      const surPlace = { ...ici, rotation: vers.rotation };
      const decale = (c: { i: number; j: number }) => ({
        i: c.i + vers.i - ici.i,
        j: c.j + vers.j - ici.j,
      });
      expect(
        noeudsTournes(voisinsMaison(f), ici, surPlace).map((n) => ({
          ...n,
          ...decale(n),
          cases: n.cases.map(decale),
          voisins: n.voisins.map((v) => ({ ...v, cases: v.cases.map(decale) })),
        })),
      ).toEqual(voisinsMaison(t.ferme));
    }
    expect(noeudsTournes(voisinsMaison(f), ici, ici)).toEqual(voisinsMaison(f));
    // Plus de refus « tourner » : la clé n'existe plus.
    expect('tourner' in TEXTES_MAISON.refus).toBe(false);
  });

  it('quatre quarts de tour sur place redonnent exactement la maison de départ', () => {
    // Grande ferme (14 × 14), cabane en (0, 0) : chambre à droite avec une cuisine dessus, salle
    // de jeu au fond, un tunnel à gauche.
    let f = agrandir(ferme(10), 3);
    f = deplacerObjet(f, 'cabane', { i: 0, j: 0 }, 0).ferme;
    expect(f.disposition.cabane).toEqual({ i: 0, j: 0, rotation: 0 });
    f = pose(f, 'dormir', 2, 0);
    f = pose(f, 'manger', 2, 0, 2);
    f = pose(f, 'jouer', 0, -2);
    f = pose(f, 'tunnel', -1, 0);
    const attendu: [number, number][][] = [
      [
        [2, 0],
        [2, 0],
        [0, -2],
        [-1, 0],
      ],
      [
        [0, 2],
        [0, 2],
        [2, 0],
        [1, -1],
      ],
      [
        [-2, 0],
        [-2, 0],
        [0, 2],
        [2, 1],
      ],
      [
        [0, -2],
        [0, -2],
        [-2, 0],
        [0, 2],
      ],
    ];
    let g = f;
    for (const r of [1, 2, 3, 0] as const) {
      const t = deplacerObjet(g, 'cabane', { i: 0, j: 0 }, r);
      expect(t.ok, `rotation ${r} : ${texteDe(t.message)}`).toBe(true);
      g = t.ferme;
      expect(modulesMaison(g).map((m) => [m.i, m.j])).toEqual(attendu[r]);
      expect(dispositionValide(g)).toBe(true);
      expect(reparerMaison(g)).toBe(g);
    }
    expect(g.maison).toEqual(f.maison);
    expect(g.disposition.cabane).toEqual(f.disposition.cabane);
  });

  it('tourner la maison : refus doux si elle ne tient pas, les petites plantes sont poussées', () => {
    let f = pose({ ...base(), xp: xpDu(8) }, 'manger', 2, 0, 2);
    f = deplacerObjet(f, 'nid', { i: 6, j: 3 }, 1).ferme;
    // La chambre tournée tomberait sur le biberon (5, 0) : refus, rien ne bouge.
    const bute = deplacerObjet(f, 'cabane', { i: 5, j: 2 }, 3);
    expect(bute.ok).toBe(false);
    expect(bute.ferme).toBe(f);
    expect(texteDe(bute.message)).toBe(TEXTES_MAISON.refus.deplacer);
    // Une fleur sous la future chambre : elle s'écarte, rien d'autre ne bouge.
    const g = deplacerObjet(f, 'fleur1', { i: 2, j: 4 }, 0).ferme;
    expect(g.disposition.fleur1).toEqual({ i: 2, j: 4, rotation: 0 });
    const r = deplacerObjet(g, 'cabane', { i: 2, j: 1 }, 1);
    expect(r.ok, texteDe(r.message)).toBe(true);
    const chambre = new Set(casesModule(modulesMaison(r.ferme)[0]!).map(cle));
    expect(chambre.has(cle(r.ferme.disposition.fleur1))).toBe(false);
    for (const [id, p] of Object.entries(g.disposition)) {
      if (id !== 'fleur1' && id !== 'cabane') {
        expect(r.ferme.disposition[id as keyof typeof g.disposition]).toEqual(p);
      }
    }
  });

  it('réparer : une cabane avec maison peut changer de rotation pour tenir', () => {
    // Chambre et salle de jeu derrière la cabane (0, 1) : elles sortent de la ferme par le fond.
    // Le plus près qui tient : sur place, demi-tour (les modules passent devant, porte au fond).
    const f = avecMaison(ferme(4), [
      { id: 'm1', sorte: 'dormir', i: 0, j: -1, etage: 1 },
      { id: 'm2', sorte: 'jouer', i: 0, j: -3, etage: 1 },
    ]);
    const g = reparerDisposition({
      ...f,
      disposition: { ...f.disposition, cabane: { i: 0, j: 1, rotation: 0 } },
    });
    expect(g.disposition.cabane).toEqual({ i: 0, j: 1, rotation: 2 });
    expect(modulesMaison(g).map((m) => [m.id, m.i, m.j])).toEqual([
      ['m1', 0, 3],
      ['m2', 0, 5],
    ]);
    expect(dispositionValide(g)).toBe(true);
    expect(reparerMaison(g)).toBe(g);
  });

  it('petites plantes : un module ou la maison posés dessus les poussent, jamais l’inverse', () => {
    const sur = (f: Ferme, id: 'fleur1' | 'buisson2' | 'champignons4') => f.disposition[id];
    // Une fleur juste à droite de la cabane : la chambre posée dessus la pousse à côté.
    const f = deplacerObjet(ferme(4), 'fleur1', { i: 3, j: 1 }, 0).ferme;
    expect(sur(f, 'fleur1')).toEqual({ i: 3, j: 1, rotation: 0 });
    expect(raison(f, { sorte: 'dormir', i: 2, j: 0, etage: 1 })).toBe('ok');
    const g = pose(f, 'dormir', 2, 0);
    const chambre = new Set(casesModule({ sorte: 'dormir', i: 2, j: 0 }).map(cle));
    expect(chambre.has(cle(sur(g, 'fleur1')))).toBe(false);
    expect(dispositionValide(g)).toBe(true);
    for (const [id, p] of Object.entries(f.disposition)) {
      if (id !== 'fleur1') expect(g.disposition[id as keyof typeof g.disposition]).toEqual(p);
    }
    // Une plante ne se pose jamais sur un module au sol.
    expect(verifierPose(g, 'fleur1', { i: 2, j: 0 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    // La cabane déplacée avec sa maison sur des plantes (buisson en (0, 3), champignons en
    // (0, 4)) : elles s'écartent, la maison suit.
    const r = deplacerObjet(g, 'cabane', { i: 0, j: 3 }, 0);
    expect(r.ok).toBe(true);
    const maison = new Set(
      [
        { i: 0, j: 3 },
        { i: 1, j: 3 },
        { i: 0, j: 4 },
        { i: 1, j: 4 },
        ...casesModule({ sorte: 'dormir', i: 2, j: 3 }),
      ].map(cle),
    );
    expect(maison.has(cle(sur(r.ferme, 'buisson2')))).toBe(false);
    expect(maison.has(cle(sur(r.ferme, 'champignons4')))).toBe(false);
    expect(modulesMaison(r.ferme).map((m) => [m.i, m.j])).toEqual([[2, 3]]);
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('agrandir le terrain : la maison garde sa pose, aucun module offert de plus', () => {
    const f = base();
    const r = acheter({ ...f, xp: xpDu(3) }, 'cabane');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.cabane).toEqual(f.disposition.cabane);
    expect(modulesMaison(r.ferme)).toEqual(modulesMaison(f));
    expect(modulesOfferts(r.ferme)).toBe(0);
    // Un nouveau joueur sans module : la maison est figée avant l'achat, rien d'offert.
    const g = acheter({ ...ferme(3) }, 'cabane').ferme;
    expect(g.maison).toEqual({ modules: [] });
    expect(modulesOfferts(g)).toBe(0);
  });
});

describe('maison : sauvegardes, actions, annonces', () => {
  it('une ferme avec maison se relit telle quelle et passe le schéma', () => {
    let f = pose(ferme(8), 'dormir', 2, 0);
    f = pose(f, 'jouer', 0, 0, 2);
    f = { ...f, maison: { ...f.maison!, offerts: 1 } };
    expect(FermeSchema.parse(f)).toEqual(f);
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });

  it('une maison abîmée est remise en ordre sans rien perdre', () => {
    const f = ferme(8, 100);
    const brute = JSON.parse(
      JSON.stringify(
        avecMaison(
          f,
          [
            { id: 'm1', sorte: 'dormir', i: 2, j: 0, etage: 1 },
            // Pas collée à la maison.
            { id: 'm2', sorte: 'manger', i: 2, j: 4, etage: 1, offert: true },
            // Dans le vide, à l'étage.
            { id: 'm3', sorte: 'jouer', i: 6, j: 6, etage: 2 },
            // Sur un tunnel absent ; et des modules illisibles.
            { id: 'm4', sorte: 'tunnel', i: 0, j: 0, etage: 2 },
            { id: 'm1', sorte: 'dormir', i: 0, j: 0, etage: 2 },
            { id: 'm5', sorte: 'fusee', i: 0, j: 0, etage: 2 },
            { id: 'm6', sorte: 'dormir', i: 0, j: 0, etage: 4 },
          ] as ModuleMaison[],
          0,
        ),
      ),
    );
    const lue = migrerFerme(brute)!;
    expect(modulesMaison(lue).map((m) => m.id)).toEqual(['m1']);
    expect(lue.pieces).toBe(100 + prix('jouer') + prix('tunnel'));
    expect(modulesOfferts(lue)).toBe(1);
    expect(dispositionValide(lue)).toBe(true);
    expect(reparerMaison(lue)).toBe(lue);
    // Un objet posé sur un module (sauvegarde bricolée) s'écarte ; la maison reste.
    const g = { ...pose(ferme(4), 'dormir', 2, 0) };
    const bricolee = {
      ...g,
      disposition: { ...g.disposition, piquou: { i: 3, j: 1, rotation: 0 as const } },
    };
    const reparee = migrerFerme(JSON.parse(JSON.stringify(bricolee)))!;
    expect(modulesMaison(reparee)).toEqual(modulesMaison(g));
    expect(reparee.disposition.piquou).not.toEqual({ i: 3, j: 1, rotation: 0 });
    expect(dispositionValide(reparee)).toBe(true);
  });

  it('protocol et agir : poserModule et retirerModule', () => {
    const poser = {
      type: 'poserModule' as const,
      sorte: 'dormir' as const,
      i: 2,
      j: 0,
      etage: 1 as const,
    };
    expect(ActionSchema.parse(poser)).toEqual(poser);
    expect(ActionSchema.safeParse({ ...poser, sorte: 'fusee' }).success).toBe(false);
    expect(ActionSchema.safeParse({ ...poser, etage: 4 }).success).toBe(false);
    const r = agir(ferme(4), poser, T0);
    expect(r.ok).toBe(true);
    expect(modulesMaison(r.ferme)).toHaveLength(1);
    const retirer = { type: 'retirerModule' as const, id: 'm1' };
    expect(ActionSchema.parse(retirer)).toEqual(retirer);
    const s = agir(r.ferme, retirer, T0);
    expect(s.ok).toBe(true);
    expect(modulesMaison(s.ferme)).toEqual([]);
    expect(FermeSchema.parse(s.ferme)).toEqual(s.ferme);
  });

  it('un ancien joueur : Piquou annonce ses modules offerts à la visite (et dans le bilan)', () => {
    for (const [achats, cleMessage] of [
      [['cabane'], 'messages.offertUn'],
      [['cabane', 'cabaneEtage', 'cabaneManoir'], 'messages.offerts'],
    ] as const) {
      const f = { ...ferme(7), achats: [...achats] as AchatId[] };
      const g = nouvelleVisite(f, T0 + HEURE);
      expect(g.maison).toEqual({ modules: [], offerts: achats.length });
      const ev = evenementsEntre(f, g).filter((e) => e.type === 'maisonOfferte');
      expect(ev).toHaveLength(1);
      expect(ev[0]!.message).toMatchObject({ groupe: 'maison', cle: cleMessage });
      expect(texteDe(ev[0]!.message)).not.toMatch(/[{}]/);
      expect(bilanAbsence(f, g, ev)!.lignes).toContainEqual(ev[0]!.message);
      // Une seule fois : la visite suivante ne dit plus rien.
      const h = nouvelleVisite(g, T0 + 2 * HEURE);
      expect(evenementsEntre(g, h).some((e) => e.type === 'maisonOfferte')).toBe(false);
    }
    // Un nouveau joueur : rien.
    const n = nouvelleVisite(ferme(1), T0 + HEURE);
    expect(n.maison).toBeUndefined();
  });
});

describe('maison : invariants (propriété)', () => {
  const coup = fc.oneof(
    fc.record({
      type: fc.constant('poser' as const),
      sorte: fc.constantFrom(...SORTES_MODULES),
      i: fc.integer({ min: -4, max: 11 }),
      j: fc.integer({ min: -4, max: 11 }),
      etage: fc.constantFrom(1, 2, 3) as fc.Arbitrary<EtageMaison>,
    }),
    fc.record({ type: fc.constant('retirer' as const), n: fc.integer({ min: 0, max: 20 }) }),
    fc.record({
      type: fc.constant('cabane' as const),
      i: fc.integer({ min: -4, max: 11 }),
      j: fc.integer({ min: -4, max: 11 }),
      // Déplacer et tourner en même temps : toute la maison suit.
      rotation: fc.constantFrom(0, 1, 2, 3) as fc.Arbitrary<0 | 1 | 2 | 3>,
    }),
  );

  it('pièces jamais négatives, rien ne se perd, tout relié, sol sous le plafond, disposition valide', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 1, max: 10 }),
        fc.integer({ min: 0, max: 600 }),
        fc.array(coup, { maxLength: 30 }),
        (terrain, niveau, pieces, coups) => {
          // Ancien joueur : sans maison, autant de modules offerts que de terrains agrandis.
          let f: Ferme = { ...agrandir(ferme(niveau, pieces), terrain), pieces };
          delete f.maison;
          const valeur = (g: Ferme) =>
            g.pieces +
            modulesMaison(g)
              .filter((m) => !m.offert)
              .reduce((s, m) => s + prix(m.sorte), 0);
          const credits = (g: Ferme) =>
            modulesOfferts(g) + modulesMaison(g).filter((m) => m.offert).length;
          const v0 = valeur(f);
          const c0 = credits(f);
          for (const c of coups) {
            if (c.type === 'poser') {
              const r = poserModule(f, c);
              expect(r.ok).toBe(verifierModule(f, c).ok);
              f = r.ferme;
            } else if (c.type === 'retirer') {
              const m = modulesMaison(f)[c.n % Math.max(1, modulesMaison(f).length)];
              if (m) f = retirerModule(f, m.id).ferme;
            } else {
              const avant = modulesMaison(f);
              f = deplacerObjet(f, 'cabane', c, c.rotation).ferme;
              // Ni module perdu ni module en plus : mêmes ids, mêmes sortes, mêmes étages.
              expect(modulesMaison(f).map((m) => [m.id, m.sorte, m.etage])).toEqual(
                avant.map((m) => [m.id, m.sorte, m.etage]),
              );
            }
            expect(f.pieces).toBeGreaterThanOrEqual(0);
            expect(valeur(f)).toBe(v0);
            expect(credits(f)).toBe(c0);
            expect(empriseSol(f)).toBeLessThanOrEqual(Math.max(plafondSol(f), 4));
            expect(dispositionValide(f)).toBe(true);
            const ms = modulesMaison(f);
            expect(new Set(ms.map((m) => m.id)).size).toBe(ms.length);
            expect(ms.filter((m) => m.sorte === 'tunnel').length).toBeLessThanOrEqual(TUNNELS_MAX);
            // Un module n'est jamais à deux endroits : pas de chevauchement à un même étage.
            for (const e of [1, 2, 3]) {
              const cases = ms
                .filter((m) => m.etage === e)
                .flatMap(casesModule)
                .map(cle);
              expect(new Set(cases).size).toBe(cases.length);
            }
            // Tout relié, tout porté : la maison relue est déjà en ordre.
            expect(reparerMaison(f)).toBe(f);
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('tourner quatre fois redonne exactement la maison de départ', () => {
    const module = fc.record({
      sorte: fc.constantFrom(...SORTES_MODULES),
      i: fc.integer({ min: -9, max: 16 }),
      j: fc.integer({ min: -9, max: 16 }),
      etage: fc.constantFrom(1, 2, 3) as fc.Arbitrary<EtageMaison>,
    });
    const rotation = fc.constantFrom(0, 1, 2, 3) as fc.Arbitrary<0 | 1 | 2 | 3>;
    const pose = fc.record({
      i: fc.integer({ min: -9, max: 16 }),
      j: fc.integer({ min: -9, max: 16 }),
      rotation,
    });
    fc.assert(
      fc.property(fc.array(module, { maxLength: 8 }), pose, (ms, depart) => {
        const f = avecMaison(
          ferme(4),
          ms.map((m, n) => ({ ...m, id: `m${n + 1}` })),
        );
        let g = f;
        let ici = depart;
        for (let k = 0; k < 4; k++) {
          const vers = { ...ici, rotation: ((ici.rotation + 1) % 4) as 0 | 1 | 2 | 3 };
          const h = maisonTournee(g, ici, vers);
          // Un quart de tour garde chaque module entier, à son étage, sous le même id.
          expect(modulesMaison(h).map((m) => [m.id, m.sorte, m.etage])).toEqual(
            modulesMaison(g).map((m) => [m.id, m.sorte, m.etage]),
          );
          // Les cases ne se chevauchent pas plus qu'avant (un module n'est jamais à deux endroits).
          const cases = (x: Ferme) =>
            new Set(
              modulesMaison(x).flatMap((m) => casesModule(m).map((c) => `${m.etage}:${cle(c)}`)),
            ).size;
          expect(cases(h)).toBe(cases(g));
          g = h;
          ici = vers;
        }
        expect(g.maison).toEqual(f.maison);
        // Tourner puis revenir, d'ailleurs, redonne la même maison décalée.
        const loin = { i: depart.i + 3, j: depart.j - 2, rotation: depart.rotation };
        expect(maisonTournee(maisonTournee(f, depart, loin), loin, depart).maison).toEqual(
          f.maison,
        );
      }),
      { numRuns: 200 },
    );
  });

  it('tourner sur place quatre fois de suite (vraie règle) redonne la maison et la cabane', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 3 }),
        fc.array(
          fc.record({
            sorte: fc.constantFrom(...SORTES_MODULES),
            di: fc.integer({ min: -3, max: 3 }),
            dj: fc.integer({ min: -3, max: 3 }),
            etage: fc.constantFrom(1, 2, 3) as fc.Arbitrary<EtageMaison>,
          }),
          { maxLength: 8 },
        ),
        fc.record({ i: fc.integer({ min: -1, max: 4 }), j: fc.integer({ min: -1, max: 4 }) }),
        (terrain, poses, coin) => {
          // La cabane au milieu d'abord, puis des modules tout autour d'elle.
          let f: Ferme = agrandir(ferme(10), terrain);
          f = deplacerObjet(f, 'cabane', coin, 0).ferme;
          for (const p of poses) {
            const { i, j } = f.disposition.cabane;
            f = poserModule(f, { sorte: p.sorte, i: i + p.di, j: j + p.dj, etage: p.etage }).ferme;
          }
          let g = f;
          let tours = 0;
          for (let k = 0; k < 4; k++) {
            const ici = g.disposition.cabane;
            const r = deplacerObjet(g, 'cabane', ici, ((ici.rotation + 1) % 4) as 0 | 1 | 2 | 3);
            if (!r.ok) {
              expect(r.ferme).toBe(g);
              break;
            }
            expect(dispositionValide(r.ferme)).toBe(true);
            expect(reparerMaison(r.ferme)).toBe(r.ferme);
            g = r.ferme;
            tours += 1;
          }
          if (tours === 4) {
            expect(g.maison).toEqual(f.maison);
            expect(g.disposition.cabane).toEqual(f.disposition.cabane);
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('les textes de la maison existent pour chaque raison de refus', () => {
    for (const m of MODULES_MAISON) expect(m.pose.length).toBeGreaterThan(0);
    expect(Object.keys(TEXTES_MAISON.refus).length).toBeGreaterThan(10);
  });
});
