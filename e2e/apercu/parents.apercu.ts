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

/** Le parent crée le compte de son enfant, choisit son code, et l'ouvre dans le menu de l'enfant. */
test('le parent crée le compte et choisit son code', async ({ page }) => {
  const invitation = process.env.INVITATION_C ?? '';
  expect(invitation, 'invitation préparée par le workflow').not.toBe('');
  await page.goto(`/#i=${invitation}&l=fr`);
  const compte = page.getByTestId('compte-creer');
  await compte.getByLabel('Pseudo', { exact: true }).fill(`Essai-C-${Date.now() % 100_000}`);
  await compte.getByLabel('Code secret', { exact: true }).fill('essai-parents-1');
  await compte.getByLabel('Encore une fois', { exact: true }).fill('essai-parents-1');
  await compte.locator('button[type=submit]').click();
  await page.getByRole('button', { name: 'Oui', exact: true }).click({ timeout: 20_000 });
  const clavier = page.getByRole('dialog', { name: 'Code des parents' });
  await expect(clavier).toBeVisible();
  await page.keyboard.type('2468');
  await expect(page.getByRole('img', { name: 'Lien des parents' })).toBeVisible();
  await page.getByRole('button', { name: 'Terminé', exact: true }).click();
  const fermer = page.getByRole('dialog').getByRole('button', { name: /^(Fermer|OK|Plus tard)$/ });
  if (await fermer.first().isVisible()) await fermer.first().click();
  await page.getByRole('button', { name: /Essai-C/ }).click();
  await page.getByRole('button', { name: 'Parents', exact: true }).click();
  await page.keyboard.type('1357');
  await expect(clavier.getByRole('alert')).toHaveText('Ce n’est pas ce code.');
  await page.keyboard.type('2468');
  await page.waitForURL('**/parents/');
  await expect(page.getByText('Joué en 7 jours')).toBeVisible();
});
