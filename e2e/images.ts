import type { Page } from '@playwright/test';

const DESSINS = [
  'drawArrays',
  'drawArraysInstanced',
  'drawElements',
  'drawElementsInstanced',
  'drawRangeElements',
] as const;

/**
 * Attend `action` pendant que la carte graphique se repose. Les mini-jeux avancent d'une image à
 * l'autre (0,4 s au plus par image) : quand la machine de CI, sans carte graphique, met plus d'une
 * seconde à peindre une image, une course entière dépasse le temps du test. Ici tout tourne pour de
 * vrai (règles, scène, écrans) ; seuls les triangles ne sont pas peints, puis ils reviennent.
 */
export async function sansPeindre(page: Page, action: () => Promise<unknown>): Promise<void> {
  await page.evaluate((noms) => {
    const gl = WebGL2RenderingContext.prototype;
    const vrais = Object.fromEntries(noms.map((n) => [n, gl[n]]));
    Object.assign(window, { repeindre: () => Object.assign(gl, vrais) });
    for (const n of noms) gl[n] = () => {};
  }, DESSINS);
  await action();
  await page.evaluate(() => (window as unknown as { repeindre: () => void }).repeindre());
}
