import { useEffect, useRef, useState } from 'react';
import { JEUX, PLACES_LIBRES, TEXTES, TEXTES_PORTAIL, type Jeu, type JeuId } from '@foliii/content';
import { remplir } from '../textes';
import farmCarre from '../images/jeu-farm-carre.webp';
import farmLarge from '../images/jeu-farm-large.webp';
import logo from '../images/logo.webp';
import metalCarre from '../images/jeu-metal-carre.webp';
import metalLarge from '../images/jeu-metal-large.webp';

const T = TEXTES_PORTAIL;

/** Une scène carrée (tablette, ordinateur) et une large (téléphone), titre compris. */
const SCENES: Readonly<Record<JeuId, { carre: string; large: string }>> = {
  farm: { carre: farmCarre, large: farmLarge },
  metal: { carre: metalCarre, large: metalLarge },
};

/** Même condition que dans portail.css : assez de place pour deux scènes carrées côte à côte. */
const GRAND_ECRAN = '(min-aspect-ratio: 1/1) and (min-height: 600px)';

/** Une scène de jeu : toute l'image se touche, le bouton dit « Jouer » (ou « Bientôt »). */
function SceneJeu({ jeu }: { jeu: Jeu }) {
  const image = (
    <>
      <picture>
        <source media={GRAND_ECRAN} srcSet={SCENES[jeu.id].carre} />
        <img className="jeu-image" src={SCENES[jeu.id].large} alt="" />
      </picture>
      <span className="jeu-bouton" aria-hidden="true">
        {jeu.ouvert ? T.jouer : T.bientot}
      </span>
    </>
  );
  if (!jeu.ouvert) {
    return (
      <div
        className={`jeu jeu-${jeu.id} jeu-ferme`}
        role="img"
        aria-label={`${jeu.nom} : ${T.bientot}`}
      >
        {image}
      </div>
    );
  }
  // Les réglages d'essai de l'adresse (?fps, ?qualite=…) suivent dans le jeu.
  return (
    <a
      className={`jeu jeu-${jeu.id}`}
      href={`${jeu.adresse}${window.location.search}`}
      aria-label={`${T.jouer} : ${jeu.nom}`}
    >
      {image}
    </a>
  );
}

/** Silhouette du prochain jeu : un cochon d'Inde qu'on ne connaît pas encore. */
function PlaceLibre() {
  return (
    <div className="place-libre" role="img" aria-label={T.placeLibre}>
      <svg viewBox="0 0 100 84" aria-hidden="true">
        <ellipse cx="50" cy="78" rx="42" ry="5" className="place-ombre" />
        <g className="place-cochon">
          <ellipse cx="16" cy="22" rx="12" ry="10" transform="rotate(-35 16 22)" />
          <ellipse cx="84" cy="22" rx="12" ry="10" transform="rotate(35 84 22)" />
          <rect x="18" y="62" width="18" height="17" rx="8" />
          <rect x="64" y="62" width="18" height="17" rx="8" />
          <ellipse cx="50" cy="41" rx="42" ry="33" />
        </g>
        <text x="50" y="53" textAnchor="middle" className="place-question">
          ?
        </text>
      </svg>
      <span>{T.bientot}</span>
    </div>
  );
}

interface Props {
  /** Pseudo du joueur (null : parcours automatiques sans compte). */
  pseudo: string | null;
  onSortir: () => void;
}

/**
 * Choix du jeu (rendu « A, deux grandes scènes », choisi par Fabio le 25 décembre 2026) : une
 * grande scène par jeu, puis des places « Bientôt » pour les prochains.
 */
export function ChoixJeu({ pseudo, onSortir }: Props) {
  const [compteOuvert, setCompteOuvert] = useState(false);
  const compte = useRef<HTMLDivElement>(null);
  // Un appui ailleurs ou Échap referme le petit panneau du compte.
  useEffect(() => {
    if (!compteOuvert) return;
    const ailleurs = (e: PointerEvent) => {
      if (e.target instanceof Node && !compte.current?.contains(e.target)) setCompteOuvert(false);
    };
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCompteOuvert(false);
    };
    document.addEventListener('pointerdown', ailleurs);
    document.addEventListener('keydown', echap);
    return () => {
      document.removeEventListener('pointerdown', ailleurs);
      document.removeEventListener('keydown', echap);
    };
  }, [compteOuvert]);

  return (
    <main className="portail" data-testid="choix-jeu">
      <header className="portail-haut">
        <img className="portail-logo" src={logo} alt={T.titre} />
        <h1 className="portail-titre">{T.choisir}</h1>
        {pseudo !== null && (
          <div ref={compte} className="portail-compte">
            <button
              type="button"
              className="bouton rond"
              aria-label={T.compte}
              aria-expanded={compteOuvert}
              onClick={() => setCompteOuvert(!compteOuvert)}
            >
              <svg viewBox="0 0 24 24" className="portail-personne" aria-hidden="true">
                <circle cx="12" cy="8" r="4.2" />
                <path d="M4 20.5c0-4.4 3.4-7 8-7s8 2.6 8 7Z" />
              </svg>
            </button>
            {compteOuvert && (
              <div className="portail-panneau" role="region" aria-label={T.compte}>
                <p data-testid="pseudo-connecte">{remplir(T.connecte, { pseudo })}</p>
                <button type="button" className="bouton reglage-compte" onClick={onSortir}>
                  {TEXTES.compte.boutons.sortir}
                </button>
              </div>
            )}
          </div>
        )}
      </header>
      <div className="portail-jeux">
        {JEUX.map((jeu) => (
          <SceneJeu key={jeu.id} jeu={jeu} />
        ))}
      </div>
      <div className="portail-places">
        {Array.from({ length: PLACES_LIBRES }, (_, i) => (
          <PlaceLibre key={i} />
        ))}
      </div>
    </main>
  );
}
