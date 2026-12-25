import { expect, test, type Locator } from '@playwright/test';

/**
 * Mini-jeu « La course » : toucher l'arche de départ (bouton caché, clavier ou lecteur d'écran)
 * → « Courir » → démonstration de 3 s → Popcorn court seul jusqu'à l'arrivée → place et prix
 * (calculé par game-core) → « Ferme ». Les règles et les robots sont testés dans
 * apps/web/src/minigames/course/logique.test.ts ; ici, le parcours entier dans le vrai jeu.
 */

async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}

test('course : courir jusqu’à l’arrivée, gagner un prix, revenir à la ferme', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const arche = page.locator('.jeton-course button');
  await expect(arche).toHaveCount(1, { timeout: 30_000 });
  await appuyer(arche);

  const course = page.locator('.course');
  await expect(course).toHaveAttribute('data-phase', 'accueil');
  await expect(course.getByText('Prix du jour : 3 sur 3')).toBeVisible();
  await course.getByRole('button', { name: 'Courir', exact: true }).click();
  await expect(course).toHaveAttribute('data-phase', 'demo');
  await expect(course.getByText('Glisse')).toBeVisible();
  await expect(course).toHaveAttribute('data-phase', 'course', { timeout: 10_000 });

  // Quelques gestes au clavier (changer de couloir, sauter) : la course continue.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');

  await expect(course).toHaveAttribute('data-phase', 'fin', { timeout: 150_000 });
  await expect(course.getByText(/^\+\d+ pièces, \+\d+ XP$/)).toBeVisible();
  // Presque sans sauter, Popcorn a heurté des bottes de foin : la carte de fin les compte.
  await expect(course.getByText(/bottes? heurtées?/)).toBeVisible();
  await course.getByRole('button', { name: 'Ferme', exact: true }).click();
  await expect(course).toHaveCount(0);

  // L'arche se rouvre avec la meilleure place et un prix du jour en moins.
  await appuyer(arche);
  await expect(course.getByText(/^Meilleur : \d(er|e)$/)).toBeVisible();
  await expect(course.getByText('Prix du jour : 2 sur 3')).toBeVisible();
});
