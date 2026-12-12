// En tout premier : Zod sans `new Function` (CSP), avant que @foliii/protocol crée ses schémas.
import './ui/zodSansJit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';
import { installerServiceWorker } from './serviceWorker';

// PROTOTYPE (fil « Explorer un autre rendu pour un monde plus grand ») : `?proto=archipel`.
if (new URLSearchParams(location.search).get('proto') === 'archipel') {
  void import('./prototype/ArchipelProto').then(({ lancerPrototype }) =>
    lancerPrototype(document.getElementById('root')!),
  );
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  installerServiceWorker();
}
