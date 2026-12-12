import { SONS, jouer, type Son } from './sons';

const NOMS: Record<Son, string> = {
  crunch: 'Grignoter (toutes les nourritures)',
  glouglou: 'Boire',
  couic: 'Couic couic ! (friandise, envie)',
  ronron: 'Ronron (câlin)',
  cri: 'Bébé qui naît',
  courrier: 'Carte postale',
};

/**
 * Page d'écoute des sons (adresse `?sons`), pour les essayer sans attendre qu'un cochon d'Inde
 * ait faim. Rien n'est sauvegardé, rien ne touche à la ferme.
 */
export function EcouteSons() {
  return (
    <main className="ecoute-sons">
      <h1>Les sons de la ferme</h1>
      {(Object.keys(SONS) as Son[]).map((son) => (
        <button key={son} type="button" onClick={() => jouer(son)}>
          🔊 {NOMS[son]}
        </button>
      ))}
      <a href="/">Retour au jeu</a>
    </main>
  );
}
