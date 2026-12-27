import '@foliii/navigateur/zodSansJit';
import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
import { guetterPlantages } from '@foliii/navigateur/plantages';
import { guetterInstallation } from './installer';
import { codeInvite, parlerCommeInvitation } from './invitation';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '../../style.css';
import './portail.css';

const { ouvert } = guetterPlantages({ jeu: 'accueil' });
const textes = import.meta.glob<Dictionnaire>(
  '../../../../../packages/langues/src/textes/*/commun.json',
  { import: 'default' },
);
if (codeInvite(location.hash)) {
  guetterInstallation();
  try {
    parlerCommeInvitation(location.hash, localStorage);
  } catch {
    // Stockage refusé : la page parle la langue de l'appareil.
  }
}
// Un lien d'invitation collé dans la page déjà ouverte : on repart avec lui.
window.addEventListener('hashchange', () => {
  if (codeInvite(location.hash)) location.reload();
});
void ouvrirEnLangue(textes, () => import('./main')).then(ouvert);
