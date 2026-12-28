import type { Dictionnaire } from '@foliii/langues';
import { demarrer } from '@foliii/navigateur/depart';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@foliii/navigateur/defis.css';
import './style.css';
import './menus/classement.css';
import './menus/defis.css';
import './chargement/chargement.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../packages/langues/src/textes/*/{commun,metal}.json',
  { import: 'default' },
);
demarrer('metal', textes, () => import('./main'));
