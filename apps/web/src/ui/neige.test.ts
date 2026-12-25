import { describe, expect, it } from 'vitest';
import { TEXTES_NEIGE } from '@foliii/content';
import {
  agir,
  CIBLE_POUPI,
  creerFerme,
  etatNeige,
  type Ferme,
  type Message,
} from '@foliii/game-core';
import {
  annonceNeige,
  annonceRetour,
  estPageNeige,
  decouperMessage,
  texteAdoptions,
  toucherGivre,
  toucherPoupi,
} from './neige';
import { sonDeLAction } from './sons';

const T0 = 1_800_000_000_000;
/** Une ferme au niveau de la porte de glace (NIVEAUX : 1900 XP pour le niveau 10). */
const niveau10 = (): Ferme => ({ ...creerFerme(T0), xp: 1900 });

describe('Mont Givre : ce que fait un toucher', () => {
  it('un Givre à la jauge pas pleine lance l’aventure ; pleine, il vient ou il attend', () => {
    const vue = etatNeige(niveau10(), T0);
    const g = vue.givre[0]!;
    expect(toucherGivre(g)).toBe('aventure');
    expect(toucherGivre({ ...g, confiance: 5, pleine: true, attente: 'pret' })).toBe('adopter');
    expect(toucherGivre({ ...g, pleine: true, attente: 'fermePleine' })).toBe('attente');
    expect(toucherGivre({ ...g, pleine: true, attente: 'plusAujourdhui' })).toBe('attente');
    expect(toucherGivre(undefined)).toBe('rien');
  });

  it('Poupi : rien tant que la grotte est fermée, puis la glissade, puis il vient', () => {
    const p = etatNeige(niveau10(), T0).poupi;
    expect(p.etat).toBe('cache');
    expect(toucherPoupi(p)).toBe('rien');
    const ouvert = { ...p, etat: 'grotteOuverte' as const };
    expect(toucherPoupi(ouvert)).toBe('aventure');
    expect(toucherPoupi({ ...ouvert, confiance: p.flocons, attente: 'pret' })).toBe('adopter');
    expect(toucherPoupi({ ...ouvert, confiance: p.flocons, attente: 'fermePleine' })).toBe(
      'attente',
    );
    expect(toucherPoupi({ ...p, etat: 'retrouve' })).toBe('rien');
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
    expect(
      sonDeLAction(
        { type: 'momentNeige', cible },
        { ok: true, neige: { resultat: 'aime', gain: 1 } },
      ),
    ).toBe('crunch');
    // Avant la porte : refus gentil, aucun son.
    const r = agir(creerFerme(T0), action, T0);
    expect(r.ok).toBe(false);
    expect(sonDeLAction(action, r)).toBeNull();
  });
});
