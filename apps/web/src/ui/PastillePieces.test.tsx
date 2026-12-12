import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PastillePieces, valeurComptee } from './PastillePieces';

describe('pastille de pièces', () => {
  it('dit le nombre de pièces (statut lu par les lecteurs d’écran) et le montre', () => {
    const html = renderToStaticMarkup(<PastillePieces pieces={42} mouvementReduit={false} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="42 pièces"');
    expect(html).toContain('data-testid="pastille-pieces"');
    expect(html).toContain('data-pieces="42"');
    expect(html).toMatch(/pastille-nombre[^>]*>42</);
    // Une pièce dessinée (SVG), pas un émoji système.
    expect(html).toContain('<svg');
    expect(html).not.toContain('🪙');
  });

  it('compte en douceur, d’un entier à l’autre, sans dépasser', () => {
    expect(valeurComptee(10, 25, 0)).toBe(10);
    expect(valeurComptee(10, 25, 1)).toBe(25);
    expect(valeurComptee(10, 25, 2)).toBe(25);
    expect(valeurComptee(10, 25, -1)).toBe(10);
    const pas = [0.1, 0.3, 0.5, 0.7, 0.9].map((p) => valeurComptee(10, 25, p));
    for (const [i, v] of pas.entries()) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(pas[i - 1] ?? 10);
      expect(v).toBeLessThanOrEqual(25);
    }
    // Départ rapide : à mi-chemin du temps, on a déjà fait bien plus de la moitié.
    expect(valeurComptee(0, 100, 0.5)).toBeGreaterThan(50);
    // Dépense : il descend aussi.
    expect(valeurComptee(80, 20, 1)).toBe(20);
  });
});
