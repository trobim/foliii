import { ouvrirEnLangue } from '@foliii/langues/page';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource-variable/nunito';
import './style.css';

void ouvrirEnLangue(['commun', 'guard'], () => import('./main'));
