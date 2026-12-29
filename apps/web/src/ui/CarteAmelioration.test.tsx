import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ACHATS, AMELIORATIONS, TEXTES_MARCHE, type AchatId } from '@foliii/content';
import { agir, creerFerme, type Ferme } from '@foliii/game-core';
import { AMELIORABLES, IMAGES_ALLURES, achatDAllure } from './allures';
import { CarteAmelioration } from './CarteAmelioration';
import { remplir } from './textes';

const T0 = 1_750_000_000_000;
const ferme = (achats: AchatId[], xp = 1_000_000, pieces = 10_000): Ferme => ({
  ...creerFerme(T0),
  xp,
  pieces,
  achats,
});
const carte = (f: Ferme, objet: (typeof AMELIORABLES)[number]) =>
  renderToStaticMarkup(
    <CarteAmelioration ferme={f} objet={objet} onAcheter={() => {}} onFermer={() => {}} />,
  );
const pleins = (html: string) => (html.match(/class="plein"/g) ?? []).length;

describe('carte de l’abreuvoir et de la mangeoire', () => {
  it('l’allure du moment, ses pastilles, et l’amélioration suivante avec son prix', () => {
    const html = carte(ferme(['mangeoire']), 'mangeoire');
    expect(pleins(html)).toBe(2);
    expect(html).toContain('data-testid="construction-mangeoire3"');
    expect(html).toContain(
      `>${remplir(TEXTES_MARCHE.constructions.avantages.croissanceRapide, { n: 15 })}<`,
    );
    expect(html).toContain('>400<');
  });

  it('niveau trop bas : le niveau à atteindre à la place du prix', () => {
    const html = carte(ferme(['abreuvoir'], 0), 'abreuvoir');
    expect(html).toContain('data-etat="niveau"');
    expect(html).toContain('>Niveau 9<');
  });

  it('chaque amélioration s’achète dans l’ordre et change l’image, jusqu’à la dernière', () => {
    for (const objet of AMELIORABLES) {
      let f = ferme([objet]);
      for (const [k, achat] of AMELIORATIONS[objet].entries()) {
        const r = agir(f, { type: 'acheter', achat }, T0);
        expect(r.ok, achat).toBe(true);
        f = r.ferme;
        expect(achatDAllure(f, objet)).toBe(achat);
        expect(pleins(carte(f, objet))).toBe(k + 3);
        expect(IMAGES_ALLURES[achat]).toBeTruthy();
        expect(ACHATS.some((a) => a.id === achat)).toBe(true);
      }
      expect(carte(f, objet)).not.toContain('data-testid="construction-');
    }
  });
});
