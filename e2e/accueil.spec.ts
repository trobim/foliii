import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test("l'écran d'accueil montre Mimou et Poupi", async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Guinea Pig Foliii' })).toBeVisible();
  await expect(page.getByText('Mimou et Poupi')).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  await page.screenshot({ path: 'test-results/accueil.png' });
});

test("l'écran d'accueil n'a pas de problème d'accessibilité grave", async ({ page }) => {
  await page.goto('/');
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
});
