// En tout premier : Zod sans `new Function` (CSP), avant que @foliii/protocol crée ses schémas.
import './ui/zodSansJit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';
import { garderHorsLigne } from '@foliii/navigateur';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD) garderHorsLigne();
