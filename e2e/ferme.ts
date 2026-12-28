import type { Page } from '@playwright/test';

/** Une ferme d'avant le tutoriel, avec un bébé déjà accueilli : on propose le tutoriel, puis tout est calme. */
export async function fermeConnue(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // Le parcours sans tuto fait aussi taire les autocollants.
    localStorage.removeItem('foliii.essai.sans-tuto');
    const t = Date.now();
    const loin = t + 36e6;
    const cochon = (id: string, nom: string, sexe: string) => ({
      ...{ id, nom, type: id, sexe, satiete: 95, hydratation: 95, bonheur: 95 },
      ...{ dernierCalinLe: 0, neLe: t - 36e5 },
    });
    const ferme = {
      ...{ version: 5, creeLe: t, majLe: t, proprete: 100, champignons: 3, champignonsMajLe: t },
      ...{ visites: 3, nid: { etat: 'vide' }, prochainId: 4, voyages: [], pieces: 50, xp: 80 },
      cochons: [cochon('popcorn', 'Popcorn', 'male'), cochon('chocolat', 'Chocolat', 'femelle')],
      carnet: { types: { popcorn: 1, chocolat: 1, americain: 2 }, recettes: [] },
      ...{ achats: [], villageois: [], envie: null, quete: { index: 0, progres: 0 } },
      marche: {
        ...{ graine: 12345, arrivees: 1, envies: 1 },
        ...{ prochaineArriveeLe: loin, prochaineEnvieLe: loin },
      },
    };
    if (!localStorage.getItem('foliii.ferme.v1'))
      localStorage.setItem('foliii.ferme.v1', JSON.stringify(ferme));
  });
}
