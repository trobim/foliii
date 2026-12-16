import { describe, expect, it } from 'vitest';
import { NEIGE, TEXTES_NEIGE } from '@foliii/content';
import {
  agir,
  CIBLE_POUPI,
  creerFerme,
  etatNeige,
  type Ferme,
  type Message,
} from '@foliii/game-core';
import { centreMenuGivre, boiteGivre, MESURES_GIVRE } from './MenuGivre';
import {
  annonceNeige,
  annonceRetour,
  estPageNeige,
  anglesGivre,
  decouperMessage,
  dureeGeste,
  nourrituresAOffrir,
  texteAdoptions,
  toucherGivre,
  toucherPoupi,
} from './neige';
import { sonDeLAction } from './sons';
import { chevauche, pointSurCercle, rectsBoutonRond } from './geometrie';

const T0 = 1_800_000_000_000;
/** Une ferme au niveau de la porte de glace (NIVEAUX : 1900 XP pour le niveau 10). */
const niveau10 = (): Ferme => ({ ...creerFerme(T0), xp: 1900 });

describe('Mont Givre : ce que fait un toucher', () => {
  it('un Givre à la jauge pas pleine ouvre le menu ; pleine, il vient ou il attend', () => {
    const vue = etatNeige(niveau10(), T0);
    const g = vue.givre[0]!;
    expect(toucherGivre(g)).toBe('menu');
    expect(toucherGivre({ ...g, confiance: 5, pleine: true, attente: 'pret' })).toBe('adopter');
    expect(toucherGivre({ ...g, pleine: true, attente: 'fermePleine' })).toBe('attente');
    expect(toucherGivre({ ...g, pleine: true, attente: 'plusAujourdhui' })).toBe('attente');
    expect(toucherGivre(undefined)).toBe('rien');
  });

  it('Poupi : rien tant que la grotte est fermée, puis le menu, puis il vient', () => {
    const p = etatNeige(niveau10(), T0).poupi;
    expect(p.etat).toBe('cache');
    expect(toucherPoupi(p)).toBe('rien');
    const ouvert = { ...p, etat: 'grotteOuverte' as const };
    expect(toucherPoupi(ouvert)).toBe('menu');
    expect(toucherPoupi({ ...ouvert, confiance: p.flocons, attente: 'pret' })).toBe('adopter');
    expect(toucherPoupi({ ...ouvert, confiance: p.flocons, attente: 'fermePleine' })).toBe(
      'attente',
    );
    expect(toucherPoupi({ ...p, etat: 'retrouve' })).toBe('rien');
  });
});

describe('Mont Givre : le menu en cercle', () => {
  it('Parler, Offrir, Attendre sur l’arc du bas (gauche, dessous, droite)', () => {
    const [parler, offrir, attendre] = anglesGivre(3).map((a) => pointSurCercle(a, 92));
    expect(parler!.x).toBeLessThan(0);
    expect(offrir!.x).toBe(0);
    expect(attendre!.x).toBeGreaterThan(0);
    for (const p of [parler!, offrir!, attendre!]) expect(p.y).toBeGreaterThan(0);
  });

  it('aucun bouton ni libellé ne se chevauche (gestes et nourritures)', () => {
    const m = MESURES_GIVRE;
    for (const n of [3, 4]) {
      const rects = anglesGivre(n).map((a) =>
        rectsBoutonRond(pointSurCercle(a, m.rayon), 84, false, m.bouton, m.hauteurLibelle),
      );
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i]!;
          const b = rects[j]!;
          expect(chevauche(a.disque, b.disque), `${n} : disques ${i}/${j}`).toBe(false);
          expect(chevauche(a.libelle, b.disque), `${n} : libellé ${i}/disque ${j}`).toBe(false);
          expect(chevauche(a.disque, b.libelle), `${n} : disque ${i}/libellé ${j}`).toBe(false);
        }
      }
    }
  });

  it('le menu reste dans l’écran d’un petit téléphone, même autour d’un Givre au bord', () => {
    const ecran = { largeur: 360, hauteur: 640 };
    const angles = anglesGivre(4);
    const boite = boiteGivre(angles);
    for (const tete of [
      { x: 5, y: 600 },
      { x: 355, y: 90 },
    ]) {
      const c = centreMenuGivre(tete, angles, ecran, []);
      expect(c.x - boite.gauche).toBeGreaterThanOrEqual(0);
      expect(c.x + boite.droite).toBeLessThanOrEqual(ecran.largeur);
      expect(c.y + boite.bas).toBeLessThanOrEqual(ecran.hauteur);
    }
  });

  it('Offrir propose les nourritures du Mont Givre, le champignon seulement s’il y en a', () => {
    const avec = nourrituresAOffrir({ champignons: 1 }).map((n) => n.id);
    expect(avec).toEqual([...NEIGE.nourrituresOffertes]);
    const sans = nourrituresAOffrir({ champignons: 0 }).map((n) => n.id);
    expect(sans).not.toContain('champignons-exotiques');
    expect(sans).toHaveLength(NEIGE.nourrituresOffertes.length - 1);
  });

  it('le tempo des gestes vient de NEIGE.tempo (Attendre dure plus longtemps)', () => {
    expect(dureeGeste('parler')).toBe(NEIGE.tempo.gesteMs);
    expect(dureeGeste('offrir')).toBe(NEIGE.tempo.gesteMs);
    expect(dureeGeste('attendre')).toBe(NEIGE.tempo.attendreMs);
  });
});

describe('Mont Givre : textes', () => {
  it('la réaction d’abord, la suite (adoption, attente) à part', () => {
    const suite: Message = { groupe: 'neige', cle: 'adoption.fermePleine', valeurs: {} };
    const m: Message = { groupe: 'neige', cle: 'reactions.dejaFait', valeurs: {}, suite };
    const { tete, suite: s } = decouperMessage(m);
    expect(tete.suite).toBeUndefined();
    expect(tete.cle).toBe('reactions.dejaFait');
    expect(s).toBe(suite);
    expect(decouperMessage(suite).suite).toBeNull();
  });

  it('Piquou : « Ton premier Givre ! » pour la page du Givre, rien de spécial ailleurs', () => {
    const page = (typeId: 'givre' | 'poupi' | 'skinny') => ({
      type: 'nouvellePage' as const,
      typeId,
      message: { groupe: 'carnet' as const, cle: 'nouvellePage' as const, valeurs: {} },
    });
    expect(annonceNeige(page('givre'))).toBe(TEXTES_NEIGE.piquou.premierGivre);
    expect(annonceNeige(page('skinny'))).toBeNull();
    // Poupi : sa carte plein écran suffit. Les pages de la Neige passent par l'adoption.
    expect(annonceNeige(page('poupi'))).toBeNull();
    expect(estPageNeige(page('givre'))).toBe(true);
    expect(estPageNeige(page('poupi'))).toBe(true);
    expect(estPageNeige(page('skinny'))).toBe(false);
  });

  it('au retour, Piquou fête Poupi d’abord, sinon le dernier Givre, sinon se tait', () => {
    expect(annonceRetour([])).toBeNull();
    expect(annonceRetour([{ id: 'givre-1', nom: 'Sorbet' }])).toBe(
      'Bienvenue à la ferme, Sorbet ! On te garde un coin au frais.',
    );
    expect(
      annonceRetour([
        { id: 'givre-1', nom: 'Sorbet' },
        { id: CIBLE_POUPI, nom: 'Poupi' },
      ]),
    ).toBe(TEXTES_NEIGE.piquou.poupiFerme);
  });

  it('« Givre aujourd’hui : 2 »', () => {
    expect(texteAdoptions(2)).toBe('Givre aujourd’hui : 2');
  });
});

describe('Mont Givre : sons', () => {
  it('un geste adoré fait plaisir à entendre, une adoption c’est la fête, un refus se tait', () => {
    const f = niveau10();
    const cible = etatNeige(f, T0).givre[0]!.id;
    const action = { type: 'gesteNeige' as const, cible, geste: 'parler' as const };
    expect(sonDeLAction(action, { ok: true, neige: { resultat: 'adore', gain: 2 } })).toBe('couic');
    expect(sonDeLAction(action, { ok: true, neige: { resultat: 'bof', gain: 0 } })).toBeNull();
    expect(sonDeLAction(action, { ok: true, neige: { adopte: cible } })).toBe('bravo');
    expect(sonDeLAction(action, { ok: false })).toBeNull();
    // Avant la porte : refus gentil, aucun son.
    const r = agir(creerFerme(T0), action, T0);
    expect(r.ok).toBe(false);
    expect(sonDeLAction(action, r)).toBeNull();
  });
});
