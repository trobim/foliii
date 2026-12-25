import { afterEach, describe, expect, it } from 'vitest';
import {
  deuxPoints,
  enPhrase,
  installer,
  nombre,
  remplir,
  t,
  traduire,
  traduireListe,
} from './index';
import { langueVoulue } from './page';

afterEach(() => installer('fr', {}));

describe('la langue voulue', () => {
  it('suit le choix du joueur avant celle de son appareil', () => {
    expect(langueVoulue('tr', ['de-CH'])).toBe('tr');
    expect(langueVoulue(null, ['de-CH', 'fr'])).toBe('de');
    expect(langueVoulue(null, ['it-IT', 'pt-BR'])).toBe('pt');
  });

  it("est l'anglais quand l'appareil parle une autre langue, ou le choix est inconnu", () => {
    expect(langueVoulue(null, ['ja'])).toBe('en');
    expect(langueVoulue('xx', [])).toBe('en');
  });
});

describe('remplir', () => {
  it('met les valeurs et choisit la bonne forme', () => {
    installer('en', {});
    expect(remplir('{n} {n|coin|coins}', { n: 1 })).toBe('1 coin');
    expect(remplir('{n} {n|coin|coins}', { n: 0 })).toBe('0 coins');
    installer('de', {});
    expect(remplir('{n} {n|Punkt|Punkte}', { n: nombre(1000) })).toBe('1.000 Punkte');
    installer('fr', {});
    expect(remplir('{n} {n|pièce|pièces}', { n: 0 })).toBe('0 pièce');
  });

  it('laisse une valeur inconnue telle quelle', () => {
    expect(remplir('Salut {nom}', {})).toBe('Salut {nom}');
  });
});

describe('traduire', () => {
  it('garde le français quand la phrase manque', () => {
    installer('de', { Jouer: 'Spielen' });
    expect(t('Jouer')).toBe('Spielen');
    expect(t('Pas encore traduit')).toBe('Pas encore traduit');
  });

  it('ne touche ni aux identifiants ni à un texte déjà traduit', () => {
    installer('en', { neige: 'FAUX', Neige: 'Snow', Snow: 'FAUX' });
    const mondes = traduireListe([{ id: 'neige', nom: 'Neige' }]);
    expect(mondes).toEqual([{ id: 'neige', nom: 'Snow' }]);
    expect(traduire({ mondes })).toEqual({ mondes: [{ id: 'neige', nom: 'Snow' }] });
  });
});

it('écrit les nombres et les noms comme dans chaque langue', () => {
  expect(deuxPoints('Inès', 'oui')).toBe('Inès : oui');
  installer('de', {});
  expect(deuxPoints('Inès')).toBe('Inès:');
  expect(nombre(12000)).toBe('12.000');
  expect(enPhrase('Heu')).toBe('Heu');
  installer('tr', {});
  expect(enPhrase('Islak')).toBe('ıslak');
});
