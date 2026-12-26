// En tout premier : Zod sans `new Function` (CSP), avant que @foliii/protocol crée ses schémas.
import '../zodSansJit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { garderAJour, garderHorsLigne } from '@foliii/navigateur';
import { stockageNavigateur } from '../sauvegarde';
import { Portail } from './Portail';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Portail stockage={stockageNavigateur()} />
  </StrictMode>,
);

if (import.meta.env.PROD) garderHorsLigne();
/** Rien d'écrit à moitié : un code, un avis. */
const rienEcrit = () =>
  [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].every(
    (champ) => champ.value === '',
  );
// Rien d'ouvert (cadeau, champions, déconnexion en cours) ni de commencé dans le formulaire.
garderAJour({
  calme: () =>
    !document.querySelector('.voile:not(.page-connexion), .champions, [aria-busy="true"]') &&
    rienEcrit(),
  // Un menu ouvert laisse la place à ce que la notification montre.
  libre: () => !document.querySelector('[aria-busy="true"]') && rienEcrit(),
});
