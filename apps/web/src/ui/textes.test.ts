import { describe, expect, it } from 'vitest';
import { decalagePortrait, zoomDepart } from './Cadrage';
import { teinteSante } from './Jauge';
import { remplir } from './textes';

describe('remplir', () => {
  it('remplace {nom} et {n}', () => {
    expect(remplir('Santé de {nom}', { nom: 'Mimou' })).toBe('Santé de Mimou');
    expect(remplir('{n} en stock', { n: 3 })).toBe('3 en stock');
    expect(remplir('Fermer', {})).toBe('Fermer');
  });
});

describe('teinteSante', () => {
  it('suit les seuils du visage d’humeur, jamais de rouge', () => {
    expect(teinteSante(83)).toBe('bien');
    expect(teinteSante(50)).toBe('moyen');
    expect(teinteSante(10)).toBe('bas');
  });
});

describe('decalagePortrait', () => {
  it('ne dépend que de la taille : descend en portrait, rien en paysage', () => {
    expect(decalagePortrait(412, 915)).toBe(60);
    expect(decalagePortrait(1024, 768)).toBe(0);
  });
});

describe('zoomDepart', () => {
  it('un peu plus gros en portrait, et stable pour une même taille', () => {
    expect(zoomDepart(412, 915)).toBeGreaterThan(30);
    expect(zoomDepart(412, 915)).toBe(zoomDepart(412, 915));
    expect(zoomDepart(1024, 768)).toBeGreaterThan(zoomDepart(412, 915));
  });
});
