import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Les jetons de couleur de style.css. */
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
function jeton(nom: string): string {
  const m = new RegExp(`--${nom}:\\s*(#[0-9a-f]{6})`, 'i').exec(css);
  if (!m?.[1]) throw new Error(`jeton ${nom} introuvable`);
  return m[1];
}

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = c.map((x) =>
    x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
}

describe('Contrastes de la charte (WCAG AA)', () => {
  it('chaque remplissage de jauge ressort sur la piste (≥ 3:1)', () => {
    const piste = jeton('couleur-barre-fond');
    for (const nom of [
      'couleur-jauge-satiete',
      'couleur-jauge-eau',
      'couleur-jauge-bonheur',
      'couleur-jauge-cabane',
      'couleur-jauge-basse',
      'couleur-sante-bien',
      'couleur-sante-moyen',
      'couleur-sante-bas',
    ]) {
      expect(contraste(jeton(nom), piste), nom).toBeGreaterThanOrEqual(3);
    }
  });

  it('la croix blanche du « + » ressort sur tout son dégradé (≥ 3:1)', () => {
    for (const nom of ['couleur-plus-haut', 'couleur-plus-fond']) {
      expect(contraste(jeton(nom), '#ffffff'), nom).toBeGreaterThanOrEqual(3);
    }
  });

  it('le nombre blanc de la pastille du courrier se lit sur son rouge (≥ 4,5:1)', () => {
    expect(contraste(jeton('couleur-pastille-courrier'), '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('le texte brun se lit sur les cartes crème (≥ 4,5:1)', () => {
    expect(contraste(jeton('couleur-encre'), jeton('couleur-creme'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(jeton('couleur-encre'), jeton('couleur-creme-fonce'))).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it('le texte d’un bouton désactivé (Acheter grisé) reste lisible (≥ 4,5:1)', () => {
    expect(contraste(jeton('couleur-encre-grise'), jeton('couleur-cache'))).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});
