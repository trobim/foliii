import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEXTES } from '@foliii/content';
import {
  actionsNid,
  agir,
  apparenceNid,
  creerFerme,
  messageNid,
  texteDe,
  type Ferme,
} from '@foliii/game-core';
import { chevauche, decaler, rectsMenu, type Rect } from './geometrie';
import { HAUT_RESERVE } from './MenuCochon';
import {
  anglesNid,
  boiteNid,
  centreMenuNid,
  dispositionNid,
  MenuNid,
  MESURES_NID,
} from './MenuNid';
import { TI } from './textes';

const T0 = 1_800_000_000_000;
/** Largeur d'un libellé de 17 px en gras, large (10 px par lettre + 16 px de bord). */
const largeur = (texte: string) => texte.length * 10 + 16;

const contente = (f: Ferme): Ferme => ({
  ...f,
  cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
});
const triste = (f: Ferme): Ferme => ({
  ...f,
  cochons: f.cochons.map((c) => ({ ...c, bonheur: 0, satiete: 40 })),
});
/** Le nid ne se prépare qu'après un mini-défi réussi (règle de Fabio, 12/12). */
const preparer = (f: Ferme) =>
  agir(f, { type: 'preparerNid', miniDefiReussi: true, graine: 3 }, T0).ferme;

/** Les trois états du nid tels que l'écran les reçoit de game-core. */
const PLAT = creerFerme(T0);
const PRET = preparer(triste(creerFerme(T0)));
const SIESTE = preparer(contente(creerFerme(T0)));

const MOTS_INTERDITS = /couple|sexe|partenaire|recette|💞/i;

describe('menu du nid : ce que le toucher propose (actionsNid de game-core)', () => {
  it('nid plat : « Préparer le nid » seul, en haut, avec son étincelle', () => {
    expect(actionsNid(PLAT)).toEqual(['preparerNid']);
    const html = renderToStaticMarkup(
      <MenuNid ref={null} actions={actionsNid(PLAT)} apparence="plat" onAction={() => {}} />,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain(`aria-label="${TI.etatsNid.plat}"`);
    expect(html).toContain(TI.preparerNid);
    expect(html).toContain('preparer-nid');
    expect(html).not.toContain(TI.defaireNid);
    expect(html).not.toMatch(MOTS_INTERDITS);
  });

  it('nid prêt sans duo possible : « Défaire le nid », et Piquou dit pourquoi', () => {
    expect(PRET.nid.etat).toBe('prepare');
    expect(apparenceNid(PRET)).toBe('dore');
    const html = renderToStaticMarkup(
      <MenuNid ref={null} actions={actionsNid(PRET)} apparence="dore" onAction={() => {}} />,
    );
    expect(html).toContain(TI.defaireNid);
    expect(html).toContain(`aria-label="${TI.etatsNid.dore}"`);
    expect(html).not.toContain(TI.preparerNid);
    const message = texteDe(messageNid(PRET, T0));
    expect(message.startsWith(TEXTES.reproduction.nidAttend)).toBe(true);
    expect(message.length).toBeGreaterThan(TEXTES.reproduction.nidAttend.length);
  });

  it('défi passé : le nid reste plat, on peut retenter, Piquou le dit sans gronder', () => {
    const r = agir(PLAT, { type: 'preparerNid', miniDefiReussi: false, graine: 3 }, T0);
    expect(r.ferme.nid).toEqual(PLAT.nid);
    expect(apparenceNid(r.ferme)).toBe('plat');
    expect(actionsNid(r.ferme)).toEqual(['preparerNid']);
    expect(TEXTES.reproduction.nidPasReussi).not.toMatch(/quand même/);
    expect(TEXTES.reproduction.nidPasReussi).not.toMatch(MOTS_INTERDITS);
  });

  it('sieste au nid : aucun bouton (pas de menu), Piquou dit « Chut » et le temps restant', () => {
    expect(SIESTE.nid.etat).toBe('occupe');
    expect(actionsNid(SIESTE)).toEqual([]);
    const message = texteDe(messageNid(SIESTE, T0 + 60_000));
    expect(message).toContain('💤');
    expect(message).toMatch(/\d+ min/);
  });

  it('un toucher sur un bouton envoie son action, et seulement la sienne', () => {
    const recues: string[] = [];
    const menu = MenuNid({
      ref: null,
      actions: ['preparerNid', 'defaireNid'],
      apparence: 'plat',
      onAction: (a) => recues.push(a),
    }) as ReactElement<{ children: ReactElement<{ onClick: () => void; texte: string }>[] }>;
    const boutons = menu.props.children;
    expect(boutons.map((b) => b.props.texte)).toEqual([TI.preparerNid, TI.defaireNid]);
    boutons[1]!.props.onClick();
    boutons[0]!.props.onClick();
    expect(recues).toEqual(['defaireNid', 'preparerNid']);
  });

  it('les phrases du nid (Piquou et boutons) ne disent jamais couple, sexe, partenaire, recette', () => {
    for (const f of [PLAT, PRET, SIESTE]) {
      expect(texteDe(messageNid(f, T0))).not.toMatch(MOTS_INTERDITS);
    }
    for (const t of [TI.preparerNid, TI.defaireNid, ...Object.values(TI.etatsNid)]) {
      expect(t).not.toMatch(MOTS_INTERDITS);
    }
  });
});

describe('menu du nid : mise en page', () => {
  const largeurs = (n: number) =>
    [TI.preparerNid, TI.defaireNid].slice(0, n).map((t) => Math.max(64, largeur(t)));

  it('une action au-dessus du nid ; deux, au-dessus et au-dessous', () => {
    expect(anglesNid(1)).toEqual([0]);
    expect(anglesNid(2)).toEqual([0, 180]);
    expect(dispositionNid(['preparerNid']).map((d) => d.angle)).toEqual([0]);
  });

  it('boutons de 64 px (action principale), et le nid a de la place dans l’anneau', () => {
    expect(MESURES_NID.bouton).toBeGreaterThanOrEqual(64);
    expect(MESURES_NID.rayon - MESURES_NID.bouton / 2).toBeGreaterThanOrEqual(40);
  });

  it('deux boutons : disques et libellés ne se touchent pas (8 px d’air)', () => {
    const rects = rectsMenu(anglesNid(2), MESURES_NID, largeurs(2));
    const tous = rects.flatMap((r) => [r.disque, r.libelle]);
    const air = (r: Rect): Rect => ({
      gauche: r.gauche - 4,
      droite: r.droite + 4,
      haut: r.haut - 4,
      bas: r.bas + 4,
    });
    expect(chevauche(air(rects[0]!.disque), air(rects[1]!.disque))).toBe(false);
    expect(chevauche(air(rects[0]!.libelle), air(rects[1]!.libelle))).toBe(false);
    expect(tous).toHaveLength(4);
  });

  it.each([
    { nom: 'téléphone', largeur: 390, hauteur: 844 },
    { nom: 'tablette', largeur: 810, hauteur: 1080 },
  ])('$nom : tient à l’écran, sous la ligne du haut, loin des boutons de coin', (ecran) => {
    // Les quatre boutons de coin (64 px à 12 px des bords).
    const coins: Rect[] = [
      { gauche: 12, droite: 76, haut: 12, bas: 76 },
      { gauche: ecran.largeur - 76, droite: ecran.largeur - 12, haut: 12, bas: 76 },
      { gauche: 12, droite: 76, haut: ecran.hauteur - 76, bas: ecran.hauteur - 12 },
      {
        gauche: ecran.largeur - 76,
        droite: ecran.largeur - 12,
        haut: ecran.hauteur - 76,
        bas: ecran.hauteur - 12,
      },
    ];
    for (const n of [1, 2]) {
      const angles = anglesNid(n);
      const boite = boiteNid(angles, largeurs(n));
      for (let x = 0; x <= ecran.largeur; x += 30) {
        for (let y = 0; y <= ecran.hauteur; y += 60) {
          const c = centreMenuNid({ x, y }, angles, ecran, coins, largeurs(n));
          expect(c.x - boite.gauche).toBeGreaterThanOrEqual(8);
          expect(c.x + boite.droite).toBeLessThanOrEqual(ecran.largeur - 8);
          expect(c.y - boite.haut).toBeGreaterThanOrEqual(HAUT_RESERVE + 8);
          expect(c.y + boite.bas).toBeLessThanOrEqual(ecran.hauteur - 8);
          for (const r of rectsMenu(angles, MESURES_NID, largeurs(n))) {
            for (const coin of coins) {
              expect(chevauche(decaler(r.disque, c), coin)).toBe(false);
              expect(chevauche(decaler(r.libelle, c), coin)).toBe(false);
            }
          }
        }
      }
    }
  });

  it('au milieu de la prairie, le menu reste centré sur l’endroit touché', () => {
    const ecran = { largeur: 390, hauteur: 844 };
    expect(centreMenuNid({ x: 200, y: 420 }, anglesNid(1), ecran, [])).toEqual({
      x: 200,
      y: 420,
    });
  });
});
