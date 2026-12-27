import type { Dictionnaire } from '@foliii/langues';
import { demarrer } from '@foliii/navigateur/depart';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource-variable/nunito';
import '@foliii/navigateur/defis.css';
import './style.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../packages/langues/src/textes/*/{commun,tricycle}.json',
  { import: 'default' },
);
demarrer('tricycle', textes, () => import('./main'));
