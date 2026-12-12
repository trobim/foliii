import { useState } from 'react';
import {
  LISTE_MUSIQUES,
  MUSIQUES,
  SONS,
  jouer,
  jouerMusique,
  type Musique,
  type Son,
} from './sons';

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
      {LISTE_MUSIQUES.length > 0 && <h2>Musiques</h2>}
      {LISTE_MUSIQUES.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={musique === id}
          onClick={() => choisir(musique === id ? null : id)}
        >
          {musique === id ? '⏹' : '▶'} {MUSIQUES[id].nom}
        </button>
      ))}
      <a href="/">Retour au jeu</a>
    </main>
  );
}
