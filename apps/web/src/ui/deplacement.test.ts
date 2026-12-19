import { describe, expect, it } from 'vitest';
import { PLACEMENT, TEXTES_PLACEMENT, type Rotation } from '@foliii/content';
import {
  creerFerme,
  objetsPresents,
  tailleGrille,
  verifierPose,
  type Ferme,
  type Pose,
} from '@foliii/game-core';
import {
  ancrage,
  caseDansFerme,
  caseVoisine,
  centreEmprise,
  coinDepuisCentre,
  coinVise,
  GesteDeplacement,
  nomObjet,
  objetSurCase,
  rotationSuivante,
  tailleTournee,
  texteRefus,
  texteRetenu,
  TOLERANCE_PX,
  TP,
} from './deplacement';

const T0 = 1_000 * 60 * 60 * 1_000;
const HEURE = 60 * 60 * 1_000;

/** Le nid en pleine sieste (naissance en cours). */
const nidOccupe = (f: Ferme): Ferme => ({
  ...f,
  nid: {
    etat: 'occupe',
    parents: [f.cochons[0]!.id, f.cochons[1]!.id],
    debut: T0,
    finPrevue: T0 + HEURE,
    bonusMiniDefi: false,
    tresContents: false,
    graine: 1,
  },
});

describe('ancrage du doigt sur l’objet', () => {
  const mangeoire: Pose = { i: 5, j: 2, rotation: 0 };

  it('l’objet ne saute pas : le doigt immobile vise la même case', () => {
    // Doigt sur la moitié droite de la mangeoire (deux cases).
    const sol = { x: 2.4, z: -1.4 };
    const ancre = ancrage('mangeoire', mangeoire, sol);
    expect(coinVise('mangeoire', 0, ancre, sol)).toEqual({ i: 5, j: 2 });
    // Même pris par la case de droite, glisser d'une case à gauche la décale d'une case.
    expect(coinVise('mangeoire', 0, ancre, { x: 1.4, z: -1.4 })).toEqual({ i: 4, j: 2 });
  });

  it('garde l’écart entre le doigt et le centre pendant tout le glissé', () => {
    const ancre = ancrage('mangeoire', mangeoire, { x: 2.4, z: -1.5 });
    expect(ancre.dx).toBeCloseTo(0.4);
    expect(ancre.dz).toBeCloseTo(0);
    const coin = coinVise('mangeoire', 0, ancre, { x: 0.4, z: 0.5 });
    expect(coin).toEqual({ i: 3, j: 4 });
    expect(centreEmprise('mangeoire', { ...coin!, rotation: 0 })).toEqual({ x: 0, z: 0.5 });
  });

  it('un objet d’une case : la case sous son centre ; hors de l’île : aucune', () => {
    expect(coinDepuisCentre('foin', 0, -3.5, -3.5)).toEqual({ i: 0, j: 0 });
    expect(coinDepuisCentre('foin', 0, 3.99, 3.2)).toEqual({ i: 7, j: 7 });
    expect(coinDepuisCentre('foin', 0, 4.2, 0)).toBeNull();
    expect(coinVise('foin', 0, { dx: 0, dz: 0 }, null)).toBeNull();
    // Mangeoire tournée d'un quart de tour : longue selon j.
    expect(coinDepuisCentre('mangeoire', 1, 0.5, 0)).toEqual({ i: 4, j: 3 });
  });

  it('une mangeoire contre la clôture reste dans la grille (bord droit et bord du fond)', () => {
    expect(coinDepuisCentre('mangeoire', 0, 3.9, 0.5)).toEqual({ i: 6, j: 4 });
    expect(coinDepuisCentre('mangeoire', 1, 0.5, -3.9)).toEqual({ i: 4, j: 0 });
  });

  it('l’écart est borné (doigt posé loin de l’objet)', () => {
    const ancre = ancrage('foin', { i: 6, j: 2, rotation: 0 }, { x: -3, z: 3 });
    expect(Math.abs(ancre.dx)).toBeLessThanOrEqual(2);
    expect(Math.abs(ancre.dz)).toBeLessThanOrEqual(2);
  });
});

describe('objet sous le doigt', () => {
  const ferme = creerFerme(T0);
  const presents = ['foin', 'gamelle', 'biberon'] as const;
  it('trouve l’objet qui occupe la case, sinon rien', () => {
    expect(objetSurCase({ i: 6, j: 2 }, presents, ferme.disposition)).toBe('foin');
    expect(objetSurCase({ i: 5, j: 2 }, presents, ferme.disposition)).toBe('gamelle');
    expect(objetSurCase({ i: 5, j: 0 }, presents, ferme.disposition)).toBe('biberon');
    expect(objetSurCase({ i: 6, j: 6 }, presents, ferme.disposition)).toBeNull();
    expect(objetSurCase(null, presents, ferme.disposition)).toBeNull();
  });

  it('le nid, Piquou et la boîte sont toujours là, et chaque case du nid (2 × 2) le donne', () => {
    const tous = objetsPresents(ferme);
    expect(tous).toEqual(expect.arrayContaining(['nid', 'piquou', 'boite']));
    const nid = ferme.disposition.nid;
    for (const [di, dj] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      expect(objetSurCase({ i: nid.i + di, j: nid.j + dj }, tous, ferme.disposition)).toBe('nid');
    }
    const { piquou, boite } = ferme.disposition;
    expect(objetSurCase({ i: piquou.i, j: piquou.j }, tous, ferme.disposition)).toBe('piquou');
    expect(objetSurCase({ i: boite.i, j: boite.j }, tous, ferme.disposition)).toBe('boite');
  });

  it('nid 2 × 2 pris par un coin : il ne saute pas sous le doigt, et suit d’une case', () => {
    const nid = ferme.disposition.nid;
    const centre = centreEmprise('nid', nid);
    // Doigt sur la case avant-droite du nid (une demi-case du centre sur chaque axe).
    const sol = { x: centre.x + 0.5, z: centre.z + 0.5 };
    const ancre = ancrage('nid', nid, sol);
    expect(coinVise('nid', nid.rotation, ancre, sol)).toEqual({ i: nid.i, j: nid.j });
    expect(coinVise('nid', nid.rotation, ancre, { x: sol.x + 1, z: sol.z + 2 })).toEqual({
      i: nid.i + 1,
      j: nid.j + 2,
    });
  });
});

describe('le nid en pleine sieste', () => {
  const ferme = creerFerme(T0);
  const occupe = nidOccupe(ferme);

  it('ne se soulève pas : « Chut, le nid est occupé ! » ; les autres objets, si', () => {
    expect(texteRetenu(ferme, 'nid')).toBeNull();
    expect(texteRetenu(occupe, 'nid')).toBe(TEXTES_PLACEMENT.nidOccupe);
    for (const id of ['piquou', 'boite', 'foin'] as const) {
      expect(texteRetenu(occupe, id), id).toBeNull();
    }
  });

  it('un refus de pose du nid occupé dit « nid occupé », même hors de l’île', () => {
    expect(texteRefus(occupe, 'nid', { i: 5, j: 5 }, 0)).toBe(TEXTES_PLACEMENT.nidOccupe);
    expect(texteRefus(occupe, 'nid', null, 0)).toBe(TEXTES_PLACEMENT.nidOccupe);
    expect(texteRefus(occupe, 'foin', null, 0)).toBe(TEXTES_PLACEMENT.refuse);
  });
});

describe('Tourner : la rotation suivante qui va', () => {
  const ferme = creerFerme(T0);

  it('saute les rotations refusées (biberon contre la clôture du fond)', () => {
    // Depuis le bec à gauche : bec au fond, hors de l'île, sauté ; bec à droite : libre.
    expect(rotationSuivante(ferme, 'biberon', { i: 5, j: 0 }, 1)).toBe(3);
    // Piquou devant la case de gauche : depuis le bec devant, la gauche est sautée aussi.
    const g = {
      ...ferme,
      disposition: { ...ferme.disposition, piquou: { i: 4, j: 0, rotation: 0 as const } },
    };
    expect(rotationSuivante(g, 'biberon', { i: 5, j: 0 }, 0)).toBe(3);
  });

  it('suit toujours l’ordre des quarts de tour, et rend null si aucune ne va', () => {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        for (const r of [0, 1, 2, 3] as Rotation[]) {
          const attendue =
            ([1, 2, 3] as const)
              .map((pas) => ((r + pas) % 4) as Rotation)
              .find((s) => verifierPose(ferme, 'biberon', { i, j }, s).ok) ?? null;
          expect(rotationSuivante(ferme, 'biberon', { i, j }, r)).toBe(attendue);
        }
      }
    }
  });

  it('dit « bloque » quand un accès serait coupé, sinon « refuse »', () => {
    // Bec vers la clôture du fond.
    expect(texteRefus(ferme, 'biberon', { i: 5, j: 0 }, 2)).toBe(TEXTES_PLACEMENT.bloque);
    // Sur la cabane.
    expect(texteRefus(ferme, 'foin', { i: 0, j: 0 }, 0)).toBe(TEXTES_PLACEMENT.refuse);
    expect(texteRefus(ferme, 'foin', null, 0)).toBe(TEXTES_PLACEMENT.refuse);
  });
});

describe('le geste', () => {
  it('appui long puis glissé : le lâcher avale le toucher court qui suit, une seule fois', () => {
    const g = new GesteDeplacement();
    expect(g.poser(1, 100, 100, 'foin')).toBe(true);
    expect(g.phase).toBe('attente');
    expect(g.bouger(1, 104, 103)).toBe('rien');
    expect(g.appuiLong()).toBe(true);
    expect(g.bouger(1, 180, 160)).toBe('suit');
    expect(g.lever(1)).toBe('lacher');
    expect(g.avalerClic()).toBe(true);
    expect(g.avalerClic()).toBe(false);
  });

  it('appui long sans bouger puis lâcher : le toucher court est avalé aussi', () => {
    const g = new GesteDeplacement();
    g.poser(1, 50, 50, 'gamelle');
    g.appuiLong();
    expect(g.lever(1)).toBe('lacher');
    expect(g.avalerClic()).toBe(true);
  });

  it('toucher court : il garde son rôle (rien d’avalé)', () => {
    const g = new GesteDeplacement();
    g.poser(1, 50, 50, 'gamelle');
    expect(g.lever(1)).toBe('court');
    expect(g.avalerClic()).toBe(false);
  });

  it('le doigt bouge avant l’appui long : c’est la caméra, rien ne se soulève', () => {
    const g = new GesteDeplacement();
    g.poser(1, 50, 50, 'foin');
    expect(g.bouger(1, 50 + TOLERANCE_PX + 1, 50)).toBe('annule');
    expect(g.appuiLong()).toBe(false);
    expect(g.lever(1)).toBe('rien');
    expect(g.avalerClic()).toBe(false);
  });

  it('un second doigt (pincement) annule l’attente ; il est ignoré pendant un glissé', () => {
    const g = new GesteDeplacement();
    g.poser(1, 50, 50, 'foin');
    expect(g.poser(2, 200, 200, null)).toBe(false);
    expect(g.appuiLong()).toBe(false);

    const h = new GesteDeplacement();
    h.poser(1, 50, 50, 'foin');
    h.appuiLong();
    expect(h.poser(2, 200, 200, 'gamelle')).toBe(false);
    expect(h.bouger(2, 260, 260)).toBe('rien');
    expect(h.lever(2)).toBe('rien');
    expect(h.phase).toBe('glisse');
  });

  it('objet déjà choisi : il suit le doigt tout de suite ; un nouvel appui oublie le clic avalé', () => {
    const g = new GesteDeplacement();
    g.poser(1, 50, 50, 'foin', true);
    expect(g.phase).toBe('glisse');
    expect(g.lever(1)).toBe('lacher');
    g.poser(2, 10, 10, null);
    expect(g.avalerClic()).toBe(false);
  });

  it('appui long sur un objet à anneau, doigt levé sur place : l’anneau reste, le clic est avalé', () => {
    const g = new GesteDeplacement();
    g.poser(1, 100, 100, 'tunnel');
    expect(g.appuiLong(true)).toBe(true);
    expect(g.phase).toBe('leve');
    // Le doigt tremble un peu : rien ne part.
    expect(g.bouger(1, 100 + TOLERANCE_PX - 1, 100)).toBe('rien');
    expect(g.lever(1)).toBe('anneau');
    expect(g.avalerClic()).toBe(true);
    expect(g.phase).toBe('repos');
  });

  it('appui long sur un objet à anneau puis glisser sans lever : on bouge directement', () => {
    const g = new GesteDeplacement();
    g.poser(1, 100, 100, 'tunnel');
    g.appuiLong(true);
    expect(g.bouger(1, 100 + TOLERANCE_PX + 2, 100)).toBe('decolle');
    expect(g.phase).toBe('glisse');
    expect(g.bouger(1, 180, 160)).toBe('suit');
    expect(g.lever(1)).toBe('lacher');
    expect(g.avalerClic()).toBe(true);
  });

  it('objet déjà soulevé avec son anneau : le doigt posé dessus l’emmène s’il glisse', () => {
    const g = new GesteDeplacement();
    expect(g.poser(1, 40, 40, 'tunnel', 'leve')).toBe(true);
    expect(g.phase).toBe('leve');
    expect(g.lever(1)).toBe('anneau');
    g.poser(2, 40, 40, 'tunnel', 'leve');
    expect(g.bouger(2, 80, 40)).toBe('decolle');
  });

  it('ailleurs : pas de geste', () => {
    const g = new GesteDeplacement();
    expect(g.poser(1, 10, 10, null)).toBe(false);
    expect(g.phase).toBe('repos');
  });
});

describe('textes et clavier', () => {
  it('viennent du contenu, boutons d’un mot', () => {
    expect(TP.tourner).toBe('Tourner');
    expect(TP.ok.split(' ')).toHaveLength(1);
    expect(TP.astuce).toBe(TEXTES_PLACEMENT.astuce);
    expect(PLACEMENT.appuiLongMs).toBeGreaterThan(0);
    for (const id of [
      'foin',
      'gamelle',
      'biberon',
      'mangeoire',
      'abreuvoir',
      'nid',
      'piquou',
      'boite',
    ] as const) {
      expect(nomObjet(id).length, id).toBeGreaterThan(1);
      expect(TP.deplacer(id)).toContain(nomObjet(id));
      // Jamais le nom seul : « Foin » est aussi un bouton du menu d'un cochon d'Inde.
      expect(TP.deplacer(id)).not.toBe(nomObjet(id));
    }
  });

  it('jetons clavier du nid, de Piquou et de la boîte : noms du contenu', () => {
    expect(TP.deplacer('nid')).toBe(
      TEXTES_PLACEMENT.deplacer.replace('{nom}', TEXTES_PLACEMENT.objets.nid),
    );
    expect(TP.deplacer('piquou')).toBe('Déplacer Piquou');
    expect(TP.deplacer('boite')).toBe('Déplacer Boîte');
  });

  it('les flèches bougent d’une case', () => {
    expect(caseVoisine({ i: 3, j: 3 }, 'ArrowLeft')).toEqual({ i: 2, j: 3 });
    expect(caseVoisine({ i: 3, j: 3 }, 'ArrowRight')).toEqual({ i: 4, j: 3 });
    expect(caseVoisine({ i: 3, j: 3 }, 'ArrowUp')).toEqual({ i: 3, j: 2 });
    expect(caseVoisine({ i: 3, j: 3 }, 'ArrowDown')).toEqual({ i: 3, j: 4 });
    expect(caseVoisine({ i: 3, j: 3 }, 'a')).toBeNull();
  });
});

describe('ferme agrandie : on pose sur tout l’anneau (repère des poses, indices négatifs)', () => {
  const ferme12: Ferme = { ...creerFerme(T0), achats: ['cabane', 'cabaneEtage'] };
  const ferme8 = creerFerme(T0);
  /** Centre (x, z) de la case (i, j), à toutes les tailles. */
  const centre = (i: number, j: number) => ({ x: i - 3.5, z: j - 3.5 });

  it('ferme 12 : la gamelle glissée au doigt vers (7, −2) vise cette case, et elle est acceptée', () => {
    expect(tailleGrille(ferme12)).toBe(12);
    const { x, z } = centre(7, -2);
    const coin = coinVise('gamelle', 0, { dx: 0, dz: 0 }, { x, z }, 12);
    expect(coin).toEqual({ i: 7, j: -2 });
    expect(verifierPose(ferme12, 'gamelle', coin!, 0).ok).toBe(true);
  });

  it('ferme 12 : au clavier, la flèche du haut mène la gamelle jusqu’en (7, −2)', () => {
    let c = { i: 7, j: 0 };
    for (let n = 0; n < 2; n++) {
      const v = caseVoisine(c, 'ArrowUp')!;
      expect(caseDansFerme(v, tailleGrille(ferme12))).toBe(true);
      c = v;
    }
    expect(c).toEqual({ i: 7, j: -2 });
    expect(verifierPose(ferme12, 'gamelle', c, 0).ok).toBe(true);
    // Au bord de la ferme 12 (−2) : la flèche ne sort pas.
    expect(caseDansFerme(caseVoisine(c, 'ArrowUp')!, 12)).toBe(false);
  });

  it('ferme 12 : les bords suivent ±6 et une mangeoire reste dans la ferme', () => {
    expect(coinDepuisCentre('foin', 0, -5.9, 5.9, 12)).toEqual({ i: -2, j: 9 });
    expect(coinDepuisCentre('foin', 0, 6.1, 0, 12)).toBeNull();
    expect(coinDepuisCentre('mangeoire', 0, 5.9, 0.5, 12)).toEqual({ i: 8, j: 4 });
    expect(coinDepuisCentre('mangeoire', 1, 0.5, -5.9, 12)).toEqual({ i: 4, j: -2 });
  });

  it('ferme 8 : (8, 2) et (7, −2) restent refusés, au doigt comme au clavier', () => {
    expect(tailleGrille(ferme8)).toBe(8);
    const a = centre(8, 2);
    expect(coinDepuisCentre('gamelle', 0, a.x, a.z, 8)).toBeNull();
    const b = centre(7, -2);
    expect(coinDepuisCentre('gamelle', 0, b.x, b.z, 8)).toBeNull();
    expect(caseDansFerme({ i: 8, j: 2 }, 8)).toBe(false);
    expect(caseDansFerme({ i: 7, j: -1 }, 8)).toBe(false);
    expect(verifierPose(ferme8, 'gamelle', { i: 8, j: 2 }, 0).ok).toBe(false);
  });
});

describe('la cabane se prend au doigt comme les autres objets (étape B)', () => {
  const ferme8 = creerFerme(T0);
  const ferme14: Ferme = {
    ...creerFerme(T0),
    achats: ['cabane', 'cabaneEtage', 'cabaneManoir'],
  };

  it('maison en modules : la cabane de base fait 2 × 2 à toutes les tailles de terrain', () => {
    expect(tailleTournee('cabane', 0, 8)).toEqual({ largeur: 2, profondeur: 2 });
    expect(tailleTournee('cabane', 0, 14)).toEqual({ largeur: 2, profondeur: 2 });
    expect(tailleTournee('cabane', 1, 14)).toEqual({ largeur: 2, profondeur: 2 });
    expect(tailleTournee('mangeoire', 1)).toEqual({ largeur: 1, profondeur: 2 });
  });

  it('toutes ses cases la désignent, à toutes les tailles', () => {
    for (const ferme of [ferme8, ferme14]) {
      const t = tailleGrille(ferme);
      const presents = objetsPresents(ferme);
      expect(presents).toContain('cabane');
      const cabane = ferme.disposition.cabane!;
      const { largeur, profondeur } = tailleTournee('cabane', cabane.rotation, t);
      for (let di = 0; di < largeur; di++) {
        for (let dj = 0; dj < profondeur; dj++) {
          const c = { i: cabane.i + di, j: cabane.j + dj };
          expect(objetSurCase(c, presents, ferme.disposition, t)).toBe('cabane');
        }
      }
    }
  });

  it('tenue par son milieu, elle reste où elle est (centre ↔ coin)', () => {
    const t = tailleGrille(ferme14);
    const pose = ferme14.disposition.cabane!;
    const c = centreEmprise('cabane', pose, t);
    expect(coinDepuisCentre('cabane', pose.rotation, c.x, c.z, t)).toEqual({
      i: pose.i,
      j: pose.j,
    });
    // Touchée par un coin : l'objet garde cet écart avec le doigt (pas de saut).
    const a = ancrage('cabane', pose, { x: c.x - 1.5, z: c.z - 1 }, t);
    expect(a).toEqual({ dx: -1.5, dz: -1 });
    // Un doigt posé loin : l'écart est borné à deux cases.
    expect(ancrage('cabane', pose, { x: c.x - 3, z: c.z - 2.5 }, t)).toEqual({ dx: -2, dz: -2 });
  });
});
