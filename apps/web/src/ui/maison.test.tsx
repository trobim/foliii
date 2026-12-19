import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MODULES_MAISON,
  NIVEAUX,
  TEXTES_MAISON,
  TEXTES_PLACEMENT as TP,
  type SorteModule,
} from '@foliii/content';
import {
  agir,
  casesPossibles,
  creerFerme,
  deplacerObjet,
  poserModule,
  texteDe,
  type Action,
  type Ferme,
} from '@foliii/game-core';
import { aUneIllustration, ICONES_MAISON, ICONES_MARCHE } from './Illustrations';
import { actionsCabane, anglesCabane, evolutionCabane, MenuCabane } from './MenuCabane';
import { DESSIN_ACHAT } from './MarcheCartes';
import {
  cartesTiroir,
  coinCentre,
  enCases,
  etagesTiroir,
  hauteurMaison,
  ligneCarte,
  nomEtage,
  nomModule,
  placeSousDoigt,
  placesDe,
  surEmprise,
  texteEtageVerrouille,
  texteSansPlace,
  verdictFantome,
} from './maisonUi';
import { rotationSuivante, texteRefus, texteSansRotation } from './deplacement';
import { sonDeLAction, sonDesEvenements } from './sons';
import { BarreFantome, TiroirMaison } from './TiroirMaison';
import { TI } from './textes';

const HEURE = 60 * 60 * 1_000;
const T0 = 1_000 * HEURE;
const xpDu = (niveau: number) => NIVEAUX.find((n) => n.niveau === niveau)!.xp;
const rien = () => {};

/** Une ferme neuve (8 × 8, cabane en 0,0), à ce niveau, avec ces pièces. */
function ferme(niveau = 4, pieces = 1_000): Ferme {
  const f = creerFerme(T0);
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

function pose(f: Ferme, sorte: SorteModule, i: number, j: number, etage: 1 | 2 | 3 = 1): Ferme {
  const r = poserModule(f, { sorte, i, j, etage });
  expect(r.ok, texteDe(r.message)).toBe(true);
  return r.ferme;
}

describe('menu de la maison (cabane en modules)', () => {
  const rendre = (
    f: Ferme,
    moduleTouche: boolean,
    etages = 1,
    etageVu: 1 | 2 | 3 | null = null,
  ) => {
    const e = evolutionCabane(f);
    return renderToStaticMarkup(
      <MenuCabane
        ref={null}
        actions={actionsCabane(e, moduleTouche)}
        agrandir={e}
        nettoyerConseille={false}
        onAction={rien}
        nomRanger={moduleTouche ? 'Chambre, étage 1' : undefined}
        etages={etages}
        etageVu={etageVu}
        onEtage={rien}
      />,
    );
  };

  it('la cabane touchée : Nettoyer, Construire, Agrandir (le terrain) ; pas de Ranger', () => {
    const f = ferme();
    expect(actionsCabane(evolutionCabane(f))).toEqual(['nettoyer', 'construire', 'agrandir']);
    const html = rendre(f, false);
    expect(html).toContain(`>${TI.construire}<`);
    expect(html).not.toContain('ranger-module');
    expect(html).not.toContain('etages-cabane');
  });

  it('un module touché : Ranger en plus, avec le nom du module pour les lecteurs d’écran', () => {
    const f = ferme();
    expect(actionsCabane(evolutionCabane(f), true)).toEqual([
      'nettoyer',
      'construire',
      'agrandir',
      'ranger',
    ]);
    const html = rendre(f, true);
    expect(html).toContain(`>${TEXTES_MAISON.menu.ranger}<`);
    expect(html).toContain(`aria-label="${TEXTES_MAISON.menu.ranger}, Chambre, étage 1"`);
  });

  it('les boutons se placent sans libellés l’un sur l’autre (2 en haut, le reste en bas)', () => {
    expect(anglesCabane(2)).toEqual([0, 180]);
    expect(anglesCabane(3)).toEqual([315, 45, 180]);
    expect(anglesCabane(4)).toEqual([315, 45, 135, 225]);
  });

  it('maison à 2 étages : un bouton par étage, celui qu’on regarde est enfoncé', () => {
    const html = rendre(ferme(), false, 2, 2);
    expect(html).toContain('etages-cabane');
    expect(html).toContain(`aria-label="${nomEtage(1)}"`);
    expect(html).toContain(`aria-label="${nomEtage(2)}"`);
    expect(html).not.toContain(`aria-label="${nomEtage(3)}"`);
    expect(html).toMatch(/aria-pressed="true"[^>]*aria-label="Étage 2"/);
    expect(html).toMatch(/aria-pressed="false"[^>]*aria-label="Étage 1"/);
  });

  it('hauteur de la maison : 1 sans module en hauteur, 2 avec une chambre sur la cabane', () => {
    const f = ferme(6);
    expect(hauteurMaison(f)).toBe(1);
    const g = pose(f, 'dormir', 0, 0, 2);
    expect(hauteurMaison(g)).toBe(2);
    expect(nomModule(g.maison!.modules[0]!)).toBe('Chambre, étage 2');
  });
});

describe('le tiroir des modules', () => {
  it('niveau 2 : chambre et cuisine avec leur prix, tunnel et salle de jeu sous cadenas', () => {
    const cartes = cartesTiroir(ferme(2, 90));
    expect(cartes.map((c) => c.sorte)).toEqual(MODULES_MAISON.map((m) => m.sorte));
    const par = Object.fromEntries(cartes.map((c) => [c.sorte, c]));
    expect(par.dormir).toMatchObject({ etat: 'prix', assez: false });
    expect(par.manger).toMatchObject({ etat: 'prix', assez: true });
    expect(par.jouer).toMatchObject({ etat: 'verrou', niveau: 4 });
    expect(ligneCarte(par.jouer!)).toBe('Niveau 4');
    expect(ligneCarte(par.manger!)).toBe('80');
  });

  it('un module offert attend (ancien joueur) : « Offert » sur toutes les sortes débloquées', () => {
    const f: Ferme = { ...ferme(4, 0), maison: { modules: [], offerts: 1 } };
    const cartes = cartesTiroir(f);
    expect(cartes.filter((c) => c.etat === 'offert').map((c) => c.sorte)).toEqual([
      'dormir',
      'manger',
      'jouer',
      'tunnel',
    ]);
    expect(ligneCarte(cartes[0]!)).toBe(TEXTES_MAISON.menu.offert);
  });

  it('étages : le 1 ouvert, les autres avec leur niveau et un refus doux', () => {
    const e = etagesTiroir(ferme(4));
    expect(e.map((x) => [x.etage, x.ouvert, x.niveau])).toEqual([
      [1, true, 1],
      [2, false, 6],
      [3, false, 8],
    ]);
    expect(texteEtageVerrouille(e[1]!)).toBe('L’étage 2 s’ouvre au niveau 6. Encore un effort !');
    expect(etagesTiroir(ferme(8)).every((x) => x.ouvert)).toBe(true);
  });

  it('rendu : titre, 3 étages, 4 cartes avec dessin, carte choisie enfoncée', () => {
    const f = ferme(4);
    const html = renderToStaticMarkup(
      <TiroirMaison
        cartes={cartesTiroir(f)}
        etages={etagesTiroir(f)}
        etage={1}
        sorte="dormir"
        onSorte={rien}
        onEtage={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain(TEXTES_MAISON.menu.tiroir);
    expect(html.match(/data-etage=/g)).toHaveLength(3);
    expect(html.match(/data-sorte=/g)).toHaveLength(4);
    expect(html).toMatch(/aria-pressed="true"[^>]*data-sorte="dormir"/);
    expect(html).toContain('aria-disabled="true" data-etage="2"');
    // Aucun « pièce » pour parler d'une salle : on dit son nom.
    for (const m of MODULES_MAISON) expect(html).toContain(`>${m.nom}<`);
  });

  it('chaque sorte a son dessin, et les terrains qui s’agrandissent aussi', () => {
    for (const s of Object.values(ICONES_MAISON)) expect(aUneIllustration(s), s).toBe(true);
    for (const a of ['cabane', 'cabaneEtage', 'cabaneManoir'] as const) {
      expect(DESSIN_ACHAT[a]).toMatch(/^terrain-/);
    }
    expect(DESSIN_ACHAT.cabaneManoir).toBe(ICONES_MARCHE.terrain3);
  });
});

describe('le fantôme et les places qui brillent', () => {
  it('places de game-core ; le doigt sur une place la désigne', () => {
    const f = ferme(4);
    const places = placesDe(f, 'dormir', 1);
    expect(places.length).toBeGreaterThan(0);
    const p = places[0]!;
    expect(placeSousDoigt('dormir', places, p.i + 1, p.j + 1)).toEqual(p);
    expect(placeSousDoigt('dormir', places, 7.5, 7.5)).toBeNull();
  });

  it('du point de la scène au coin du module (centré sous le doigt)', () => {
    // Case i va de x = i − 4 à i − 3 (ferme 8 × 8).
    expect(enCases({ x: -1, z: 0 })).toEqual({ fi: 3, fj: 4 });
    expect(coinCentre('dormir', 3.2, 4.4)).toEqual({ i: 2, j: 3 });
    expect(coinCentre('tunnel', 3.2, 4.4)).toEqual({ i: 3, j: 4 });
    expect(surEmprise('dormir', { i: 2, j: 3 }, 3.9, 4.9)).toBe(true);
    expect(surEmprise('dormir', { i: 2, j: 3 }, 5, 3)).toBe(false);
  });

  it('vert sur une place qui brille ; rouge avec la raison ailleurs', () => {
    const f = ferme(4);
    const p = placesDe(f, 'dormir', 1)[0]!;
    expect(verdictFantome(f, { sorte: 'dormir', ...p })).toEqual({ ok: true });
    expect(verdictFantome(f, { sorte: 'dormir', i: 5, j: 5, etage: 1 })).toEqual({
      ok: false,
      texte: TEXTES_MAISON.refus.pasColle,
    });
    expect(verdictFantome(ferme(4, 10), { sorte: 'dormir', ...p })).toEqual({
      ok: false,
      texte: 'Il manque 90 pièces. Un villageois va bien passer !',
    });
  });

  it('aucune place : la raison (sol plein, étage fermé, tunnel en hauteur)', () => {
    const plein = pose(ferme(4), 'dormir', 2, 0);
    expect(placesDe(plein, 'manger', 1)).toEqual([]);
    expect(texteSansPlace(plein, 'manger', 1)).toBe(TEXTES_MAISON.refus.solPleinTerrain);
    expect(texteSansPlace(ferme(4), 'dormir', 2)).toBe(
      'L’étage 2 s’ouvre au niveau 6. Encore un effort !',
    );
    expect(texteSansPlace(ferme(6), 'tunnel', 2)).toBe(TEXTES_MAISON.refus.tunnelEnHaut);
  });

  it('barre sous le fantôme : refus doux, Annuler, Poser grisé tant que ça ne va pas', () => {
    const html = renderToStaticMarkup(
      <BarreFantome
        valide={false}
        refus={TEXTES_MAISON.refus.pasColle}
        glisse={false}
        nom="Chambre à poser, étage 1"
        onPoser={rien}
        onAnnuler={rien}
      />,
    );
    expect(html).toContain(TEXTES_MAISON.refus.pasColle);
    expect(html).toContain(`>${TEXTES_MAISON.menu.annuler}<`);
    expect(html).toMatch(/data-testid="fantome-poser" aria-disabled="true"/);
  });
});

describe('poser, ranger : par agir (le même chemin que les autres actions)', () => {
  it('poser : prix payé, message de pose, son « pose » ; ranger : prix rendu, son « pièce »', () => {
    const f = ferme(4, 500);
    const p = placesDe(f, 'dormir', 1)[0]!;
    const action: Action = { type: 'poserModule', sorte: 'dormir', ...p };
    const r = agir(f, action, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(400);
    expect(texteDe(r.message)).toBe(MODULES_MAISON[0]!.pose);
    expect(sonDeLAction(action, r)).toBe('pose');
    const id = r.ferme.maison!.modules[0]!.id;
    const ranger: Action = { type: 'retirerModule', id };
    const r2 = agir(r.ferme, ranger, T0);
    expect(r2.ferme.pieces).toBe(500);
    expect(texteDe(r2.message)).toBe('Rangé ! 100 pièces rendues, rien ne se perd.');
    expect(sonDeLAction(ranger, r2)).toBe('piece');
  });

  it('ranger un module qui porte un étage : refus doux, rien ne change, pas de son', () => {
    let f = pose(ferme(6, 1_000), 'dormir', 2, 0);
    f = pose(f, 'jouer', 2, 0, 2);
    const id = f.maison!.modules[0]!.id;
    const action: Action = { type: 'retirerModule', id };
    const r = agir(f, action, T0);
    expect(r.ok).toBe(false);
    expect(texteDe(r.message)).toBe(TEXTES_MAISON.refus.porteUnEtage);
    expect(sonDeLAction(action, r)).toBeNull();
  });

  it('modules offerts d’un ancien joueur : annonce de Piquou et son de fête', () => {
    const e = {
      type: 'maisonOfferte' as const,
      n: 2,
      message: { groupe: 'maison' as const, cle: 'messages.offerts' as const, valeurs: { n: 2 } },
    };
    expect(texteDe(e.message)).toBe('Nouveau ! Ta maison se construit en modules. 2 offerts !');
    expect(sonDesEvenements([e])).toBe('bravo');
  });
});

/**
 * Le garde-manger et les petits pots (19 décembre 2026) partent au milieu de la ferme : on les range
 * d'abord au fond (la plus grande somme i + j), comme dans les tests de game-core, pour garder la
 * place que la maison tournée décrit ici. La règle est la même : on déplace un objet.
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

describe('déplacer la cabane qui porte une maison', () => {
  it('la tourner : toute la maison tourne ; collée au coin, refus doux refus.deplacer', () => {
    const f = pose(ferme(4), 'dormir', 2, 0);
    const c = f.disposition.cabane;
    // Au coin (0, 0), la maison tournée sortirait de la ferme : aucun quart de tour possible.
    expect(rotationSuivante(f, 'cabane', c, 0)).toBeNull();
    expect(texteRefus(f, 'cabane', c, 1)).toBe(TEXTES_MAISON.refus.deplacer);
    expect(texteSansRotation(f, 'cabane')).toBe(TEXTES_MAISON.refus.deplacer);
    expect(texteSansRotation(ferme(4), 'cabane')).toBe(TP.bloque);
    expect(texteDe(deplacerObjet(f, 'cabane', c, 1).message)).toBe(TEXTES_MAISON.refus.deplacer);
    // Au milieu, « Tourner » trouve un quart de tour et la chambre passe devant.
    const g = deplacerObjet(ecarterGardeMangerEtPots(f), 'nid', { i: 6, j: 3 }, 1).ferme;
    const ici = { i: 2, j: 1 };
    expect(rotationSuivante(g, 'cabane', ici, 0)).toBe(1);
    const t = deplacerObjet(g, 'cabane', ici, 1);
    expect(t.ok).toBe(true);
    expect(t.ferme.maison!.modules.map((m) => [m.i, m.j])).toEqual([[2, 3]]);
  });

  it('la poser où la maison ne tient pas : refus.deplacer', () => {
    const f = pose(ferme(4), 'dormir', 2, 0);
    expect(texteRefus(f, 'cabane', { i: 6, j: 0 }, 0)).toBe(TEXTES_MAISON.refus.deplacer);
    expect(texteRefus(f, 'cabane', null, 0)).toBe(TEXTES_MAISON.refus.deplacer);
  });
});
