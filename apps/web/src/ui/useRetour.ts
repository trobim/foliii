import { useEffect, useRef } from 'react';

interface Ouvert {
  fermer: () => void;
  revenu: boolean;
}

/** Les écrans ouverts, du plus ancien au plus récent : Retour ferme seulement celui du dessus. */
const pile: Ouvert[] = [];
/** Retraits d'étape qu'on a demandés nous-mêmes : leur `popstate` ne ferme rien. */
let aIgnorer = 0;
/** Étapes d'historique à retirer, un peu plus tard : un remontage immédiat (StrictMode) les garde. */
let aRetirer = 0;
let retrait: number | null = null;

function surRetour() {
  if (aIgnorer > 0) {
    aIgnorer--;
    return;
  }
  const dessus = pile.pop();
  if (!dessus) return;
  dessus.revenu = true;
  dessus.fermer();
}

/**
 * Le bouton Retour du téléphone ferme un écran plein au lieu de quitter le jeu : une étape
 * d'historique est posée à l'ouverture, et retirée si l'écran se ferme autrement. Deux écrans
 * empilés (un jeu dans un monde) se ferment l'un après l'autre.
 */
export function useRetour(ouvert: boolean, fermer: () => void): void {
  const refFermer = useRef(fermer);
  useEffect(() => {
    refFermer.current = fermer;
  });
  useEffect(() => {
    if (!ouvert) return;
    if (aRetirer > 0) aRetirer--;
    else window.history.pushState({ ecranPlein: true }, '');
    const moi: Ouvert = { fermer: () => refFermer.current(), revenu: false };
    // Un seul écouteur pour toute la page (la même fonction ne s'ajoute pas deux fois), jamais retiré.
    window.addEventListener('popstate', surRetour);
    pile.push(moi);
    return () => {
      const i = pile.indexOf(moi);
      if (i >= 0) pile.splice(i, 1);
      if (moi.revenu) return;
      aRetirer++;
      retrait ??= window.setTimeout(() => {
        const n = aRetirer;
        aRetirer = 0;
        retrait = null;
        if (n && (window.history.state as { ecranPlein?: boolean } | null)?.ecranPlein) {
          aIgnorer++;
          window.history.go(-n);
        }
      }, 0);
    };
  }, [ouvert]);
}
