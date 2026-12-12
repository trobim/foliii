import { useState } from 'react';
import { AMBIANCES, SONS, jouer, jouerAmbiance, type Ambiance, type Son } from './sons';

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

const NOMS_AMBIANCES: Record<Ambiance, string> = {
  prairie: 'Prairie (vent et oiseaux)',
  brise: 'Brise (vent seul)',
  boite: 'Boîte à musique',
};

/**
 * Page d'écoute des sons (adresse `?sons`), pour les essayer sans attendre qu'un cochon d'Inde
 * ait faim. Rien n'est sauvegardé, rien ne touche à la ferme.
 */
export function EcouteSons() {
  const [ambiance, setAmbiance] = useState<Ambiance | null>(null);
  const choisir = (id: Ambiance | null) => {
    setAmbiance(id);
    jouerAmbiance(id);
  };
  return (
    <main className="ecoute-sons">
      <h1>Les sons de la ferme</h1>
      {(Object.keys(SONS) as Son[]).map((son) => (
        <button key={son} type="button" onClick={() => jouer(son)}>
          🔊 {NOMS[son]}
        </button>
      ))}
      <h2>Ambiances</h2>
      {(Object.keys(AMBIANCES) as Ambiance[]).map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={ambiance === id}
          onClick={() => choisir(ambiance === id ? null : id)}
        >
          {ambiance === id ? '⏹' : '▶'} {NOMS_AMBIANCES[id]}
        </button>
      ))}
      <a href="/">Retour au jeu</a>
    </main>
  );
}
