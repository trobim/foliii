import { expect, test, type Page } from '@playwright/test';
import { creerNiveau } from '../apps/pop/src/regles';
import type { TraceTricycle } from '../packages/protocol/src/defis';

/** Les défis entre amis : la page des jeux, puis une partie dans chaque jeu. L'API est imitée. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const id = (n: number) => `${n}2222222-2222-4222-8222-222222222222`;
const ami = (n: number, pseudo: string, etat: string, plus = {}) => ({
  ...{ id: id(n), pseudo, etat, avatar: 'dessin-magie', la: false, moi: 2, lui: 1 },
  ...{ jours: etat === 'libre' ? 0 : 2, niveau: null, score: null, ...plus },
});

async function connecter(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: 9e15 };
    const joueur = { id: '11111111-1111-4111-8111-111111111111', pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur, revision: 1 }));
  });
}
/** Mila attend une réponse ; `recu` retient ce que le jeu envoie. */
async function imiter(page: Page, jeu: string, defi: { niveau: number; trace: unknown }) {
  const recu: { chemin: string; corps: Record<string, unknown> }[] = [];
  const mila = ami(1, 'Mila', 'moi', { niveau: defi.niveau, score: 3 });
  await page.route('**/api/defis/**', (route) => {
    const chemin = new URL(route.request().url()).pathname.replace(`/api/defis/${jeu}`, '');
    if (chemin === '')
      return route.fulfill({
        json: {
          joueur: { pseudo: 'Zoe', avatar: 'feutrine-popcorn' },
          amis: [ami(2, 'Tom', 'lui'), ami(3, 'Lulu', 'libre', { la: true }), mila],
        },
      });
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { ...mila, numero: 4, trace: defi.trace, fin: null } });
    recu.push({ chemin, corps: route.request().postDataJSON() as Record<string, unknown> });
    const fin = { numero: 4, niveau: defi.niveau, moi: 0, lui: 3 };
    return route.fulfill({
      json: { ...ami(1, 'Mila', 'libre', { lui: 2 }), numero: 4, trace: null, fin },
    });
  });
  return recu;
}

test('Défis : la page des jeux mène droit à celui qui attend', async ({ page }) => {
  await connecter(page);
  await page.route('**/api/defis', (route) =>
    route.fulfill({
      json: {
        defis: [{ jeu: 'tricycle', ...ami(1, 'Mila', 'moi', { score: 15 }) }],
      },
    }),
  );
  await page.goto('/');
  const banniere = page.getByTestId('defi-banniere');
  await expect(banniere).toContainText('Mila te défie !');
  await expect(banniere).toContainText('Popcorn Tricycle, 15 servis');
  await expect(banniere).toHaveAttribute('href', '/tricycle/#defis');
  await expect(page.locator('.jeu-defi')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/defis-page.png' });
});

test('Défis : dans Popcorn Tricycle, l’ami roule à côté et le résultat arrive', async ({
  page,
}) => {
  await connecter(page);
  // Un ami arrêté au départ : on le voit, et la partie finit vite (quatre chutes) sans rien toucher.
  const trace: TraceTricycle = [
    [40, 60, 0],
    [60, 60, 3],
  ];
  const recu = await imiter(page, 'tricycle', { niveau: 2, trace });
  await page.goto('/tricycle/#defis');
  await expect(page.locator('.defis .defi-qui b')).toHaveText(['Mila', 'Lulu', 'Tom']);
  await expect(page.locator('#defis-neufs')).toHaveText('1');
  await page.screenshot({ path: 'test-results/defis-liste.png', animations: 'disabled' });
  await bouton(page, 'Jouer : Mila').click();
  // Qui n'a jamais roulé apprend d'abord.
  for (const titre of ['Un pouce dans le coin', 'Ramasse, lance !', 'Fais mieux que Mila']) {
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
    await bouton(page, 'OK').click();
  }
  await expect(page.locator('#contre .lui b')).toHaveText('3');
  await page.screenshot({ path: 'test-results/defis-tricycle.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Contre Mila' })).toBeVisible();
  await expect(bouton(page, 'Rejouer')).toHaveCount(0);
  await bouton(page, 'Arrêter').click();
  await expect(page.locator('#carte')).toBeVisible();
  // Arrêter n'envoie rien : le défi attend toujours.
  expect(recu).toEqual([]);
});

test('Défis : dans Popcorn Pop, le même plateau et la réponse envoyée', async ({ page }) => {
  test.setTimeout(90_000);
  await connecter(page);
  const recu = await imiter(page, 'pop', { niveau: 1, trace: [10, 20, 3000] });
  await page.route('**/reponse', (route) => route.abort());
  await page.goto('/pop/?robot#defis');
  await bouton(page, 'Jouer : Mila').click();
  await expect(page.getByRole('heading', { name: 'Popcorn a faim' })).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.getByRole('heading', { name: 'Fais mieux que Mila' })).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.locator('#coups')).toContainText(String(creerNiveau(1).coups));
  await expect(page.locator('#contre .lui b')).toHaveText(/3.000/, { timeout: 30_000 });
  await page.screenshot({ path: 'test-results/defis-pop.png' });
  // La réponse ne part pas : le score reste là, on réessaie.
  await expect(page.getByText('Ton score est gardé ici')).toBeVisible({ timeout: 60_000 });
  await page.unroute('**/reponse');
  await bouton(page, 'Réessayer').click();
  await expect(page.getByRole('heading', { name: 'Mila gagne !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-resultat.png', animations: 'disabled' });
  expect(recu[0]).toMatchObject({ chemin: `/${id(1)}/reponse`, corps: { numero: 4 } });
  expect((recu[0]!.corps.resultat as unknown[]).length).toBeGreaterThan(2);
  await bouton(page, 'Revanche').click();
  await expect(page.getByRole('heading', { name: 'Fais ton meilleur score' })).toBeVisible();
  await bouton(page, 'OK').click();
  await bouton(page, 'Pause').click();
  await bouton(page, 'Arrêter').click();
  // Un défi ne fait pas avancer la carte : on en est toujours au niveau 1.
  await expect(page.locator('#points')).toContainText(/^0/);
});
