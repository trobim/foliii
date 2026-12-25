// En tout premier : Zod sans `new Function` (CSP), avant que @foliii/protocol crée ses schémas.
import '../zodSansJit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../style.css';
import './portail.css';
import { garderAJour } from '@foliii/navigateur';
import { installerServiceWorker } from '../../serviceWorker';
import { stockageNavigateur } from '../sauvegarde';
import { Portail } from './Portail';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Portail stockage={stockageNavigateur()} />
  </StrictMode>,
);

installerServiceWorker();
// Rien d'ouvert (cadeau, champions, déconnexion en cours) ni de commencé dans le formulaire.
garderAJour({
  calme: () =>
    !document.querySelector('.voile:not(.page-connexion), .champions, [aria-busy="true"]') &&
    [...document.querySelectorAll('input')].every((champ) => champ.value === ''),
});
