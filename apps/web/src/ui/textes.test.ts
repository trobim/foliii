import { describe, expect, it } from 'vitest';
import { decalagePortrait, zoomDepart } from './Cadrage';
import { teinteSante } from './Jauge';
import { TEXTES } from '@foliii/content';
import { remplir, TI } from './textes';

describe('remplir', () => {
  it('remplace {nom}, {n} et les autres clés données', () => {
    expect(remplir('Santé de {nom}', { nom: 'Popcorn' })).toBe('Santé de Popcorn');
    expect(remplir('{n} en stock', { n: 3 })).toBe('3 en stock');
    expect(remplir('Fermer', {})).toBe('Fermer');
    expect(remplir('{a} + {b} = {c}', { a: 'Américain', b: 'Abyssin', c: 'Couronné' })).toBe(
      'Américain + Abyssin = Couronné',
    );
    expect(remplir('{nom} reste', { nom: undefined })).toBe('{nom} reste');
  });
});

describe('textes de l’interface J2', () => {
  it('viennent tous du contenu, et l’aide garde ses quatre gestes', () => {
    expect(TI.preparerNid).toBe('Préparer le nid');
    expect(TI.defaireNid).toBe('Défaire le nid');
    expect(TI.carnet).toBe('Carnet');
    expect(TI.donnerNom).toBe('Donner un nom');
    expect(TI.vacancesPerou).toBe('Vacances au Pérou');
    expect(TEXTES.aide.gestes).toHaveLength(4);
    expect(TEXTES.cactus.bientot).toMatch(/^Bientôt/);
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
    // Île carrée de 16 cases au départ (route tout autour, coin des aventures au fond) : toute
    // l’île tient en largeur sur un téléphone, les portails des quatre côtés compris.
    expect(zoomDepart(412, 915)).toBeGreaterThanOrEqual(18);
    expect(zoomDepart(412, 915)).toBe(zoomDepart(412, 915));
    expect(zoomDepart(1024, 768)).toBeGreaterThan(zoomDepart(412, 915));
  });
});
