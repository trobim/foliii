import { useState } from 'react';
import { MUSIQUES, SONS, jouer, jouerMusique, type Musique, type Son } from './sons';

const NOMS: Record<Son, string> = {
  crunch: 'Grignoter (toutes les nourritures)',
  glouglou: 'Boire',
  couic: 'Couic couic ! (friandise, envie)',
  ronron: 'Ronron (câlin)',
  cri: 'Bébé qui naît',
  courrier: 'Carte postale',
  balai: 'Nettoyer la cabane',
  hop: 'Soulever un objet',
  pose: 'Poser ou tourner un objet',
  piece: "Acheter, confier un cochon d'Inde",
  bravo: 'Récompense de quête',
};

const NOMS_MUSIQUES: Record<Musique, string> = {
  calme: 'Calme (douce, évolue lentement, 4 min)',
  cidre: 'Cidre (guitare et flûte, 3 min)',
  plaines: 'Plaines au coucher du soleil (guitare, 3 min)',
};

/**
 * Page d'écoute des sons (adresse `?sons`), pour les essayer sans attendre qu'un cochon d'Inde
 * ait faim. Rien n'est sauvegardé, rien ne touche à la ferme.
 */
export function EcouteSons() {
  const [musique, setMusique] = useState<Musique | null>(null);
  const choisir = (id: Musique | null) => {
    setMusique(id);
    jouerMusique(id);
  };
  return (
    <main className="ecoute-sons">
      <h1>Les sons de la ferme</h1>
      {(Object.keys(SONS) as Son[]).map((son) => (
        <button key={son} type="button" onClick={() => jouer(son)}>
          🔊 {NOMS[son]}
        </button>
      ))}
      <h2>Musiques</h2>
      {(Object.keys(MUSIQUES) as Musique[]).map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={musique === id}
          onClick={() => choisir(musique === id ? null : id)}
        >
          {musique === id ? '⏹' : '▶'} {NOMS_MUSIQUES[id]}
        </button>
      ))}
      <a href="/">Retour au jeu</a>
    </main>
  );
}
