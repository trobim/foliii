import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TEXTES } from '@foliii/content';
import { PARTS, pourcentChargement, sansRecul, type EtatChargement } from './chargement';

const rien: EtatChargement = {
  modeles: { charges: 0, total: 10 },
  sons: { charges: 0, total: 11 },
  sauvegarde: false,
  police: false,
};
const tout: EtatChargement = {
  modeles: { charges: 10, total: 10 },
  sons: { charges: 11, total: 11 },
  sauvegarde: true,
  police: true,
};

describe('une seule barre de chargement', () => {
  it('les parts font 100 %', () => {
    expect(Object.values(PARTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('apparaît presque vide (seul le code est chargé)', () => {
    expect(pourcentChargement(rien, false)).toBe(PARTS.code);
  });

  it('jamais pleine avant que tout soit prêt, pleine une fois prêt', () => {
    expect(pourcentChargement(tout, false)).toBe(99);
    expect(pourcentChargement(rien, true)).toBe(100);
  });

  it('les modèles 3D pèsent le plus', () => {
    const moitie = { ...rien, modeles: { charges: 5, total: 10 } };
    expect(pourcentChargement(moitie, false)).toBe(PARTS.code + PARTS.modeles / 2);
  });

  it('sons coupés : leur part compte comme faite', () => {
    const coupes = { ...rien, sons: { charges: 0, total: 0 } };
    expect(pourcentChargement(coupes, false)).toBe(PARTS.code + PARTS.sons);
  });

  it('ne recule jamais, même quand de nouveaux fichiers s’ajoutent', () => {
    const avant = pourcentChargement({ ...rien, modeles: { charges: 9, total: 10 } }, false);
    const apres = pourcentChargement({ ...rien, modeles: { charges: 9, total: 14 } }, false);
    expect(apres).toBeLessThan(avant);
    expect(sansRecul(avant, apres)).toBe(avant);
  });
});

describe('accueil de farm/index.html (montré avant le code)', () => {
  const html = readFileSync(new URL('../../farm/index.html', import.meta.url), 'utf8');

  it('montre la même image que l’écran d’accueil, en priorité', () => {
    expect(html).toMatch(/<img[^>]*src="\/src\/ui\/images\/accueil-fond\.webp"/);
    expect(html).toContain('fetchpriority="high"');
  });

  it('l’image seule : la barre garde sa place, invisible, sans texte', () => {
    expect(html).toContain('accueil-bas accueil-bas-cache');
    expect(html).not.toContain(TEXTES.compte.accueil.chargement);
  });

  it('porte l’identifiant que React retire', () => {
    expect(html).toContain('id="accueil-statique"');
  });
});
