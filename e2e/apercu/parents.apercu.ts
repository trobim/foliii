import { expect, test } from '@playwright/test';

/**
 * La page des parents sur le vrai aperçu : le lien d'un compte d'essai (créé par le workflow sur la
 * base test, jamais affiché) s'ouvre, et une limite choisie est gardée par la vraie base.
 */
test('la page des parents garde une limite', async ({ page }) => {
  const jeton = process.env.JETON_PARENTS ?? '';
  expect(jeton, 'lien préparé par le workflow').not.toBe('');
  await page.goto(`/parents/#p=${jeton}`);
  await page.getByRole('button', { name: 'Ouvrir', exact: true }).click();
  const choix = page.getByRole('group', { name: 'Week-end' }).getByRole('button').nth(1);
  const garde = page.waitForResponse(
    (r) => r.url().includes('/api/parents') && r.request().method() !== 'GET',
  );
  await choix.click();
  expect((await garde).ok()).toBe(true);
  await page.reload();
  await expect(choix).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/apercu-parents/parents.png', fullPage: true });
});
