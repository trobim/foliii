import { expect, type Page } from '@playwright/test';

/** La fenêtre « Nouvel autocollant ! » de l'album s'ouvre avec ces images : on les vérifie, puis OK. */
export async function rangerAutocollants(page: Page, ...ids: string[]): Promise<void> {
  const fenetre = page.locator('#nouvel-autocollant');
  await expect(fenetre).toBeVisible();
  const images = await fenetre
    .locator('img')
    .evaluateAll((l) => (l as HTMLImageElement[]).map((i) => i.getAttribute('src')));
  expect(images).toEqual(ids.map((id) => `/autocollants/${id}.webp`));
  await fenetre.getByRole('button', { name: 'OK' }).click();
  await expect(fenetre).toBeHidden();
}
