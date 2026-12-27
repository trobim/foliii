import { expect, test, type Page } from '@playwright/test';
import { ESSAI_SANS_COMPTE } from '../playwright.config';

/** Foliii en cinq langues : le choix se fait dans le profil de la page des jeux et vaut partout. */

/** Ouvre la page des jeux avec un compte ; l'API ne répond pas, comme sans Internet. */
async function pageDesJeux(page: Page): Promise<void> {
  await page.route('**/api/**', (r) => r.abort());
  await page.addInitScript(
    (compte) => localStorage.setItem('foliii.compte.v1', compte),
    JSON.stringify({
      session: { accessToken: 'a', refreshToken: 'r', expireLe: Date.now() + 3_600_000 },
      joueur: { id: crypto.randomUUID(), pseudo: 'Essai', admin: false },
    }),
  );
  await page.goto('/');
}

test('le profil change la langue de tous les jeux @fumee', async ({ page }) => {
  await pageDesJeux(page);
  await page.getByRole('button', { name: /Essai/ }).click();
  const choix = page.getByRole('combobox', { name: 'Langue' });
  await expect(choix).toHaveValue('fr');
  await choix.selectOption('Türkçe');
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await page.goto('/farm/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  // La ferme charge sa scène avant que Piquou parle : long sur la machine de la CI.
  await expect(page.getByRole('status', { name: 'Kaktüs' })).toContainText('Merhaba', {
    timeout: 30_000,
  });
});

test.describe('sur un téléphone en anglais', () => {
  test.use({ locale: 'en-US', storageState: ESSAI_SANS_COMPTE });

  for (const [jeu, mot] of [
    ['farm', 'Mail'],
    ['metal', 'NEW'],
    ['pop', 'Play'],
    ['guard', 'Play'],
    ['tricycle', 'Play'],
    ['steam', 'Play'],
    ['cannon', 'Play'],
  ])
    test(`${jeu} s'ouvre en anglais, sans que le navigateur traduise par-dessus`, async ({
      page,
    }) => {
      await page.goto(`/${jeu}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('html')).toHaveAttribute('translate', 'no');
      await expect(page.getByRole('button', { name: mot, exact: true }).first()).toBeAttached();
    });
});
