// En tout premier : Zod sans `new Function` (CSP), avant que @foliii/protocol crée ses schémas.
import '../zodSansJit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../style.css';
import './portail.css';
import { installerServiceWorker } from '../../serviceWorker';
import { stockageNavigateur } from '../sauvegarde';
import { Portail } from './Portail';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Portail stockage={stockageNavigateur()} />
  </StrictMode>,
);

installerServiceWorker();
