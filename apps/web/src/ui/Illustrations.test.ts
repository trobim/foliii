import { describe, expect, it } from 'vitest';
import { NOURRITURES, TEXTES } from '@foliii/content';
import { aUneIllustration, ICONES_MARCHE, ICONES_NEIGE } from './Illustrations';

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

describe('Icônes du Mont Givre (J7)', () => {
  it('dessine Parler, Offrir, Attendre, Partir, Rentrer et le flocon', () => {
    for (const emoji of Object.values(ICONES_NEIGE))
      expect(aUneIllustration(emoji), emoji).toBe(true);
  });
});

describe('Dessins des copains (J5)', () => {
  it('dessine les 6 émojis des copains, sans émoji système', async () => {
    const { EMOJIS_AMIS } = await import('@foliii/content');
    const { aUnDessinAmi } = await import('./Illustrations');
    for (const e of EMOJIS_AMIS) expect(aUnDessinAmi(e), e).toBe(true);
  });
});

describe('Dessins du potager et du verger', () => {
  it('dessine chaque légume, chaque fruit et le panier', async () => {
    const { FRUITS, LEGUMES } = await import('@foliii/content');
    const { ICONES_CULTURES } = await import('./Illustrations');
    for (const x of [...LEGUMES, ...FRUITS]) expect(aUneIllustration(x.emoji), x.nom).toBe(true);
    expect(aUneIllustration(ICONES_CULTURES.panier)).toBe(true);
  });
});
