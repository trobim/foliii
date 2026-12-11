import { describe, expect, it } from 'vitest';
import { NOURRITURES, TEXTES } from '@foliii/content';
import { aUneIllustration } from './Illustrations';
import { A_AJOUTER_AU_CONTENU as AJ } from './textes';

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
      AJ.emojis.calin,
      AJ.emojis.construire,
      AJ.emojis.carnet,
      AJ.emojis.boutique,
      ...AJ.gestes.map((g) => g.emoji),
    ]) {
      expect(aUneIllustration(emoji), emoji).toBe(true);
    }
  });
});
