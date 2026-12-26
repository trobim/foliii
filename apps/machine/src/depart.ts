import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
import { renvoyerSiFerme } from '@foliii/navigateur/acces';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource-variable/nunito';
import './style.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../packages/langues/src/textes/*/{commun,machine}.json',
  { import: 'default' },
);
if (!renvoyerSiFerme('machine')) void ouvrirEnLangue(textes, () => import('./main'));
