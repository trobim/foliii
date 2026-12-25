import { ouvrirEnLangue } from '@foliii/langues/page';
// Le style d'abord : l'écran de chargement est déjà affiché.
import '../../style.css';
import './portail.css';

void ouvrirEnLangue(['commun'], () => import('./main'));
