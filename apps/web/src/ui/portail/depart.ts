import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
import { guetterInstallation } from './installer';
import { codeInvite, parlerCommeInvitation } from './invitation';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '../../style.css';
import './portail.css';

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
void ouvrirEnLangue(textes, () => import('./main'));
