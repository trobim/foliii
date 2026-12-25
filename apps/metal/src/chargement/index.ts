import { t } from '@foliii/langues';

/** Le temps de voir la guitare prendre feu, même quand tout est déjà sur l'appareil. */
const DUREE_MIN_MS = 800;
/** Guitare en feu : un instant pour la voir avant le titre. */
const FINALE_MS = 550;
/** Au-delà, on n'attend plus le décor du titre : il finira derrière. */
const PATIENCE_MS = 8000;

const attendre = (ms: number): Promise<void> => new Promise((fini) => setTimeout(fini, ms));

/** Prévient à chaque tâche finie, réussie ou non ; `part` va de 0 à 1 sans jamais reculer. */
export function suivre(taches: readonly Promise<unknown>[], avance: (part: number) => void): void {
  let finies = 0;
  const une = (): void => avance(++finies / taches.length);
  for (const t of taches) t.then(une, une);
}

/**
 * L'écran de chargement (déjà dans index.html, avant le code) : la guitare de rage prend feu du
 * corps vers le manche. `vital` : sans lui, pas de jeu ; `decor` : le titre complet d'un coup, mais
 * un fichier perdu ne bloque personne. Sans réseau, on le dit et on propose de réessayer.
 */
export async function charger<T>(
  vital: Promise<T>,
  decor: readonly Promise<unknown>[],
): Promise<T> {
  const ecran = document.querySelector<HTMLElement>('[data-ecran=chargement]')!;
  const jauge = ecran.querySelector<HTMLElement>('[role=progressbar]')!;
  const debut = attendre(DUREE_MIN_MS);
  const chauffer = (part: number): void => {
    jauge.style.setProperty('--chaud', String(part));
    jauge.setAttribute('aria-valuenow', String(Math.round(part * 100)));
  };
  let fini = false;
  suivre([vital, ...decor], (part) => fini || chauffer(part));
  try {
    const recu = await vital;
    await Promise.race([Promise.allSettled(decor), attendre(PATIENCE_MS)]);
    await debut;
    fini = true;
    chauffer(1);
    await attendre(FINALE_MS);
    return recu;
  } catch (erreur) {
    // La guitare s'éteint.
    fini = true;
    chauffer(0);
    ecran.querySelector('p')!.textContent = t('Le jeu n’arrive pas. Vérifie ta connexion.');
    const encore = ecran.querySelector('button')!;
    encore.hidden = false;
    encore.addEventListener('click', () => location.reload());
    encore.focus();
    throw erreur;
  }
}
