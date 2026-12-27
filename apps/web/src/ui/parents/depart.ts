import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
import '../../style.css';
import '../portail/portail.css';
import './parents.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../../../packages/langues/src/textes/*/commun.json',
  { import: 'default' },
);
// Le lien d'un autre enfant, collé dans la page déjà ouverte : on repart avec lui.
window.addEventListener('hashchange', () => location.reload());
void ouvrirEnLangue(textes, () => import('./main'));
