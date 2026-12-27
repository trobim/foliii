// En tout premier : Zod sans `new Function` (CSP), avant que @foliii/protocol crée ses schémas.
import '@foliii/navigateur/zodSansJit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { garderAJour } from '@foliii/navigateur';
import { stockageNavigateur } from '../sauvegarde';
import { garderEnfants, lireEnfants } from './lien';
import { PageDesParents } from './PageDesParents';

const stockage = stockageNavigateur();
const { jetons, choisi, nouveau } = lireEnfants(location.hash, stockage);
garderEnfants(jetons, choisi, stockage);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PageDesParents jetons={jetons} depart={choisi} nouveau={nouveau} stockage={stockage} />
  </StrictMode>,
);
garderAJour({ calme: () => !document.querySelector('[aria-busy="true"]') });
