import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test("l'écran d'accueil montre Mimou et Poupi", async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Guinea Pig Foliii' })).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mimou', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Poupi', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mimou', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Poupi', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.screenshot({ path: 'test-results/accueil.png' });
});

test("l'écran d'accueil n'a pas de problème d'accessibilité grave", async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
});
