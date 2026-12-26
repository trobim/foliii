import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource-variable/nunito';
import './style.css';

const textes = import.meta.glob<Dictionnaire>(
  '../../../packages/langues/src/textes/*/{commun,cannon}.json',
  { import: 'default' },
);
// À la mise en ligne : passer par `renvoyerSiFerme('cannon')`, comme les autres jeux.
void ouvrirEnLangue(textes, () => import('./main'));
