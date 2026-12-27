// En tout premier : Zod sans `new Function` (CSP), avant que @foliii/protocol crée ses schémas.
import '@foliii/navigateur/zodSansJit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { garderAJour } from '@foliii/navigateur';
import { stockageNavigateur } from '../sauvegarde';
import { PARENTS } from '@foliii/content';
import { prendreIci } from './ici';
import { garderEnfants, lireEnfants } from './lien';
import { PageDesParents } from './PageDesParents';

const stockage = stockageNavigateur();
const ici = prendreIci();
const lus = lireEnfants(location.hash, stockage);
const { jetons, choisi, nouveau } = ici ? { jetons: [ici], choisi: ici, nouveau: false } : lus;
const auxJeux = () => location.replace('/');
if (ici) {
  // Rechargée ou retrouvée avec « Précédent », la page redemande le code.
  history.replaceState({ ici: true }, '', '/parents/');
  addEventListener('pageshow', (e) => e.persisted && auxJeux());
  let cacheeA = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cacheeA = Date.now();
    else if (Date.now() - cacheeA > PARENTS.code.quitterMinutes * 60_000) auxJeux();
  });
} else if ((history.state as { ici?: boolean } | null)?.ici && !location.hash) auxJeux();
else garderEnfants(jetons, choisi, stockage);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PageDesParents
      jetons={jetons}
      depart={choisi}
      nouveau={nouveau}
      ici={ici !== null}
      stockage={stockage}
    />
  </StrictMode>,
);
garderAJour({ calme: () => !document.querySelector('[aria-busy="true"]') });
