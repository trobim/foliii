import { useEffect, useState } from 'react';
import { JEUX, type Jeu } from '@foliii/content';
import { pagesGardees, suivreHorsLigne } from '@foliii/navigateur';

const OUVERTS = JEUX.filter((j) => j.ouvert);

/**
 * Un Wi-Fi sans Internet (voiture, train) se dit « en ligne ». Mais si cette page s'affiche à
 * l'adresse d'un jeu, c'est que le service worker n'a pu ouvrir ni le jeu ni le réseau.
 */
const enLigneVraiment = () =>
  navigator.onLine && !OUVERTS.some((j) => j.adresse === window.location.pathname);

export type EtatHorsLigne = 'pret' | 'encours' | 'absent';

/** Quels jeux s'ouvrent en ce moment : tous avec le réseau, sinon ceux gardés sur l'appareil. */
export function useHorsLigne() {
  const [{ enLigne, gardees }, setEtat] = useState(() => ({
    enLigne: true,
    gardees: new Set<string>(),
  }));
  useEffect(() => {
    let parti = false;
    const lire = async () => {
      const lues = await pagesGardees(OUVERTS.map((j) => j.adresse));
      if (!parti) setEtat({ enLigne: enLigneVraiment(), gardees: lues });
    };
    void lire();
    const arreter = suivreHorsLigne(() => void lire());
    return () => {
      parti = true;
      arreter();
    };
  }, []);
  const etat: EtatHorsLigne = OUVERTS.every((j) => gardees.has(j.adresse))
    ? 'pret'
    : enLigne && 'serviceWorker' in navigator
      ? 'encours'
      : 'absent';
  return {
    joignable: (jeu: Jeu) => enLigne || gardees.has(jeu.adresse),
    etat,
  };
}
