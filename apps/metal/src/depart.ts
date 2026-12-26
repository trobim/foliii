import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
import { renvoyerSiFerme } from '@foliii/navigateur/acces';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/latin-ext-400.css';
import './style.css';
import './menus/classement.css';
import './chargement/chargement.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../packages/langues/src/textes/*/{commun,metal}.json',
  { import: 'default' },
);
if (!renvoyerSiFerme('metal')) void ouvrirEnLangue(textes, () => import('./main'));
