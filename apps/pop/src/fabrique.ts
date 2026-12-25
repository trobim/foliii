/// <reference lib="webworker" />
import { creerNiveau } from './regles/niveau';

/** Fabrique les niveaux à part : le robot y joue longtemps, et l'écran ne doit pas se figer. */
self.addEventListener('message', (e: MessageEvent<number>) => {
  self.postMessage(creerNiveau(e.data));
});
