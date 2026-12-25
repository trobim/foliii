import { ouvrirEnLangue } from '@foliii/langues/page';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/latin-ext-400.css';
import './style.css';
import './menus/classement.css';
import './chargement/chargement.css';

void ouvrirEnLangue(['commun', 'metal'], () => import('./main'));
