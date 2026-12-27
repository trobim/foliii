import type { Dictionnaire } from '@foliii/langues';
import { demarrer } from '@foliii/navigateur/depart';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource-variable/nunito';
import './style.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../packages/langues/src/textes/*/{commun,cannon}.json',
  { import: 'default' },
);
demarrer('cannon', textes, () => import('./main'));
