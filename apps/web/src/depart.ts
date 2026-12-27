import type { Dictionnaire } from '@foliii/langues';
import { demarrer } from '@foliii/navigateur/depart';
// Le style d'abord : l'écran de chargement est déjà affiché.
import './style.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../packages/langues/src/textes/*/{commun,farm}.json',
  { import: 'default' },
);
demarrer('farm', textes, () => import('./main'));
