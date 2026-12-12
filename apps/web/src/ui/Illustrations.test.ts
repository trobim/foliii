import { describe, expect, it } from 'vitest';
import { NOURRITURES, TEXTES } from '@foliii/content';
import { aUneIllustration, ICONES_MARCHE } from './Illustrations';

describe('Illustrations (style jouet des rendus, pas d’émojis système)', () => {
  it('dessine chaque nourriture du menu', () => {
    for (const n of NOURRITURES) expect(aUneIllustration(n.emoji), n.nom).toBe(true);
  });

  it('dessine les autres boutons et les jauges', () => {
    const e = TEXTES.interface.emojis;
    for (const emoji of [
      e.satiete,
      e.eau,
      e.bonheur,
      e.cabane,
      e.nettoyer,
      e.conseil,
      e.champiPlein,
      e.calin,
      e.construire,
      e.carnet,
      e.boutique,
      e.preparerNid,
      e.defaireNid,
      e.crayon,
      e.de,
      e.perou,
      ...TEXTES.aide.gestes.map((g) => g.emoji),
    ]) {
      expect(aUneIllustration(emoji), emoji).toBe(true);
    }
  });

  it('dessine les icônes du marché (pièce, cadenas, cœur cadenas, étoile)', () => {
    for (const emoji of Object.values(ICONES_MARCHE))
      expect(aUneIllustration(emoji), emoji).toBe(true);
  });
});
