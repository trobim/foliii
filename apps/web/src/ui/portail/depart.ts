import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '../../style.css';
import './portail.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../../../packages/langues/src/textes/*/commun.json',
  { import: 'default' },
);
void ouvrirEnLangue(textes, () => import('./main'));
